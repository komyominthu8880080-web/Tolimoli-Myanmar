// QA only: identity and settlement must originate from trusted server verification.
export function planQaPaymentApproval(order,identity,settlement,now) {
 if(identity?.admin!==true||typeof identity.uid!=='string'||!identity.uid)throw new Error('Admin required');
 if(!order||order.paymentStatus!=='pending_review')throw new Error('Invalid payment transition');
 if(settlement?.confirmed!==true||settlement.orderId!==order.id||!Number.isSafeInteger(order.total)||order.total<=0||settlement.amount!==order.total||settlement.currency!=='MMK')throw new Error('Settlement mismatch');
 if(typeof settlement.reference!=='string'||!settlement.reference.trim()||!Number.isSafeInteger(now)||now<=0)throw new Error('Invalid confirmation');
 return {...order,paymentStatus:'verified_paid',paymentApprovedBy:identity.uid,paymentApprovedAt:now,settlementReference:settlement.reference};
}
