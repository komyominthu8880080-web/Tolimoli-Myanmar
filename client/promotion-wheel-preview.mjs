// Owner-only, local, no-value promotion policy calculator. No network, storage,
// random draw, coupon/code issuance, account identifiers, checkout, or server writes.
export const PROMOTION_WHEEL_PREVIEW=Object.freeze({
 id:'promotion-wheel-preview-v1',liveEnabled:false,days:7,maxDrawsPerDay:20,dailyCap:5000,
 campaignCap:35000,maxNominal:1500,minSubtotal:20000,expiryHours:168,
 odds:Object.freeze([Object.freeze({kind:'none',nominal:0,percent:40}),Object.freeze({kind:'discount-500',nominal:500,percent:30}),Object.freeze({kind:'discount-1000',nominal:1000,percent:20}),Object.freeze({kind:'delivery-1500',nominal:1500,percent:10})])
});
const p=PROMOTION_WHEEL_PREVIEW;
const isInteger=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const boolean=v=>typeof v==='boolean';
const no=(reason)=>({ok:false,reason,simulationOnly:true,financialEffect:false});
const yes=(result)=>({ok:true,...result,simulationOnly:true,financialEffect:false});
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function hypotheticalAdmission(x){
 if(!exact(x,['hypotheticalOn','campaignDay','verifiedShopper','alreadyDrew','todayDraws','todayReserved','campaignReserved'])||
   ![x.hypotheticalOn,x.verifiedShopper,x.alreadyDrew].every(boolean)||
   !isInteger(x.campaignDay,0,365)||!isInteger(x.todayDraws,0,p.maxDrawsPerDay)||
   !isInteger(x.todayReserved,0,p.dailyCap)||!isInteger(x.campaignReserved,x.todayReserved,p.campaignCap)||
   x.todayReserved>x.todayDraws*p.maxNominal)return no('invalid');
 if(!x.hypotheticalOn)return no('off');
 if(x.campaignDay<1||x.campaignDay>p.days)return no('period');
 if(!x.verifiedShopper)return no('verification');
 if(x.alreadyDrew)return no('once');
 if(x.todayDraws>=p.maxDrawsPerDay)return no('count');
 if(p.dailyCap-x.todayReserved<p.maxNominal||p.campaignCap-x.campaignReserved<p.maxNominal)return no('budget');
 return yes({reason:'admitted',dailyRemaining:p.dailyCap-x.todayReserved,campaignRemaining:p.campaignCap-x.campaignReserved,nominalCeiling:p.maxNominal});
}
export function hypotheticalRedemption(x){
 if(!exact(x,['kind','owned','alreadyUsed','ageHours','subtotal','deliveryFee','vip','otherCoupon'])||
   ![x.owned,x.alreadyUsed,x.vip,x.otherCoupon].every(boolean)||
   !isInteger(x.ageHours,0,1000000)||!isInteger(x.subtotal,0,100000000)||!isInteger(x.deliveryFee,0,100000000))return no('invalid');
 const award=p.odds.find(a=>a.kind===x.kind);if(!award)return no('invalid');
 if(!x.owned)return no('ownership');if(x.alreadyUsed)return no('used');if(x.ageHours>=p.expiryHours)return no('expired');
 if(x.subtotal<p.minSubtotal)return no('subtotal');if(x.vip||x.otherCoupon)return no('stack');
 const nominal=award.nominal,items=award.kind.startsWith('discount-')?Math.min(x.subtotal,nominal):0,
 delivery=award.kind==='delivery-1500'?Math.min(x.deliveryFee,nominal):0;
 if(items+delivery<=0)return no('noValue');
 return yes({reason:'eligible',items,delivery,nominalReserved:nominal,simulatedTotal:x.subtotal+x.deliveryFee-items-delivery});
}
const reasons=Object.freeze({invalid:'TEST တန်ဖိုးများ ပြန်စစ်ပါ။',off:'OFF — လှည့်ခွင့်အသစ် မရှိပါ။',period:'၇ ရက် Campaign ကာလအတွင်း မဟုတ်ပါ။',verification:'ဝယ်သူအကောင့် အတည်ပြုမှုလိုပါသည်။',once:'ယနေ့ လှည့်ပြီးဖြစ်ပါသည်။',count:'ယနေ့ အကြိမ် 20 ပြည့်ပါပြီ။',budget:'အမြင့်ဆုံးဆု 1,500 Ks အတွက် ကျန် TEST ဘတ်ဂျက် မလုံလောက်ပါ။',ownership:'ကိုယ်ပိုင် TEST Coupon မဟုတ်ပါ။',used:'TEST Coupon အသုံးပြုပြီး ဖြစ်ပါသည်။',expired:'၇ ရက် TEST သက်တမ်း ကုန်ပါပြီ။',subtotal:'ပစ္စည်းတန်ဖိုး 20,000 Ks အနည်းဆုံး လိုပါသည်။',stack:'VIP / အခြား Coupon နှင့် ပေါင်းသုံး၍မရပါ။',noValue:'TEST လျှော့ရမည့် တန်ဖိုး မရှိပါ။'});
const money=x=>x.toLocaleString('en-US')+' Ks';
export function mountPromotionPreview(root,{isCurrent=()=>false}={}){
 if(!root?.ownerDocument||!isCurrent())return false;
 const doc=root.ownerDocument,add=(parent,tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;};
 const card=add(root,'section');card.id='promotionWheelPreview';card.setAttribute('aria-label','Lucky Wheel မူကြမ်း');card.style.cssText='border:1px solid #b49e78;border-radius:12px;padding:12px;margin:12px 0;overflow-wrap:anywhere;min-width:0';
 add(card,'h4','Lucky Wheel · မူကြမ်း / Preview ONLY');
 add(card,'p','Live: OFF — ဆုအစစ်၊ Coupon အစစ်၊ လှည့်ခြင်း၊ အော်ဒါ၊ ငွေစာရင်း သို့မဟုတ် Stock ပြောင်းလဲခြင်း မရှိပါ။ TEST တွက်ချက်မှုသာ။');
 const intro=add(card,'p','အခမဲ့၊ တစ်နေ့တစ်ကြိမ်၊ မြန်မာစံတော်ချိန် ၇ ရက် · အများဆုံး 20 draws/day · 5,000 Ks/day · 35,000 Ks စုစုပေါင်း။');
 add(card,'p','TEST ဖြစ်နိုင်ခြေ — ဆုမရ 40% · 500 Ks 30% · 1,000 Ks 20% · Deli 1,500 Ks အထိ 10%။ အမြင့်ဆုံးတန်ဖိုးအတွက် ကျန်ငွေမလုံလောက်ပါက လှည့်ခွင့်ပိတ်မည်။');
 add(card,'p','ပစ္စည်းတန်ဖိုး 20,000 Ks အနည်းဆုံး၊ သက်တမ်း ၇ × 24 နာရီ၊ တစ်ကြိမ်သာ၊ VIP/အခြား Coupon နှင့် မပေါင်းရ။ OFF ဖြစ်စဉ် ဆုအသစ်မရှိပဲ သက်တမ်းရှိပြီးသား TEST Coupon ကို စစ်နိုင်သည်။');
 const toggle=add(card,'button','TEST စည်းမျဉ်းတွက်ချက်မှု ဖွင့်မည်');toggle.type='button';toggle.id='promotionPreviewToggle';toggle.className='btn-secondary';toggle.setAttribute('aria-expanded','false');
 const panel=add(card,'div');panel.id='promotionPreviewPanel';panel.hidden=true;
 toggle.onclick=()=>{if(!isCurrent())return;panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.textContent=panel.hidden?'TEST စည်းမျဉ်းတွက်ချက်မှု ဖွင့်မည်':'TEST စည်းမျဉ်းတွက်ချက်မှု ပိတ်မည်';};
 const field=(parent,key,label,type,value,min,max)=>{const line=add(parent,'label',label+' ');line.style.cssText='display:block;margin:8px 0';const input=add(line,'input');input.id='promotionPreview_'+key;input.type=type;if(type==='checkbox'){input.checked=value;input.style.width='auto';}else{input.value=String(value);input.min=String(min);input.max=String(max);input.step='1';input.style.cssText='min-width:0;max-width:100%';}return input;};
 const number=(parent,key,label,v,min,max)=>field(parent,key,label,'number',v,min,max);
 const check=(parent,key,label,v=false)=>field(parent,key,label,'checkbox',v);
 const testAdmission=add(panel,'fieldset');testAdmission.style.minWidth='0';add(testAdmission,'legend','ဆုအသစ်ထုတ်နိုင်မနိုင် — TEST အခြေအနေ');
 const adm={hypotheticalOn:check(testAdmission,'hypotheticalOn','TEST အခြေအနေသာ ON'),campaignDay:number(testAdmission,'campaignDay','Campaign နေ့ (1–7)',1,0,365),verifiedShopper:check(testAdmission,'verifiedShopper','TEST ဝယ်သူ အတည်ပြုပြီး',true),alreadyDrew:check(testAdmission,'alreadyDrew','ယနေ့လှည့်ပြီး'),todayDraws:number(testAdmission,'todayDraws','ယနေ့ TEST အကြိမ်ရေ',0,0,20),todayReserved:number(testAdmission,'todayReserved','ယနေ့ TEST သတ်မှတ်ငွေ',0,0,5000),campaignReserved:number(testAdmission,'campaignReserved','စုစုပေါင်း TEST သတ်မှတ်ငွေ',0,0,35000)};
 const runAdm=add(testAdmission,'button','TEST ခွင့်ပြုချက် တွက်မည်');runAdm.type='button';runAdm.id='promotionPreviewAdmission';runAdm.className='btn-secondary';
 const admOut=add(testAdmission,'p','OFF — TEST အခြေအနေ');admOut.id='promotionPreviewAdmissionResult';admOut.setAttribute('role','status');admOut.setAttribute('aria-live','polite');
 const inputs=obj=>Object.fromEntries(Object.entries(obj).map(([k,x])=>[k,x.type==='checkbox'?x.checked:x.tagName==='SELECT'?x.value:x.value.trim()===''?NaN:Number(x.value)]));
 runAdm.onclick=()=>{if(!isCurrent())return;const r=hypotheticalAdmission(inputs(adm));admOut.textContent=r.ok?'TEST အခြေအနေ ခွင့်ရှိသည် — ယနေ့ကျန် '+money(r.dailyRemaining)+' / စုစုပေါင်းကျန် '+money(r.campaignRemaining)+'။ ဆု မထုတ်ပေးပါ။':reasons[r.reason];};
 const testRedeem=add(panel,'fieldset');testRedeem.style.minWidth='0';add(testRedeem,'legend','ရှိပြီးသား TEST Coupon တွက်ချက်မှု');
 const sel=add(add(testRedeem,'label','နမူနာဆုကို ရွေးရန် '),'select');sel.id='promotionPreview_kind';
 for(const [value,label] of [['none','ဆုမရ'],['discount-500','500 Ks'],['discount-1000','1,000 Ks'],['delivery-1500','Deli 1,500 Ks အထိ']]){const o=add(sel,'option',label);o.value=value;}sel.value='discount-1000';
 const red={kind:sel,owned:check(testRedeem,'owned','ကိုယ်ပိုင် TEST Coupon',true),alreadyUsed:check(testRedeem,'alreadyUsed','အသုံးပြုပြီး'),ageHours:number(testRedeem,'ageHours','TEST Coupon သက်တမ်း (နာရီ)',0,0,1000000),subtotal:number(testRedeem,'subtotal','TEST ပစ္စည်းတန်ဖိုး',20000,0,100000000),deliveryFee:number(testRedeem,'deliveryFee','TEST ပို့ခ',1500,0,100000000),vip:check(testRedeem,'vip','VIP ပါဝင်သည်'),otherCoupon:check(testRedeem,'otherCoupon','အခြား Coupon ပါဝင်သည်')};
 const runRed=add(testRedeem,'button','TEST စျေးနှုန်း တွက်မည်');runRed.type='button';runRed.id='promotionPreviewRedemption';runRed.className='btn-secondary';
 const redOut=add(testRedeem,'p','နမူနာသာ — TEST coupon မထုတ်ပါ။');redOut.id='promotionPreviewRedemptionResult';redOut.setAttribute('role','status');redOut.setAttribute('aria-live','polite');
 runRed.onclick=()=>{if(!isCurrent())return;const r=hypotheticalRedemption(inputs(red));redOut.textContent=r.ok?'TEST သာ — ပစ္စည်းလျှော့ '+money(r.items)+' / ပို့ခလျှော့ '+money(r.delivery)+' / နမူနာ စုစုပေါင်း '+money(r.simulatedTotal)+'။ တကယ်မသုံးပါ။':reasons[r.reason];};
 add(panel,'p','တွက်ချက်မှုသည် session ယာယီသာ ဖြစ်သည်။ ဘာမှမသိမ်းပါ။ Wallet/Points၊ အော်ဒါနှင့် Live Coupon Settings တို့ကို မချိတ်ဆက်ထားပါ။');
 return true;
}
