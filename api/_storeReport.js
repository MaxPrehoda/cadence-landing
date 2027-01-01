// Aggregate on the server. No credentials, customer records or provider IDs leave it.
const {kv,stripe}=require('./_billing');
const products=new Set(['cadence-pro','cadence-credits-v1','cadence-store-check']);
const id=v=>typeof v==='string'?v:v?.id;
async function report(read,now=Math.floor(Date.now()/1000)) {
    const since=now-90*86400;
    async function list(path,params) {
        const all=[];
        for(let page=0;page<20;page++){
            const r=await read(path,{...params,limit:100,starting_after:all.at(-1)?.id});
            all.push(...r.data);
            if(!r.has_more)return all;
        }
        throw Error('page_limit');
    }
    const sessions=await list('checkout/sessions',{status:'complete',created:{gte:since,lte:now}});
    const orders=sessions.filter(s=>s.livemode&&products.has(s.metadata?.product));
    const invoices=await list('invoices',{status:'paid',created:{gte:since,lte:now}});
    const subs=new Set(orders.map(s=>id(s.subscription)).filter(Boolean));
    const payments=new Set();
    const scoped=invoices.filter(i=>i.livemode&&(subs.has(id(i.subscription||i.parent?.subscription_details?.subscription))||
        [i.metadata,i.parent?.subscription_details?.metadata,i.subscription_details?.metadata].some(m=>products.has(m?.product))));
    const issues=[];
    for(const s of orders){
        if(s.payment_status!=='paid'||!s.amount_total)continue;
        if(s.payment_intent)payments.add(id(s.payment_intent));
        else if(!s.invoice||!scoped.some(i=>i.id===id(s.invoice)))issues.push('missing_invoice');
    }
    for(const i of scoped){
        if(!i.amount_paid)continue;
        if(i.payment_intent){payments.add(id(i.payment_intent));continue;}
        const attached=await list('invoice_payments',{invoice:i.id,status:'paid'});
        if(!attached.length)issues.push('unknown_payment');
        for(const p of attached){
            if(p.payment?.payment_intent)payments.add(id(p.payment.payment_intent));
            else issues.push('non_intent_payment');
        }
    }
    const refundReasons = {};
    const days={};const entry=ts=>days[new Date(ts*1000).toISOString().slice(0,10)]??={payments:0,receipts:0,refunds:0};
    for(const pi of payments){
        const intent=await read('payment_intents/'+pi,{expand:['latest_charge']});
        const charge=intent.latest_charge;
        if(!charge?.paid||charge.currency!=='usd'||!charge.livemode){issues.push('unverified_charge');continue;}
        if(charge.disputed)issues.push('dispute');
        const day=entry(charge.created);day.payments++;day.receipts+=charge.amount_captured;
        if(charge.amount_refunded){
            const refunds=await list('refunds',{charge:charge.id});
            let sum=0;
            for(const r of refunds)if(r.status==='succeeded'){entry(r.created).refunds+=r.amount;sum+=r.amount;
                const reason=['duplicate','fraudulent','requested_by_customer','expired_uncaptured_charge'].includes(r.reason)?r.reason:'unspecified';
                refundReasons[reason]=(refundReasons[reason]||0)+1;}
            if(sum!==charge.amount_refunded)issues.push('refund_mismatch');
        }
    }
    return {since,now,completedSessions:orders.length,invoices:scoped.length,days,issues,refundReasons};
}
async function operator(req,res) {
    // The local sales job authorizes one aggregate refresh via a short-lived
    // random value placed in our private store. It cannot request arbitrary data.
    const token=req.headers['x-store-report'];
    if(process.env.VERCEL_ENV!=='production'||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return res.status(403).json({ok:false});
    const [grant]=await kv([['GETDEL','store:report:'+token]]);
    if(grant!=='read')return res.status(403).json({ok:false});
    try {
        const data=await report((path,params)=>stripe('GET',path,params));
        return res.status(200).json(data);
    }catch(e){return res.status(502).json({error:'report_failed',code:e.code||'unknown',status:e.status||0});}
}
module.exports={report,operator};
