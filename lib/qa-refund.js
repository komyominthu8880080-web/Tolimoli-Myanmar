// QA full refund recording only; does not transfer funds or restore inventory.
export function planQaRefund(snapshot,id,identity,confirmation,now){
 if(identity?.admin!==true||typeof identity.uid!=='string'||!identity.uid||!Number.isSafeInteger(now)||now<=0)throw new Error('Unauthorized refund');
 if(typeof id!=='string'||!Object.hasOwn(snapshot.shop_orders||{},id))throw new Error('Unknown order');
 const order=snapshot.shop_orders[id];
 if(order.paymentStatus!=='verified_paid'||!Number.isSafeInteger(order.total)||order.total<=0)throw new Error('Invalid refund state');
 if(confirmation?.confirmed!==true||confirmation.orderId!==id||confirmation.amount!==order.total||confirmation.currency!=='MMK'||typeof confirmation.reference!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(confirmation.reference))throw new Error('Unverified refund');
 const key=confirmation.reference.toUpperCase();
 if(Object.hasOwn(snapshot.refundClaims||{},key))throw new Error('Duplicate refund reference');
 const next=structuredClone(snapshot);
 next.refundClaims??={};
 Object.defineProperty(next.refundClaims,key,{value:id,enumerable:true,writable:true,configurable:true});
 next.shop_orders[id]={...order,paymentStatus:'refunded',refundAmount:order.total,refundReference:key,refundedBy:identity.uid,refundedAt:now};
 return next;
}
