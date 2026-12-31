// Myanmar PTD numbering plan (2017): mobile NDC 9, subscriber 7–9
// digits, starting 1–9. Domestic trunk prefix 0; international CC +95.
// ITU Myanmar country code documentation updated May 2025:
// https://www.itu.int/oth/T0202000092/en
// Format checks are not proof of an assigned/active number or ownership.
const DIGITS='၀၁၂၃၄၅၆၇၈၉';
// New subscriber numbers are nine digits after 09 (11 domestic).
// Older, shorter ranges must match both their prefix and assigned length;
// never treat a partial modern number as a valid legacy number. PTD ITU OB
// 1080 (2015), pp. 9–10, and maintained Libphonenumber Myanmar metadata:
// https://www.itu.int/dms_pub/itu-t/opb/sp/T-SP-OB.1080-2015-OAS-PDF-E.pdf
// https://github.com/google/libphonenumber/blob/master/resources/PhoneNumberMetadata.xml
const MODERN=/^09[1-9][0-9]{8}$/;
const LEGACY_9=/^09(?:5[0-6]|6[3-8]|8[1345679]|9[089])[0-9]{5}$/;
const LEGACY_10=/^09(?:3[0-36]|[69]1)[0-9]{6}$/;
export function myanmarMobileKind(value){
 if(typeof value!=='string')return null;
 if(MODERN.test(value))return 'modern';
 if(LEGACY_9.test(value)||LEGACY_10.test(value))return 'legacy';
 return null;
}
export const validMyanmarMobile=value=>myanmarMobileKind(value)!==null;
export function normalizeMyanmarMobile(value){
 if(typeof value!=='string'||value.length>50)return null;
 let number=value.replace(/[၀-၉]/gu,ch=>String(DIGITS.indexOf(ch))).replace(/[ \u00a0\u202f-]/gu,'');
 // Only explicit international prefixes are converted; never invent a digit.
 if(number.startsWith('+95'))number='0'+number.slice(3);
 else if(number.startsWith('0095'))number='0'+number.slice(4);
 return validMyanmarMobile(number)?number:null;
}
export function checkoutPhonePair(primary,secondary){
 const phone=normalizeMyanmarMobile(primary),blank=typeof secondary==='string'&&secondary.trim()==='';
 if(!phone)return {ok:false,reason:'primary_phone_invalid',primaryValid:false,secondaryValid:blank||!!normalizeMyanmarMobile(secondary)};
 const phone2=blank?'':normalizeMyanmarMobile(secondary);
 if(!blank&&!phone2)return {ok:false,reason:'secondary_phone_invalid',primaryValid:true,secondaryValid:false};
 if(phone2===phone)return {ok:false,reason:'duplicate_phone',primaryValid:true,secondaryValid:false};
 return {ok:true,phone,phone2,primaryValid:true,secondaryValid:true};
}
export function checkoutPhoneMessage(reason){
 return ({
  primary_phone_invalid:'ဖုန်းနံပါတ် မပြည့်စုံပါ သို့မဟုတ် ပုံစံမှားနေပါသည်။ 09 ဖြင့်စပြီး ၁၁ လုံး ပြည့်အောင် ပြန်စစ်ပါ။',
  secondary_phone_invalid:'အပိုဖုန်းနံပါတ် မပြည့်စုံပါ သို့မဟုတ် ပုံစံမှားနေပါသည်။ ၁၁ လုံး ပြည့်အောင် ပြန်စစ်ပါ သို့မဟုတ် အလွတ်ထားပါ။',
  duplicate_phone:'ပင်မဖုန်းနှင့် အပိုဖုန်းနံပါတ် မတူရပါ။'
 })[reason]??'';
}
export function installCheckoutPhoneValidation(doc){
 const primary=doc?.getElementById('custPhone'),secondary=doc?.getElementById('custPhone2'),primaryHint=doc?.getElementById('tlmErrPhone'),secondaryHint=doc?.getElementById('tlmErrPhone2');
 if(!primary||!secondary||!primaryHint||!secondaryHint)return null;
 function paint(input,hint,text,invalid){
  hint.textContent=text;hint.hidden=!text;hint.style.color=invalid?'#ff9b9b':'#a6e3bc';
  input.setAttribute('aria-invalid',String(invalid));input.setAttribute('aria-describedby',hint.id);
  input.style.borderColor=invalid?'#ff7777':'';
 }
 function sync({force=false,focus=false,normalize=false}={}){
  const a=String(primary.value??''),b=String(secondary.value??''),p=normalizeMyanmarMobile(a),q=normalizeMyanmarMobile(b),blank=b.trim()==='',duplicate=!!p&&q===p;
  paint(primary,primaryHint,p?(myanmarMobileKind(p)==='legacy'?'✓ သတ်မှတ်ထားသော ဖုန်းပုံစံဟောင်း ဖြစ်ပါသည်။ နံပါတ် ပြန်စစ်ပေးပါ။':'✓ ဖုန်းနံပါတ် ၁၁ လုံး ပုံစံမှန်ပါသည်။'):(force||a.trim()?checkoutPhoneMessage('primary_phone_invalid'):''),!p&&(force||!!a.trim()));
  paint(secondary,secondaryHint,blank?'':duplicate?checkoutPhoneMessage('duplicate_phone'):q?(myanmarMobileKind(q)==='legacy'?'✓ သတ်မှတ်ထားသော အပိုဖုန်းပုံစံဟောင်း ဖြစ်ပါသည်။ နံပါတ် ပြန်စစ်ပေးပါ။':'✓ အပိုဖုန်းနံပါတ် ၁၁ လုံး ပုံစံမှန်ပါသည်။'):checkoutPhoneMessage('secondary_phone_invalid'),!blank&&(!q||duplicate));
  if(normalize){if(p)primary.value=p;if(q&&!duplicate)secondary.value=q;}
  if(focus){if(!p)primary.focus?.();else if(!blank&&(!q||duplicate))secondary.focus?.();}
  return checkoutPhonePair(a,b);
 }
 for(const input of [primary,secondary]){
  input.addEventListener('input',()=>sync());
  input.addEventListener('blur',()=>sync({normalize:true}));
 }
 sync();return {sync};
}
