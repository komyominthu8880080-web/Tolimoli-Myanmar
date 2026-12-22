// Existing storefront input mapping for the reserved rehearsal only.
// Pricing is revalidated by the bounded server. Unsupported delivery/payment
// paths fail closed instead of falling back to Firebase/cart totals.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
export function captureStorefrontCheckout({origin,doc,cart,display,deliveryConfig,deliveryName,member,couponCode,pointsUsed,gift,selectedPayment,taxi}){
 const fail=reason=>({ok:false,reason});
 if(origin!==FENCE_TEST_ORIGIN||!Array.isArray(cart)||!cart.length||!display||!Number.isSafeInteger(display.grandTotal)||display.grandTotal<0)return fail('checkout_view_unconfirmed');
 const value=id=>String(doc.getElementById(id)?.value??'').trim();
 const contact={customer:value('custName'),phone:value('custPhone'),address:value('custAddress'),specialNote:value('custSpecialNote')};
 if(!contact.customer||!contact.phone||!contact.address||!contact.phone.match(/^09[0-9]{7,10}$/))return fail('contact_required');
 const township=value('custTownshipInput'),matches=(deliveryConfig?.companies??[]).filter(c=>c.name===deliveryName);
 if(taxi||!township||matches.length!==1||typeof matches[0].id!=='string')return fail('delivery_not_verified');
 const method=String(selectedPayment??'').toLowerCase();
 const payment=method==='cod'?'COD':method.includes('wave')?'WavePay':method.includes('kbz')||method==='kpay'?'KBZPay':null;
 // External prepaid transfer proof cannot be confirmed by a synthetic test.
 if(payment!=='COD')return fail('payment_verification_required');
 if(doc.getElementById('slipFileInput')?.files?.length)return fail('payment_verification_required');
 const items=[];
 for(const it of cart){
  if(!Number.isSafeInteger(it.qty)||it.qty<1)return fail('invalid_cart_line');
  if(it.isCombo){
   if(typeof it.id!=='string'||!Array.isArray(it.bundleItems)||it.bundleItems.length!==2)return fail('combo_mapping_required');
   items.push({dealId:it.id,qty:it.qty,mainColor:it.bundleItems[0].color??'',bundleColor:it.bundleItems[1].color??''});
  }else{if(typeof it.id!=='string')return fail('invalid_cart_line');items.push({id:it.id,color:it.color??'',qty:it.qty});}
 }
 const memberCode=member?.code??null,useWallet=doc.getElementById('chkUseMemberWallet')?.checked===true;
 if((useWallet||pointsUsed)&&!memberCode)return fail('member_identity_required');
 if(gift&&typeof gift.configGiftId!=='string')return fail('gift_mapping_required');
 return {ok:true,cart:items,contact,expectedTotal:display.grandTotal,pricing:{shipping:{carrierId:matches[0].id,township},payment,memberCode,useWallet,pointsUsed:pointsUsed??0,couponCode:couponCode?String(couponCode).trim().toUpperCase():null,giftId:gift?.configGiftId??null}};
}
