import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaPayment} from '../lib/qa-payment.js';
test('payment evidence never marks settlement and duplicate claims are rejected',()=>{
 const ctx={method:'KBZPay',reference:' abc-123 ',slipUrl:'https://example.invalid/slip.png',orderId:'QA1',claims:{}};
 assert.deepEqual(planQaPayment(ctx),{paymentStatus:'pending_review',claimKey:'KBZPay:ABC-123'});
 assert.equal(planQaPayment({...ctx,reference:''}).claimKey,null);
 assert.equal(planQaPayment({...ctx,method:'COD',slipUrl:''}).paymentStatus,'unpaid');
 for(const patch of [{claims:{'KBZPay:ABC-123':'QA0'}},{slipUrl:''},{slipUrl:'http://example.invalid/a'},{reference:'a/b'},{method:'unknown'}])assert.throws(()=>planQaPayment({...ctx,...patch}));
});
