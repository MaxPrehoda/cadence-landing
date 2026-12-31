const {createHash} = require('node:crypto');
const {kv,allow,callerId,SITE,stripe} = require('./_billing');
const product='cadence-store-check';
const isId=id=>/^[a-f0-9]{24}$/.test(id);
const lifetime=90*86400;

async function requestCheck(req,res,body) {
    const {email,source,medium,campaign,content}=body;
    let {platform,offer,launch}=body;
    const team=body.list==='team-setup';
    const invalid=()=>res.status(422).json({error:'invalid_request'});
    if (!String(req.headers['content-type']||'').startsWith('application/json')) return invalid();
    if (req.headers.origin && ![SITE,'https://cadencevoice.ai'].includes(req.headers.origin)) return res.status(403).json({error:'origin'});
    if (typeof email!=='string'||email.length>254||!/^\S{1,64}@[^@\s]+\.[^@\s]+$/.test(email)||email.split('@').length!==2) return invalid();
    if (team) {
        const {teamSize,agents,first,second,zone}=body;
        const text=(v,min,max)=>typeof v==='string' && v.trim().length>=min && v.length<=max && !/[\x00-\x1f]/.test(v);
        if (typeof teamSize!=='string'||!/^[1-9]\d{0,2}$/.test(teamSize)||
            !['Claude Code','Codex','Both','Just starting'].includes(agents)||
            !text(first,5,64)||!text(second,5,64)||!text(zone,1,48)||
            first.trim().toLowerCase()===second.trim().toLowerCase()) return invalid();
        // The current operator inbox displays these three fields for every inquiry.
        platform='Team setup';
        launch=first.trim()+' or '+second.trim()+' ('+zone.trim()+')';
        offer=teamSize+' attending. Agents: '+agents+'. Intro call: '+launch;
    } else if (!['Shopify','Magento','Other'].includes(platform)||typeof offer!=='string'||offer.trim().length<5||offer.length>350||typeof launch!=='string'||!/^\d{4}-\d\d-\d\d$/.test(launch)||!Number.isFinite(Date.parse(launch))||new Date(launch).toISOString().slice(0,10)!==launch) return invalid();
    if ([source,medium,campaign,content].some(x=>x!==undefined&&(typeof x!=='string'||!/^[a-zA-Z0-9_-]{0,48}$/.test(x)))) return invalid();
    if (!await allow('store_req',callerId(req),6,3600)) return res.status(429).json({error:'rate'});
    const created=new Date().toISOString();
    const id=createHash('sha256').update(JSON.stringify([email.toLowerCase(),platform,offer.trim(),launch,created.slice(0,10)])).digest('hex').slice(0,24);
    const entry={id,created,email,platform,offer:offer.trim(),launch,source,medium,campaign,content};
    if (team) entry.service='team-setup';
    try {
        await kv([['SET','store:request:'+id,JSON.stringify(entry),'EX',lifetime,'NX']]);
        return res.status(200).json({ok:true});
    } catch {
        return res.status(503).json({error:'unavailable'});
    }
}

// Operator only. The operator approves one specific request before creating a link.
async function scopedCheckout(id) {
    if (!isId(id)) throw Error('Invalid reference');
    const [lead,paid]=await kv([['GET','store:request:'+id],['GET','store:paid:'+id]]);
    if (!lead||paid) throw Error('Missing request or already paid');
    // Keep the billing identifier stable for reporting and outstanding links.
    const team=JSON.parse(lead).service==='team-setup';
    const metadata={product,request_id:id,...(team?{service:'team-setup'}:{})};
    const item=team
        ? {name:'Cadence team setup',description:'One live 90-minute session with Max to run coding agents in parallel and spot requests for input on each Mac, plus the team checklist.'}
        : {name:'Cadence store launch check',description:'One staging store, one rule, a 60-minute setup and one retest within 14 days.'};
    return stripe('POST','checkout/sessions',{
        mode:'payment',payment_method_types:['card'],metadata,payment_intent_data:{metadata},
        line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:50000,
            product_data:item}}],
        success_url:SITE+'/agencies?check=returned#request',
        cancel_url:SITE+'/agencies#request'
    },{idempotencyKey:product+'-'+id});
}

async function recordCheck(event) {
    const s=event.data.object;
    if (!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)||s?.metadata?.product!==product) return false;
    if (s.payment_status!=='paid') return true;
    const id=s.metadata.request_id;
    if (!isId(id)||s.mode!=='payment'||s.amount_total!==50000||s.currency!=='usd'||!s.id) throw Error('Unexpected store payment');
    const live=s.livemode===true;
    if ((process.env.VERCEL_ENV==='production')!==live) return true;
    const [entry]=await kv([['GET','store:request:'+id]]);
    if (!entry) throw Error('Unknown store request');
    await kv([['SET','store:paid:'+id,JSON.stringify({session:s.id,paidAt:event.created,amount:s.amount_total,live}),'NX']]);
    return true;
}
async function prepareLink(req,res){
    const token=req.headers['x-store-scope'];
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return res.status(403).json({ok:false});
    try{
        const [grant]=await kv([['GETDEL','store:scope:'+token]]);
        if(!grant)return res.status(403).json({ok:false});
        const {id,amount,mode}=JSON.parse(grant);
        if(!isId(id)||amount!==50000||!['live','test'].includes(mode))return res.status(403).json({ok:false});
        const production=process.env.VERCEL_ENV==='production';
        if(production!==(mode==='live')||!new RegExp('^(sk|rk)_'+mode+'_').test(process.env.STRIPE_SECRET_KEY||'')){
            return res.status(409).json({error:'mode_unavailable'});
        }
        const session=await scopedCheckout(id);
        if(!session.id.startsWith('cs_'+mode+'_')||session.status!=='open'||!session.url)throw Error();
        return res.status(200).json({url:session.url,mode});
    }catch{return res.status(503).json({error:'checkout_not_ready'});}
}
module.exports={requestCheck,scopedCheckout,recordCheck,prepareLink};
