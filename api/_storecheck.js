const {createHash} = require('node:crypto');
const {kv,allow,callerId,SITE,stripe} = require('./_billing');
const product='cadence-store-check';
const isId=id=>/^[a-f0-9]{24}$/.test(id);
const lifetime=90*86400;

async function requestCheck(req,res,body) {
    const {email,platform,offer,launch,source,medium,campaign,content}=body;
    const invalid=()=>res.status(422).json({error:'invalid_request'});
    if (!String(req.headers['content-type']||'').startsWith('application/json')) return invalid();
    if (req.headers.origin && ![SITE,'https://cadencevoice.ai'].includes(req.headers.origin)) return res.status(403).json({error:'origin'});
    if (typeof email!=='string'||email.length>254||!/^\S{1,64}@[^@\s]+\.[^@\s]+$/.test(email)||email.split('@').length!==2) return invalid();
    if (!['Shopify','Magento','Other'].includes(platform)||typeof offer!=='string'||offer.trim().length<5||offer.length>350||typeof launch!=='string'||!/^\d{4}-\d\d-\d\d$/.test(launch)||!Number.isFinite(Date.parse(launch))||new Date(launch).toISOString().slice(0,10)!==launch) return invalid();
    if ([source,medium,campaign,content].some(x=>x!==undefined&&(typeof x!=='string'||!/^[a-zA-Z0-9_-]{0,48}$/.test(x)))) return invalid();
    if (!await allow('store_req',callerId(req),6,3600)) return res.status(429).json({error:'rate'});
    const created=new Date().toISOString();
    const id=createHash('sha256').update(JSON.stringify([email.toLowerCase(),platform,offer.trim(),launch,created.slice(0,10)])).digest('hex').slice(0,24);
    const entry={id,created,email,platform,offer:offer.trim(),launch,source,medium,campaign,content};
    try {
        await kv([['SET','store:request:'+id,JSON.stringify(entry),'EX',lifetime,'NX']]);
        return res.status(200).json({ok:true});
    } catch {
        return res.status(503).json({error:'unavailable'});
    }
}

// Operator only. No incoming HTTP request can create a payment session.
async function scopedCheckout(id) {
    if (!isId(id)) throw Error('Invalid reference');
    const [lead,paid]=await kv([['GET','store:request:'+id],['GET','store:paid:'+id]]);
    if (!lead||paid) throw Error('Missing request or already paid');
    const metadata={product,request_id:id};
    return stripe('POST','checkout/sessions',{
        mode:'payment',payment_method_types:['card'],metadata,payment_intent_data:{metadata},
        line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:50000,
            product_data:{name:'Cadence store launch check',description:'One staging store, one rule, a 60-minute setup and one retest within 14 days.'}}}],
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
module.exports={requestCheck,scopedCheckout,recordCheck};
