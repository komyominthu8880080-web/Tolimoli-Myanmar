// Pure policy helper. Catalog and amounts must come from trusted server reads.
export function verifyCoupon({catalog,code,subtotal,delivery,today}) {
 if(!Number.isSafeInteger(subtotal)||subtotal<0||!Number.isSafeInteger(delivery)||delivery<0||!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error('Invalid coupon context');
 if(typeof code!=='string') throw new Error('Invalid coupon code');
 const normalized=code.trim().toUpperCase();
 if(!normalized)return {promotion:0,deliveryDiscount:0};
 const matches=Object.values(catalog||{}).filter(d=>typeof d?.code==='string'&&d.code.trim().toUpperCase()===normalized);
 if(matches.length!==1)throw new Error('Unknown or ambiguous coupon');
 const d=matches[0];
 if(d.paused|| (d.expiry&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.expiry)||d.expiry<today)))throw new Error('Unavailable coupon');
 const limit=Number(d.limit??0),used=Math.max(Number(d.used??0),Number(d.usedCount??0));
 if(!Number.isSafeInteger(limit)||limit<0||!Number.isSafeInteger(used)||used<0||(limit>0&&used>=limit))throw new Error('Coupon limit unavailable');
 const val=Number(d.val);
 if(!Number.isFinite(val)||val<0||(d.type==='percent'&&val>100))throw new Error('Invalid coupon value');
 const isDelivery=d.category==='deli'||normalized.startsWith('DE')||normalized.includes('DELI');
 const base=isDelivery?delivery:subtotal;
 const amount=d.type==='percent'?Math.round(base*(val/100)):val;
 if(!Number.isSafeInteger(amount))throw new Error('Invalid coupon amount');
 return {promotion:isDelivery?0:Math.min(base,amount),deliveryDiscount:isDelivery?Math.min(base,amount):0};
}
