// Render only server-published directory fields with textContent, never HTML.
export function mountDeliveryDirectory(root,data,{add,fmt}){
 if(!Array.isArray(data.companies)||!Array.isArray(data.stations))throw Error('delivery_unconfirmed');
 const input=add(root,'input');input.placeholder='မြို့နယ် / Deli / ဂိတ် / လိပ်စာ ရှာပါ';input.setAttribute('aria-label','Delivery directory search');input.type='search';input.autocomplete='off';input.name='tlm_delivery_search';
 const count=add(root,'p','','shop-delivery-count');count.setAttribute('role','status');const result=add(root,'div',undefined,'shop-delivery-directory');
 const matches=(q,values)=>values.some(x=>typeof x==='string'&&x.toLowerCase().includes(q));
 const address=(record)=>typeof record.publicAddress==='string'&&record.publicAddress.trim()?record.publicAddress:'';
 const stationSection=(list,label,q)=>{
  const rows=list.filter(t=>matches(q,[t.name,address(t),...(Array.isArray(t.destinations)?t.destinations:[])]));
  if(!rows.length)return 0;
  const section=add(result,'details');section.open=!!q;add(section,'summary',label+' · '+rows.length);
  for(const t of rows){const row=add(section,'div',undefined,'shop-delivery-location');const header=add(row,'div',undefined,'shop-delivery-row');add(header,'span',t.name);add(header,'strong',Number.isSafeInteger(t.fee)&&t.fee>=0?'ဂိတ်/ရုံးခ ပို့ခ '+fmt(t.fee):'ပို့ခ အတည်မပြုရသေးပါ။');
   add(row,'p',address(t)?'လိပ်စာ: '+address(t):'အများသိ လိပ်စာ မထည့်ရသေးပါ။','shop-delivery-address');
   if(t.duration)add(row,'small',t.duration);if(Array.isArray(t.destinations)&&t.destinations.length)add(row,'small','ပို့ဆောင်နိုင်သော မြို့များ: '+t.destinations.join(' ၊ '));
  }return rows.length;
 };
 const render=()=>{const q=input.value.trim().toLowerCase();result.replaceChildren();let townCount=0;
  for(const c of data.companies){const towns=(Array.isArray(c.townDetails)?c.townDetails:[]).filter(t=>matches(q,[c.name,t.name]));if(!towns.length)continue;townCount+=towns.length;const section=add(result,'details');section.open=!!q;add(section,'summary',c.name+' · '+towns.length+' မြို့နယ်');if(c.days)add(section,'p',c.days);if(c.customerNotice)add(section,'p',c.customerNotice);for(const t of towns){const row=add(section,'div',undefined,'shop-delivery-row');add(row,'span',t.name);add(row,'strong',fmt(t.fee)+(t.cod?' · COD':' · ကြိုတင်ငွေချေ'));}}
  const branches=Array.isArray(data.branches)?data.branches.filter(t=>address(t)):[],bc=stationSection(branches,'Deli ရုံးခွဲများ',q),sc=stationSection(data.stations,'ကားဂိတ်များ',q);
  if(!q&&!branches.length){const section=add(result,'details');add(section,'summary','Deli ရုံးခွဲ လိပ်စာများ');add(section,'p','အများသိ လိပ်စာများ အတည်ပြုထည့်သွင်းနေပါသည်။');}
  count.textContent=townCount+' မြို့နယ် · '+bc+' Deli ရုံးခွဲ · '+sc+' ကားဂိတ်';if(!result.children.length)add(result,'p','မတွေ့ရှိပါ။');
 };input.oninput=render;render();return {input,result,count,render};
}
