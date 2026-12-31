// Shared storefront/server policy for Blue-approved, prepaid-only unlisted
// town delivery. Only a uniquely configured bus carrier's own positive fee is
// eligible. Do not guess prices or assume a missing fee means free delivery.
const list=x=>Array.isArray(x)?x.filter(Boolean):x&&typeof x==='object'?Object.values(x).filter(Boolean):[];
const key=s=>String(s??'').normalize('NFC').trim().toLowerCase()
 .replace(/[\s\u200b\u200c\u200d\u2060\ufeff]/gu,'')
 .replace(/\(ဂိတ်ချ\)$/u,'').replace(/(?:မြို့နယ်|မြို့)$/u,'');
export const isBusCarrier=c=>c?.id==='bus'||typeof c?.name==='string'&&c.name.includes('ကားဂိတ်');
const idOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const feeOK=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
export function validUnlistedTown(value){
 if(typeof value!=='string'||value.length>150||/[\p{Cc}\p{Cf}]/u.test(value.replace(/[\u200b\u200c\u200d\u2060\ufeff]/gu,'')))return false;
 const n=value.normalize('NFC').trim(),k=key(n);
 return k.length>=2&&/^[\p{L}\p{M}\p{N} .,'’()\-/]+$/u.test(n)&&/[\p{L}]/u.test(n)&&!['other','unknown','others','all','အခြား','မသိ','မြန်မာ','ရန်ကုန်','yangon'].includes(k);
}
export function configuredBusFallback(companies){
 const choices=list(companies).filter(isBusCarrier);
 if(choices.length!==1)return null;
 const c=choices[0];
 // Public projection explicitly names the server-verified amount.
 const projected=!Object.hasOwn(c,'fee')&&Object.hasOwn(c,'fallbackFee');
 const fee=projected?c.fallbackFee:c.fee;
 if(!idOK(c.id)||!feeOK(fee)||typeof c.name!=='string'||!c.name.trim())return null;
 // Raw config must explicitly deny COD. Projection carries only fallbackFee
 // when the same raw check passed.
 if(projected?c.fallbackPrepaidOnly!==true:c.isCod!==false)return null;
 return {carrier:c,fee};
}
export function unknownTownDelivery(companies,value){
 if(!validUnlistedTown(value))return null;
 const q=key(value),items=list(companies);
 // Existing/partially typed destinations must use their real configured route.
 for(const c of items){const rows=Array.isArray(c.townDetails)?c.townDetails:list(c.townships);for(const t of rows){const k=key(typeof t==='string'?t:t?.name);
  if(k&&(k===q||k.includes(q)))return null;
 }}
 const f=configuredBusFallback(items);
 if(!f)return null;
 return {carrier:f.carrier,town:{name:value.normalize('NFC').trim(),fee:f.fee,cod:false,fallback:true}};
}
export const BUS_DELI_LABEL='ကားဂိတ်အထိ Deli ခ';
export const BUS_TOTAL_LABEL='ဆိုင်သို့ ယခုငွေလွှဲရမည့် စုစုပေါင်း';
export const BUS_COD_TOTAL_LABEL='ဆိုင်သို့ ကျသင့်ငွေ စုစုပေါင်း';
export const BUS_FREIGHT_NOTICE='ကားတန်ဆာခ မပါဝင်သေးပါ။ ပစ္စည်းထုတ်ယူချိန်တွင် သက်ဆိုင်ရာကားဂိတ်၌ ကားတန်ဆာခကို သီးသန့်ပေးချေရပါမည်။';
export const UNLISTED_TOWN_NOTICE='လူကြီးမင်း၏မြို့နယ်သည် အိမ်အရောက်ငွေချေစာရင်းတွင် မပါဝင်သဖြင့် ကားဂိတ်မှတစ်ဆင့် ကြိုတင်ငွေလွှဲစနစ်ဖြင့်သာ မှာယူနိုင်ပါသည်။';
// Receipts use recorded delivery evidence only (not user-entered address).
export const isBusReceipt=r=>typeof r?.busGate==='string'&&r.busGate.trim().length>0;
