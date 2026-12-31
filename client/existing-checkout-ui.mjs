// Existing storefront DOM adapter (production-shaped candidate). It preserves
// the original submit button and field IDs. No call to original submitOrder,
// Firebase, Telegram, or payment proof transfer if any condition is unverified.
import {checkoutPhonePair,checkoutPhoneMessage} from './myanmar-phone.mjs';
const PAYMENTS={cod:'COD',kpay:'KBZPay',kbzpay:'KBZPay',wave:'WavePay',wavepay:'WavePay',cbpay:'CB Pay',ayapay:'AYA Pay',uabpay:'UAB Pay',banking:'Banking',bank:'Banking'};
const ORIGIN='https://www.tolimolimyanmar.com';
const fail=(reason)=>({ok:false,reason});
export function captureCheckoutContact(doc){
 const value=id=>String(doc.getElementById(id)?.value??'').trim();
 const contact={customer:value('custName'),phone:value('custPhone'),address:value('custAddress'),specialNote:value('custSpecialNote')};
 const phones=checkoutPhonePair(contact.phone,value('custPhone2'));
 if(!phones.ok)return fail(phones.reason);
 if(!contact.customer||!contact.address)return fail('contact_required');
 contact.phone=phones.phone;const phone2=phones.phone2;
 // Preserve the old request fingerprint for customers who do not enter a second number.
 if(phone2)contact.phone2=phone2;
 return {ok:true,contact};
}
export function captureCheckout({origin,doc,cart,display,deliveryConfig,deliveryName,member,couponCode,pointsUsed,gift,selectedPayment,taxi}){
 if(origin!==ORIGIN||!Array.isArray(cart)||!cart.length||!Number.isSafeInteger(display?.grandTotal)||display.grandTotal<0)return fail('checkout_view_unconfirmed');
 const value=id=>String(doc.getElementById(id)?.value??'').trim();
 const capturedContact=captureCheckoutContact(doc);if(!capturedContact.ok)return capturedContact;const {contact}=capturedContact;
 const township=value('custTownshipInput'),matches=(deliveryConfig?.companies??[]).filter(c=>c.name===deliveryName);
 if(!township||matches.length!==1||typeof matches[0].id!=='string'||Boolean(taxi)!==(matches[0].id==='yangon_taxi_express'))return fail('delivery_not_verified');
 // No guessed carrier/fee/station: backend verifies named route configuration.
 const gate=doc.getElementById('customerBusGateSection');
 const isBus=matches[0].id==='bus'||String(matches[0].name??'').includes('ကားဂိတ်');
 let gateInput;
 if(isBus){
  const g=value('checkoutBusGateSelect');
  if(!gate||gate.style.display==='none'||!g)return fail('bus_gate_requires_verified_adapter');
  if(g==='AUTO_SHOP_DELI')gateInput={kind:'auto'};
  else if(['CUSTOM_OTHER','CUSTOM_OTHER_GATE'].includes(g)){const note=value('customGateNoteInput');if(!note||note.length>200)return fail('bus_gate_requires_verified_adapter');gateInput={kind:'custom',note};}
  else gateInput={kind:'station',id:g};
 }else if(gate&&gate.style.display!=='none'&&value('checkoutBusGateSelect'))return fail('bus_gate_requires_verified_adapter');
 const payment=PAYMENTS[String(selectedPayment??'').toLowerCase().replace(/\s/g,'')],file=doc.getElementById('slipFileInput')?.files?.[0],reference=value('slipTrxIdInput');
 if(!payment||(payment==='COD'&&(file||reference))||(payment!=='COD'&&(!file||file.size>700*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)||!/^([A-Za-z0-9_-]{1,100})?$/.test(reference))))return fail('payment_proof_adapter_required');
 const items=[];
 for(const it of cart){
  if(!Number.isSafeInteger(it.qty)||it.qty<1||typeof it.id!=='string')return fail('invalid_cart_line');
  if(it.isCombo){if(!Array.isArray(it.bundleItems)||it.bundleItems.length!==2)return fail('combo_mapping_required');items.push({dealId:it.id,qty:it.qty,mainColor:it.bundleItems[0].color??'',bundleColor:it.bundleItems[1].color??''});}
  else items.push({id:it.id,color:it.color??'',qty:it.qty});
 }
 const memberCode=member?.code??null,useWallet=doc.getElementById('chkUseMemberWallet')?.checked===true;
 if((useWallet||pointsUsed)&&!memberCode)return fail('member_identity_required');
 if(gift&&typeof gift.configGiftId!=='string')return fail('gift_mapping_required');
 return {ok:true,...(file?{file,reference}:{}),input:{cart:items,contact,expectedTotal:display.grandTotal,pricing:{shipping:{carrierId:matches[0].id,township,...(gateInput?{gate:gateInput}:{})},payment,memberCode,useWallet,pointsUsed:pointsUsed??0,couponCode:couponCode?String(couponCode).trim().toUpperCase():null,giftId:gift?.configGiftId??null}}};
}
const messages={prepaid_required:'ဆိုင်၏ လက်ရှိစာရင်းအရ ဤအော်ဒါကို COD မရပါ။ ငွေကြိုလွှဲရန်လိုပါသည်။ အော်ဒါ အတည်ပြုမှုကို အရင်ပြန်စစ်ပါ။',checkout_view_unconfirmed:'ခြင်းတောင်းနှင့် ကျသင့်ငွေကို ပြန်စစ်ပါ။',contact_required:'အမည်၊ ဖုန်းနှင့် လိပ်စာ အပြည့်အစုံဖြည့်ပါ။',secondary_phone_invalid:'ပင်မဖုန်းနှင့် မတူသော အပိုဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ။ မရှိပါက အလွတ်ထားနိုင်ပါသည်။',delivery_not_verified:'ပို့ဆောင်ရေးနှင့် မြို့နယ်ကို ပြန်ရွေးပါ။',payment_proof_adapter_required:'PNG၊ JPEG သို့မဟုတ် WebP ငွေလွှဲပြေစာ (700 KB အများဆုံး) တင်ပါ။ COD အတွက် မတင်ရပါ။',bus_gate_requires_verified_adapter:'ကားဂိတ် ချိတ်ဆက်မှု အတည်မပြုရသေးပါ။',checkout_review_required:'လက်ရှိအော်ဒါကို ပြန်စစ်ပါ။ အော်ဒါအသစ် မတင်ပါနှင့်။',previous_order_identity_required:'အရင်အော်ဒါတင်ထားသော အကောင့်ဖြင့် ပြန်ဝင်ပါ။',checkout_storage_unavailable:'အော်ဒါမှတ်တမ်း သိမ်း၍မရပါ။ ထပ်မတင်ပါနှင့်။'};
const notice=code=>checkoutPhoneMessage(code)|| (messages[code]??'အော်ဒါ အတည်ပြုချက် မရသေးပါ။ စာရင်းမထပ်စေရန် အရင်ပြန်စစ်ပါ။');
export function installCheckoutButton({target,doc,client,getState,onNotice,onReceipt}){
 if(target?.location?.origin!==ORIGIN||!doc||!client||typeof getState!=='function'||typeof onNotice!=='function'||typeof onReceipt!=='function')return null;
 const btn=doc.getElementById('btnSubmitOrder');if(!btn)return null;
 // The old inline onclick still calls submitOrder(), but the legacy function
 // is not retained or invoked by this bridge.
 let busy=false;
 const action=async()=>{
  if(busy)return fail('checkout_busy');
  busy=true;btn.disabled=true;
  try{
   const captured=captureCheckout({origin:ORIGIN,doc,...getState()});
   if(!captured.ok){onNotice(notice(captured.reason));return captured;}
   if(captured.file){const bytes=new Uint8Array(await captured.file.arrayBuffer());let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));captured.input.proof={mime:captured.file.type,reference:captured.reference,data:btoa(raw)};}
   const r=await client.submit(captured.input);
   if(!r?.ok||typeof r.orderId!=='string'||r.total!==captured.input.expectedTotal)throw Error('checkout_review_required');
   // The host should render the existing success UI only from this receipt.
   // Must not call legacy success side effects or send personal data externally.
   await onReceipt({orderId:r.orderId,total:r.total});return r;
  }catch(e){const code=String(e?.message??'');onNotice(notice(code));return fail(code);}
  finally{busy=false;btn.disabled=false;}
 };
 target.submitOrder=action;
 return {submit:action,recover:()=>client.recover(),nextOrder:id=>client.nextOrder(id)};
}
