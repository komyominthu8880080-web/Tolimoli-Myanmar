import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyCoupon} from '../lib/verify-coupon.js';
const run=(d,code='SAVE')=>verifyCoupon({catalog:[{code,...d}],code,subtotal:10000,delivery:3000,today:'2026-12-14'});
test('coupon policy calculates fixed, percentage and delivery discounts',()=>{
 assert.deepEqual(run({type:'percent',val:10}),{promotion:1000,deliveryDiscount:0});
 assert.deepEqual(run({type:'fixed',val:500}),{promotion:500,deliveryDiscount:0});
 assert.deepEqual(run({type:'fixed',val:5000},'DELI1'),{promotion:0,deliveryDiscount:3000});
});
test('coupon policy rejects paused, expired, exhausted and invalid coupons',()=>{
 for(const d of [{paused:true},{expiry:'2026-12-13'},{limit:1,usedCount:1},{type:'percent',val:101}])assert.throws(()=>run({val:10,...d}));
});
