import test from 'node:test';
import assert from 'node:assert/strict';
import {install,call,signedEvent} from './mocks.mjs';
import waitlist from '../api/waitlist.js';
import webhook from '../api/stripe-webhook.js';
import checkout from '../api/checkout.js';
import service from '../api/_storecheck.js';
const lead={list:'store-check',platform:'Shopify',email:'buyer@example.invalid',offer:'Free shipping at $50',launch:'2027-01-10',source:'agency09'};
function submit(overrides={},headers={}){return call(waitlist,{method:'POST',headers:{'content-type':'application/json',...headers},body:{...lead,...overrides}})}
test('one inquiry, one $500 payment, signed callback, no license, no email',async()=>{
 const w=install();
 delete process.env.VERCEL_ENV;
 for(let n=0;n<2;n++)assert.deepEqual((await submit()).body,{ok:true});
 const keys=[...w.kv.keys()].filter(k=>k.startsWith('store:request:'));
 assert.equal(keys.length,1);
 const id=JSON.parse(w.kv.get(keys[0])).id;
 assert.equal(JSON.parse(w.kv.get(keys[0])).source,'agency09');
 assert.equal(Object.keys(w.stripe.sessions).length,0);
 await assert.rejects(service.scopedCheckout('0'.repeat(24)));
 const s=await service.scopedCheckout(id);
 assert.equal((await service.scopedCheckout(id)).id,s.id);
 assert.equal(s.request['line_items[0][price_data][unit_amount]'],'50000');
 assert.equal(s.request['line_items[0][price_data][currency]'],'usd');
 assert.equal(s.mode,'payment');
 assert.equal(s.request.customer_email,undefined);
 const send=obj=>call(webhook,signedEvent('checkout.session.completed',obj));
 await send(s);
 const key='store:paid:'+id;
 assert.equal(w.kv.has(key),false);
 const paid={...s,amount_total:50000,currency:'usd',payment_status:'paid',livemode:false};
 assert.equal((await send({...paid,amount_total:1})).status,500);
 assert.equal(w.kv.has(key),false);
 const bad=signedEvent('checkout.session.completed',paid);bad.headers['stripe-signature']='bad';
 assert.equal((await call(webhook,bad)).status,400);
 assert.equal(w.kv.has(key),false);
 for(let n=0;n<2;n++)assert.equal((await send(paid)).status,200);
 assert.equal(JSON.parse(w.kv.get(key)).amount,50000);
 assert.equal(JSON.parse(w.kv.get(key)).live,false);
 await assert.rejects(service.scopedCheckout(id));
 assert.equal([...w.kv.keys()].some(k=>k.startsWith('lic:')),false);
 assert.equal(w.emails.length,0);
});
test('reject bad data and cross-origin submissions, report storage failure',async()=>{
 const w=install();
 for(const obj of [{email:'no'},{platform:'?'},{launch:'2027-02-30'},{offer:''},{source:'x?'}])assert.equal((await submit(obj)).status,422);
 assert.equal((await submit({},{origin:'https://example.invalid'})).status,403);
 w.kvDown=true;assert.equal((await submit()).status,503);
});
test('cash report excludes unrelated products and attributes refunds to their own day',async()=>{
 const {report}=await import('../api/_storeReport.js');
 const db={
  'checkout/sessions':{data:[{livemode:true,metadata:{product:'other'},payment_intent:'wrong'},{livemode:true,metadata:{product:'cadence-pro'},payment_status:'paid',amount_total:2000,invoice:'in',subscription:'sub'}]},
  invoices:{data:[{id:'in',subscription:'sub',amount_paid:2000,livemode:true}]},
  invoice_payments:{data:[{payment:{payment_intent:'pi'}}]},
  'payment_intents/pi':{latest_charge:{id:'ch',created:1767225600,paid:true,currency:'usd',livemode:true,amount_captured:2000,amount_refunded:500}},
  refunds:{data:[{status:'succeeded',amount:500,created:1767312000}]}
 };
 const data=await report(async path=>db[path],1767320000);
 assert.deepEqual(data.issues,[]);assert.equal(data.completedSessions,1);
 assert.equal(data.days['2026-01-01'].receipts,2000);
 assert.equal(data.days['2026-01-02'].refunds,500);
 assert.deepEqual(data.refundReasons,{unspecified:1});
});

test('only a one-use, scoped operator approval can create a payment link',async()=>{
 const w=install();
 delete process.env.VERCEL_ENV;process.env.STRIPE_SECRET_KEY='sk_test_fixture';
 const token='a'.repeat(64);
 const ask=()=>call(checkout,{method:'POST',headers:{'x-store-scope':token}});
 assert.equal((await ask()).status,403);
 await submit();
 const key=[...w.kv.keys()].find(k=>k.startsWith('store:request:'));
 const id=JSON.parse(w.kv.get(key)).id;
 const grant=mode=>w.kv.set('store:scope:'+token,JSON.stringify({id,amount:50000,mode}));
 grant('live');assert.equal((await ask()).status,409);
 assert.equal(Object.keys(w.stripe.sessions).length,0);
 grant('test');const r=await ask();assert.equal(r.status,200);
 assert.equal(r.body.mode,'test');assert.match(r.body.url,/cs_test_/);
 assert.equal((await ask()).status,403);
});

test('team intro uses the same operator inbox and a separate team description',async()=>{
 const w=install();
 const team={list:'team-setup',email:'owner@example.invalid',teamSize:'6',agents:'Both',first:'Jan 12 at 10 am',second:'Jan 13 at 2 pm',zone:'Pacific',campaign:'team'};
 const post=extra=>call(waitlist,{method:'POST',headers:{'content-type':'application/json',origin:'https://www.cadencevoice.ai'},body:{...team,...extra}});
 for(const bad of [{first:''},{second:team.first},{zone:' '},{zone:'a\nb'},{teamSize:'0'},{agents:'?'}])assert.equal((await post(bad)).status,422);
 for(let i=0;i<2;i++)assert.deepEqual((await post()).body,{ok:true});
 const keys=[...w.kv.keys()].filter(k=>k.startsWith('store:request:'));
 assert.equal(keys.length,1);
 const lead=JSON.parse(w.kv.get(keys[0]));
 assert.equal(lead.platform,'Team setup');
 for(const value of ['6',team.agents,team.first,team.second,team.zone])assert(lead.offer.includes(value));
 assert.equal(lead.campaign,'team');
 assert.equal(Object.keys(w.stripe.sessions).length,0);
 const {request:r}=await service.scopedCheckout(lead.id);
 const prefix='line_items[0][price_data]';
 assert.equal(r[prefix+'[unit_amount]'],'50000');
 assert.equal(r[prefix+'[product_data][name]'],'Cadence team setup');
 assert.match(r[prefix+'[product_data][description]'],/90-minute/);
 assert.equal(r['metadata[service]'],'team-setup');
 assert.equal(w.emails.length,0);
});
