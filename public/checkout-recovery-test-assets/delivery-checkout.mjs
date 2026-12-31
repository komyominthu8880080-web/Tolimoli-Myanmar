import {unknownTownDelivery,UNLISTED_TOWN_NOTICE,isBusCarrier,BUS_DELI_LABEL,BUS_TOTAL_LABEL,BUS_COD_TOTAL_LABEL,BUS_FREIGHT_NOTICE} from './delivery-fallback.mjs';
// Presentation only: browse the server-projected delivery policy and estimate
// local catalogue totals. The exact configured carrier id and township name
// are the only selection values passed to checkout; no invented fee or route.
const money=n=>Number.isSafeInteger(n)&&n>=0;
const fmt=n=>n.toLocaleString('en-US')+' Ks';
const clean=value=>String(value??'').normalize('NFC').toLowerCase().replace(/[\s\u200b\u200c\u200d\u2060\ufeff]/gu,'');
export function townshipSearchKey(value){return clean(value).replace(/(?:မြို့နယ်|မြို့)$/u,'');}
const matches=(name,q)=>{const key=townshipSearchKey(q);return !!key&&(clean(name).includes(clean(q))||townshipSearchKey(name).includes(key));};
const validTown=t=>t&&typeof t.name==='string'&&!!t.name.trim()&&money(t.fee)&&typeof t.cod==='boolean';
const validCompany=c=>c&&typeof c.id==='string'&&!!c.id&&typeof c.name==='string'&&Array.isArray(c.townDetails);
export function deliverySearchGroups(companies,query='',browseId=''){
 const q=clean(query);
 if(!q&&!browseId)return [];
 if(q&&!townshipSearchKey(q))return [];
 return (Array.isArray(companies)?companies:[]).filter(c=>validCompany(c)&&(!browseId||c.id===browseId)).map(carrier=>({
  carrier,towns:carrier.townDetails.filter(t=>validTown(t)&&(!q||matches(t.name,q)))
 })).filter(g=>g.towns.length>0);
}
export function resolveConfiguredDelivery(companies,carrierId,townName){
 const matching=(Array.isArray(companies)?companies:[]).filter(c=>validCompany(c)&&c.id===carrierId);
 if(matching.length!==1)return null;
 const carrier=matching[0],towns=carrier.townDetails.filter(t=>validTown(t)&&t.name===townName);
 if(towns.length===1)return {carrier,town:towns[0]};
 if(towns.length!==0)return null;
 const fallback=unknownTownDelivery(companies,townName);return fallback?.carrier.id===carrierId?fallback:null;
}
export function checkoutDeliveryEstimate({cart=[],town=null,carrier=null,discountUnconfirmed=false}={}){
 if(!Array.isArray(cart)||cart.some(x=>!money(x?.product?.price)||!money(x?.qty)||x.qty===0||!money(x.qty*x.product.price)))return null;
 const subtotal=cart.reduce((n,x)=>n+x.qty*x.product.price,0);
 if(!money(subtotal))return null;
 const selected=!!carrier&&validTown(town),deliveryFee=selected&&cart.length?town.fee:null;
 const total=subtotal+(deliveryFee??0);
 if(!money(total))return null;
 return {subtotal,deliveryFee,discount:discountUnconfirmed?null:0,total,taxi:selected&&carrier.id==='yangon_taxi_express'};
}
export function renderBusFreightDisclosure({doc,carrier,town,payment=null}){
 const bus=!!town&&isBusCarrier(carrier);
 const totalLabel=bus?(town.cod===false||payment&&payment!=='cod'?BUS_TOTAL_LABEL:BUS_COD_TOTAL_LABEL):null;
 const set=(id,v)=>{const e=doc.getElementById(id);if(e)e.textContent=v;};
 for(const [id,base] of [['cartDeliveryFeeLabel','ပို့ဆောင်ခ (Delivery Fee):'],['tlmRecapFeeLabel','ပို့ဆောင်ခ']])set(id,bus?BUS_DELI_LABEL:base);
 for(const [id,base] of [['cartTotalPriceLabel','စုစုပေါင်းကုန်ကျငွေ:'],['tlmRecapTotalLabel','စုစုပေါင်း']])set(id,totalLabel??base);
 for(const id of ['cartBusFreightNotice','tlmRecapBusFreightNotice']){const e=doc.getElementById(id);if(e){e.hidden=!bus;e.textContent=bus?BUS_FREIGHT_NOTICE:'';}}
}
export function renderCheckoutEstimate({doc,cart,town,carrier,discountUnconfirmed=false,step=1,payment=null}){
 renderBusFreightDisclosure({doc,carrier,town,payment});
 const e=checkoutDeliveryEstimate({cart,town,carrier,discountUnconfirmed});
 const txt=(id,v)=>{const el=doc.getElementById(id);if(el)el.textContent=String(v);};
 // Recap and payment numbers must not survive quote invalidation.
 for(const id of ['tlmRecapFee','tlmRecapSub','tlmRecapGrand'])txt(id,'—');
 txt('tlmRecapCompany',carrier&&town?carrier.name:'—');txt('tlmRecapTown',town?.name??'—');txt('tlmRecapEta','—');
 if(!e){for(const id of ['cartSubTotal','cartDiscountText','cartDeliveryFeeText','cartTotalPrice','stickyCartTotalPrice'])txt(id,'—');txt('stickyDeliBadge','(ကျသင့်ငွေ အတည်မပြုရသေးပါ)');return;}
 txt('cartSubTotal',fmt(e.subtotal));
 txt('cartDiscountText',e.discount===null?'အတည်ပြုရန်':'- '+fmt(e.discount));
 txt('cartDeliveryFeeText',e.deliveryFee===null?'မြို့နယ် ရွေးပါ':e.taxi?'Taxi ခ ပို့ချိန်ရှင်းရန်':fmt(e.deliveryFee));
 txt('cartTotalPrice',fmt(e.total)+(e.deliveryFee===null&&e.subtotal>0?' + ပို့ခ':' (ခန့်မှန်း)'));
 if(step===0){txt('stickyCartTotalPrice',fmt(e.subtotal));txt('stickyDeliBadge','(ပို့ခ မပါသေးပါ)');return;}
 txt('stickyCartTotalPrice',fmt(e.total));
 const label=!town?'မြို့နယ် ရွေးပါ · ပို့ခ မပါသေးပါ':e.taxi?'Taxi ခ ပို့ချိန်ရှင်းရန် · ခန့်မှန်း':town.name+' · ခန့်မှန်း';
 txt('stickyDeliBadge','('+label+(discountUnconfirmed?' · လျှော့ငွေ အတည်ပြုရန်':'')+(step===2?' · ငွေမလွှဲသေးပါနှင့်':'')+')');
}
export function renderConfirmedDeliveryQuote({doc,quote,carrier,town,step=1,payment=null}){
 renderBusFreightDisclosure({doc,carrier,town,payment});
 if(!quote||!carrier||!town||!['subtotal','discount','deliveryFee','total'].every(k=>money(quote[k])))return false;
 const txt=(id,v)=>{const el=doc.getElementById(id);if(el)el.textContent=String(v);};
 for(const [id,v] of Object.entries({cartSubTotal:quote.subtotal,cartDeliveryFeeText:quote.deliveryFee,cartTotalPrice:quote.total,tlmRecapFee:quote.deliveryFee,tlmRecapSub:quote.subtotal,tlmRecapGrand:quote.total}))txt(id,fmt(v));
 txt('cartDiscountText','- '+fmt(quote.discount));txt('tlmRecapCompany',carrier.name);txt('tlmRecapTown',town.name);txt('tlmRecapEta',carrier.days||'—');
 txt('stickyCartTotalPrice',fmt(step===0?quote.subtotal:quote.total));
 txt('stickyDeliBadge',step===0?'(ပို့ခ မပါသေးပါ)':'('+town.name+' · အတည်ပြုကျသင့်ငွေ'+(carrier.id==='yangon_taxi_express'?' · Taxi ခ ပို့ချိန်ရှင်းရန်':'')+')');
 return true;
}

export function mountCheckoutDelivery({doc,getCompanies,getSelection,onSelect,onClear}){
 const by=id=>doc.getElementById(id),tabs=by('tlmDeliCompanyTabs'),search=by('tlmTownshipSearch'),clear=by('tlmTownshipSearchClear'),root=by('tlmTownshipResults'),summary=by('tlmDeliLiveSummary');
 if(!tabs||!search||!clear||!root||!summary)return null;
 let browseId='';
 const add=(parent,tag,text,cls)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;parent.append(el);return el;};
 const button=(parent,label,cls,onClick)=>{const b=add(parent,'button',label,cls);b.type='button';b.onclick=onClick;return b;};
 search.placeholder='မြို့နယ် ရိုက်ရှာရန်… Deli အားလုံး';search.setAttribute('aria-label','Deli အားလုံးတွင် မြို့နယ် ရှာရန်');
 root.setAttribute('aria-label','ပို့ဆောင်ရေး မြို့နယ် ရလဒ်များ');summary.setAttribute('aria-live','polite');
 function render(){
  const companies=(getCompanies()??[]).filter(validCompany);
  if(browseId&&!companies.some(c=>c.id===browseId))browseId='';
  const selected=getSelection();
  tabs.replaceChildren();
  for(const c of [{id:'',name:'Deli အားလုံး'},...companies]){
   const b=button(tabs,c.name,'tlm-deli-tab'+(browseId===c.id?' is-active':''),()=>{browseId=c.id;render();});
   b.setAttribute('role','tab');b.setAttribute('aria-selected',String(browseId===c.id));
  }
  root.replaceChildren();root.hidden=false;const groups=deliverySearchGroups(companies,search.value,browseId);
  if(!groups.length){
   const fallback=unknownTownDelivery(companies,search.value);
   if(fallback&&(!browseId||browseId===fallback.carrier.id)){
    add(root,'p',UNLISTED_TOWN_NOTICE,'tlm-town-empty');
    const chosen=selected?.town?.fallback&&selected?.town?.name===fallback.town.name&&selected?.carrier?.id===fallback.carrier.id;
    const b=button(root,undefined,'tlm-town-option'+(chosen?' is-selected':''),()=>{
     const exact=unknownTownDelivery(getCompanies(),search.value);if(!exact)return;
     search.value=exact.town.name;onSelect(exact);render();
    });
    b.setAttribute('role','option');b.setAttribute('aria-selected',String(!!chosen));
    add(b,'span',fallback.town.name+' · '+fallback.carrier.name+' · ကြိုတင်ငွေလွှဲသာ','tn');add(b,'span',fmt(fallback.town.fee),'tf');
   }else add(root,'p',search.value.trim()?'မတွေ့ပါ — အခြားစာလုံးဖြင့် ရှာပါ သို့မဟုတ် Deli အားလုံး ရွေးပါ။':'မြို့နယ် ရိုက်ရှာပါ သို့မဟုတ် Deli ကုမ္ပဏီကို ရွေးပါ။','tlm-town-empty');
  }
  for(const {carrier,towns} of groups){
   const group=add(root,'div');group.setAttribute('role','group');group.setAttribute('aria-label',carrier.name);
   add(group,'strong',carrier.name,'tlm-town-empty');
   for(const town of towns){
    const selectedNow=selected?.carrier?.id===carrier.id&&selected?.town?.name===town.name;
    const b=button(group,undefined,'tlm-town-option'+(selectedNow?' is-selected':''),()=>{
     // Copy the original policy value, not the normalized query.
     const exact=resolveConfiguredDelivery(getCompanies(),carrier.id,town.name);
     if(!exact)return;
     search.value=exact.town.name;onSelect(exact);root.scrollTop=0;render();
    });
    b.setAttribute('role','option');b.setAttribute('aria-selected',String(selectedNow));
    add(b,'span',town.name+' · '+(town.cod?'COD':'Prepaid'),'tn');add(b,'span',fmt(town.fee),'tf');
   }
  }
  clear.hidden=!search.value&&!selected;
  summary.hidden=!selected;
  summary.replaceChildren();
  if(selected){add(summary,'strong',selected.carrier.name+' · '+selected.town.name);add(summary,'p','ပို့ဆောင်ခ: '+(selected.carrier.id==='yangon_taxi_express'?'Taxi ခ ပို့ချိန်ရှင်းရန်':fmt(selected.town.fee))+' · '+(selected.town.cod?'COD ရနိုင်သည်':'ကြိုတင်ငွေလွှဲသာ'));if(selected.carrier.days)add(summary,'p',selected.carrier.days);if(selected.town.fallback)add(summary,'p',UNLISTED_TOWN_NOTICE);if(isBusCarrier(selected.carrier))add(summary,'p',BUS_FREIGHT_NOTICE);}
 }
 // Typing always searches across all couriers (including after a tab browse).
 // A company tab can subsequently refine the same search without losing it.
 function searchChanged(){browseId='';onClear();render();}
 search.oninput=searchChanged;search.onsearch=()=>{const selected=getSelection();if(!selected||search.value!==selected.town.name)searchChanged();};
 clear.onclick=()=>{search.value='';browseId='';onClear();render();search.focus();};
 return {render,reset(){search.value='';browseId='';onClear();render();}};
}
