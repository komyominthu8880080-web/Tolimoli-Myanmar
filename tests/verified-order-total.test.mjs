import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateVerifiedTotal} from '../lib/verified-order-total.js';
test('verified totals preserve integer MMK arithmetic',()=>{
 assert.deepEqual(calculateVerifiedTotal({subtotal:50000,promotion:2000,vip:1000,points:500,delivery:3000}),{subtotal:50000,discount:3500,deliveryFee:3000,total:49500});
 assert.equal(calculateVerifiedTotal({subtotal:1000,promotion:1000}).total,0);
});
test('invalid financial values fail closed',()=>{
 for(const delivery of [-1,1.5,Infinity,NaN,'100',null]) assert.throws(()=>calculateVerifiedTotal({subtotal:1000,delivery}));
 assert.throws(()=>calculateVerifiedTotal({subtotal:1000,promotion:800,vip:300}));
 assert.throws(()=>calculateVerifiedTotal({subtotal:Number.MAX_SAFE_INTEGER,delivery:1}));
});
