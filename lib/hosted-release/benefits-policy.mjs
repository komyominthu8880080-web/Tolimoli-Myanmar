// Synthetic release policy. Read only by the isolated Test checkout.
export const couponCode=v=>typeof v==='string'&&/^QA-[A-Z0-9-]{1,24}$/.test(v);
export async function readBenefits(db,uid,code,now,prior){
 if(prior){
   if((prior.coupon?.code??null)!==(code??null))return {status:409,code:'request_id_reused'};
   return {terms:prior};
 }
 const vip=await db.prepare('SELECT bps,free_delivery AS freeDelivery,revision FROM rqa_qa_vip_profiles WHERE uid=?').bind(uid).first();
 const terms={vip:vip??null,coupon:null};
 if(code!=null){
   const c=await db.prepare('SELECT code,kind,value,paused,expires_at AS expires,revision,max_uses AS cap FROM rqa_qa_coupon_policy WHERE code=?').bind(code).first();
   if(!c||c.paused||now>=c.expires)return {status:409,code:'coupon_unavailable'};
   const uses=await db.prepare('SELECT count(*) AS n FROM rqa_qa_coupon_uses WHERE code=?').bind(code).first();
   if(uses.n>=c.cap)return {status:409,code:'coupon_unavailable'};
   terms.coupon={code:c.code,kind:c.kind,value:c.value,revision:c.revision};
 }
 return {terms};
}
export function benefitAmounts(sub,fee,terms){
 const vip=terms?.vip, c=terms?.coupon;
 // Percentage acts on original merchandise; total never crosses its bucket.
 const vipDiscount=vip?Math.min(sub,Math.round(sub*vip.bps/10000)):0;
 const vipDelivery=vip?.freeDelivery?fee:0;
 const couponItems=c?.kind==='percent_items'?Math.min(sub-vipDiscount,Math.round(sub*c.value/10000))
   :c?.kind==='fixed_items'?Math.min(sub-vipDiscount,c.value):0;
 const couponDelivery=c?.kind==='fixed_delivery'?Math.min(fee-vipDelivery,c.value):0;
 return {vipDiscount,vipDelivery,couponItems,couponDelivery,itemsDue:sub-vipDiscount-couponItems,deliveryDue:fee-vipDelivery-couponDelivery};
}
