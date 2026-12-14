import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaCancellation} from '../lib/qa-cancellation.js';
test('unpaid pending cancellation restores stock once without mutating input',()=>{
 const snapshot={shop_products:{p:{stock:3}},shop_orders:{QA1:{status:'pending',paymentStatus:'unpaid',reservations:[{key:'p',qty:2}]}}};
 const admin={uid:'a',admin:true};
 const next=planQaCancellation(snapshot,'QA1',admin,123);
 assert.equal(next.shop_products.p.stock,5);
 assert.equal(snapshot.shop_products.p.stock,3);
 assert.equal(next.shop_orders.QA1.status,'cancelled');
 assert.throws(()=>planQaCancellation(next,'QA1',admin,123));
 assert.throws(()=>planQaCancellation(snapshot,'QA1',{uid:'a'},123));
 for(const paymentStatus of ['verified_paid','pending_review']){
 const paid=structuredClone(snapshot);paid.shop_orders.QA1.paymentStatus=paymentStatus;
 assert.throws(()=>planQaCancellation(paid,'QA1',admin,123));
 }
});
