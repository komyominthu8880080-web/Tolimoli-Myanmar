// QA policy only: eligibleGiftIds must be derived from verified campaign rules.
export function verifyQaFreeGift(items,eligibleGiftIds) {
 if(!Array.isArray(items)||!Array.isArray(eligibleGiftIds))throw new Error('Invalid gift context');
 const gifts=items.filter(item=>item?.isFreeGift===true);
 if(gifts.length>1)throw new Error('Multiple gifts');
 if(!gifts.length)return null;
 const gift=gifts[0];
 if(gift.qty!==1||gift.price!==0||typeof gift.id!=='string'||!eligibleGiftIds.includes(gift.id))throw new Error('Unauthorized gift');
 return {id:gift.id,qty:1,price:0,isFreeGift:true};
}
