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

test('ambiguous coupon and conflicting usage counters fail closed',()=>{
 const context={subtotal:10000,delivery:0,today:'2026-12-14',code:'SAVE'};
 assert.throws(()=>verifyCoupon({...context,catalog:[]}));
 assert.throws(()=>verifyCoupon({...context,catalog:[{code:'SAVE',val:100},{code:' save ',val:200}]}));
 assert.deepEqual(verifyCoupon({...context,code:'DELI',catalog:[{code:'DELI',type:'percent',val:100}]}),{promotion:0,deliveryDiscount:0});
 assert.throws(()=>run({limit:2,used:1,usedCount:2,val:100}));
});
