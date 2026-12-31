// Myanmar PTD numbering plan (2017): mobile NDC 9, subscriber 7–9
// digits, starting 1–9. Domestic trunk prefix 0; international CC +95.
// ITU Myanmar country code documentation updated May 2025:
// https://www.itu.int/oth/T0202000092/en
// Format checks are not proof of an assigned/active number or ownership.
const DIGITS='၀၁၂၃၄၅၆၇၈၉';
const LOCAL=/^09[1-9][0-9]{6,8}$/;
export const validMyanmarMobile=value=>typeof value==='string'&&LOCAL.test(value);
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
  primary_phone_invalid:'မြန်မာမိုဘိုင်းဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ (09 ဖြင့်စပြီး ဂဏန်း ၉–၁၁ လုံး)။',
  secondary_phone_invalid:'အပိုဖုန်းနံပါတ် မှားနေပါသည်။ မှန်ကန်စွာ ပြင်ပါ သို့မဟုတ် အလွတ်ထားပါ။',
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
  paint(primary,primaryHint,p?'✓ ဖုန်းနံပါတ် ပုံစံမှန်ပါသည်။':(force||a.trim()?checkoutPhoneMessage('primary_phone_invalid'):''),!p&&(force||!!a.trim()));
  paint(secondary,secondaryHint,blank?'':duplicate?checkoutPhoneMessage('duplicate_phone'):q?'✓ အပိုဖုန်းနံပါတ် ပုံစံမှန်ပါသည်။':checkoutPhoneMessage('secondary_phone_invalid'),!blank&&(!q||duplicate));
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
