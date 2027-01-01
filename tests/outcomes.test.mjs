import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('../outcomes.js',import.meta.url),'utf8');
test('categorizes visits and retries without collecting inputs, URLs or errors',()=>{
    const events=[], listeners={};
    const window={va:(_,event)=>events.push(event),addEventListener:(name,cb)=>listeners[name]=cb};
    const document={addEventListener:window.addEventListener,getElementById:()=>null};
    vm.runInNewContext(source,{window,document,location:{pathname:'/pricing',search:'?checkout=cancel&email=private'},navigator:{userAgent:'Android'},URLSearchParams});
    listeners.error({message:'private'});
    listeners.click({target:{closest:()=>({getAttribute:()=>'/api/checkout?plan=yearly&claim=private'})}});
    window.cadenceOutcome('private');
    window.cadenceOutcome('download_retry');
    window.cadenceOutcome('download_retry');
    assert.deepEqual(JSON.parse(JSON.stringify(events)),['pricing_view','checkout_cancel','web_error','plan_click','download_retry'].map(name=>({name})));
});
test('rejects arbitrary app event names',async()=>{
    const {default:handler}=await import('../api/telemetry.js');
    let status;
    await handler({method:'POST',body:{name:'private'}},{setHeader(){},status(n){status=n;return this},end(){}});
    assert.equal(status,422);
});
