import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaPaymentApproval} from '../lib/qa-payment-approval.js';
test('approval requires trusted admin and matching settlement and rejects repeat approval',()=>{
 const order={id:'QA1',total:5000,paymentStatus:'pending_review'};
 const admin={uid:'admin1',admin:true};
 const settlement={confirmed:true,orderId:'QA1',amount:5000,currency:'MMK',reference:'QA_REF'};
 const approved=planQaPaymentApproval(order,admin,settlement,123);
 assert.equal(approved.paymentStatus,'verified_paid');
 assert.equal(approved.paymentApprovedBy,'admin1');
 assert.equal(order.paymentStatus,'pending_review');
 assert.throws(()=>planQaPaymentApproval(approved,admin,settlement,123));
 assert.throws(()=>planQaPaymentApproval(order,{uid:'customer'},settlement,123));
 for(const patch of [{confirmed:false},{amount:4999},{orderId:'QA2'},{currency:'USD'},{reference:''}])assert.throws(()=>planQaPaymentApproval(order,admin,{...settlement,...patch},123));
});
