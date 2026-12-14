import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaRefund} from '../lib/qa-refund.js';
test('refund records trusted full settlement without changing stock',()=>{
 const s={shop_orders:{QA1:{total:5000,paymentStatus:'verified_paid'}},shop_products:{p:{stock:3}}};
 const admin={uid:'a',admin:true},c={confirmed:true,orderId:'QA1',amount:5000,currency:'MMK',reference:'REF1'};
 const next=planQaRefund(s,'QA1',admin,c,123);
 assert.equal(next.shop_orders.QA1.paymentStatus,'refunded');
 assert.equal(next.refundClaims.REF1,'QA1');
 assert.deepEqual(next.shop_products,s.shop_products);
 assert.equal(s.shop_orders.QA1.paymentStatus,'verified_paid');
 assert.throws(()=>planQaRefund(next,'QA1',admin,c,124));
 assert.throws(()=>planQaRefund(s,'QA1',{uid:'a'},c,123));
 for(const patch of [{amount:1},{confirmed:false},{currency:'USD'},{orderId:'QA2'}])assert.throws(()=>planQaRefund(s,'QA1',admin,{...c,...patch},123));
 assert.throws(()=>planQaRefund({...s,refundClaims:{REF1:'QA2'}},'QA1',admin,c,123));
});
