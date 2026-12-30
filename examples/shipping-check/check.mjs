// Run with Node, for example: node check.mjs 800 800 800
// Supply the three observed fees in cents. This file does not access a store.
import {argv,exit} from 'node:process'
const actual=argv.slice(2)
if(actual.length!==3||actual.some(x=>!/^\d+$/.test(x)||!Number.isSafeInteger(+x))){
 console.error('Supply standard shipping fees in cents for the $49.99, $50 and $62 carts.')
 exit(2)
}
let failed=0
for(const [i,subtotal] of [4999,5000,6200].entries()){
 const expected=subtotal<5000?800:0
 const ok=expected===Number(actual[i])
 if(!ok)failed++
 console.log(ok?'PASS':'FAIL', '$'+(subtotal/100).toFixed(2),'expected $'+(expected/100).toFixed(2),'got $'+(+actual[i]/100).toFixed(2))
}
exit(failed?1:0)
