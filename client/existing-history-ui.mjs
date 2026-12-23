// Read-only owner history mounted into the original Orders and Members panels.
// No legacy Firebase, no mutation handlers, no persisted customer data.
const ORIGIN='https://www.tolimolimyanmar.com',MAX_PAGES=200;
export function installHistoryUi({target,doc,getIdToken,transport=fetch,onNotice=()=>{},confirmIdentity=()=>false}){
 if(target?.location?.origin!==ORIGIN||typeof getIdToken!=='function')return null;
 const orders=doc.getElementById('adminOrdersContainer'),members=doc.getElementById('adminMembersListContainer'),search=doc.getElementById('adminOrderSearchInput');
 if(!orders||!members||!search)return null;
 const customers=doc.getElementById('adminCustomerContainer'),customerSearch=doc.getElementById('adminCustomerSearchInput'),exportButton=doc.querySelector('#customersTab button');
 const analytics=doc.getElementById('analyticsTab'),analyticsRoot=doc.getElementById('analyticsOrdersBreakdown');
 let generation=0,history=[],memberRows=[],contactOrders=[],reportRows=[],currentToken=null,reportMode='all';
 function elem(parent,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=String(text);parent.append(el);return el;}
 function clear(){generation++;history=[];memberRows=[];contactOrders=[];reportRows=[];currentToken=null;clearReport();orders.replaceChildren();members.replaceChildren();customers?.replaceChildren();if(customerSearch)customerSearch.value='';if(exportButton)exportButton.disabled=true;for(const b of orderExportButtons)b.disabled=true;search.value='';}
 async function send(command,token){
  const r=await transport('/api/business/admin',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(command),cache:'no-store',credentials:'same-origin',redirect:'error'});
  const body=await r.json();if(!r.ok||!body.ok)throw Error('owner_history_unconfirmed');return body;
 }
 async function pages(type,token){
  const all=[],seen=new Set();let cursor='';
  for(let i=0;i<MAX_PAGES;i++){
   const r=await send({type,after:cursor},token);if(!Array.isArray(r.rows)||r.rows.length>50||!(r.next===null||typeof r.next==='string'))throw Error('history_page_invalid');
   for(const row of r.rows){const k=type==='history_members'?row.memberCode:row.orderId;if(!k||seen.has(k))throw Error('history_page_duplicate');seen.add(k);all.push(row);}
   if(r.next===null)return all;if(r.next===cursor||!r.rows.length)throw Error('history_cursor_invalid');cursor=r.next;
  }throw Error('history_page_limit');
 }
 function showOrders(){
  orders.replaceChildren();const heading=elem(orders,'h4','အရောင်းမှတ်တမ်းဟောင်းများ ('+history.length+')');
  const term=search.value.trim().toLocaleLowerCase(),matches=history.filter(x=>[x.orderId,x.customer,x.phone].some(v=>String(v??'').toLocaleLowerCase().includes(term)));
  const table=elem(orders,'table'),head=elem(table,'thead'),row=elem(head,'tr');for(const x of ['Order ID','ဝယ်သူ','ရက်စွဲ','ငွေ','အခြေအနေ',''])elem(row,'th',x);const body=elem(table,'tbody');
  for(const item of matches){
   const tr=elem(body,'tr');for(const val of [item.orderId,item.customer,item.date,Number.isSafeInteger(item.total)?item.total.toLocaleString()+' Ks':'—',item.reviewedStatus??item.historicalStatus])elem(tr,'td',val??'');
   const b=elem(elem(tr,'td'),'button','အသေးစိတ်');b.type='button';b.addEventListener('click',()=>detail(item.orderId));
  }
  if(!matches.length)elem(orders,'p','ကိုက်ညီသည့် မှတ်တမ်း မရှိပါ။');
 }
 function showMembers(){
  members.replaceChildren();elem(members,'h4','ဝယ်သူစာရင်း ('+memberRows.length+')');const table=elem(members,'table'),header=elem(elem(table,'thead'),'tr');
  for(const x of ['Member','အမည်','ဖုန်း','Wallet','Points','အရောင်းအကြိမ်','စုစုပေါင်း','Account'])elem(header,'th',x);const body=elem(table,'tbody');
  for(const item of memberRows){const row=elem(body,'tr');for(const x of [item.memberCode,item.name,item.phone,item.walletCredit,item.points,item.orderCount,item.totalSpent])elem(row,'td',x??'—');const b=elem(elem(row,'td'),'button','အကောင့်ချိတ်ရန်');b.type='button';b.onclick=()=>reviewMember(item.memberCode);}
 }
 // Exact name + phone grouping only; do not merge two different contacts by phone alone.
 function directory(){
  const rows=new Map(),clean=v=>typeof v==='string'?v.trim():'';
  const get=(name,phone,unique)=>{name=clean(name);phone=clean(phone);const k=JSON.stringify(name&&phone?[name,phone]:['unmatched',unique]);if(!rows.has(k))rows.set(k,{name,phone,old:0,new:0,members:[]});return rows.get(k);};
  for(const x of contactOrders){const r=get(x.name,x.phone,x.orderId);if(x.historical)r.old++;else r.new++;}
  for(const x of memberRows)get(x.name,x.phone,x.memberCode).members.push(x.memberCode);
  const term=(customerSearch?.value??'').trim().toLocaleLowerCase();
  return [...rows.values()].filter(x=>[x.name,x.phone,...x.members].some(v=>v.toLocaleLowerCase().includes(term)));
 }
 function showCustomers(){
  if(!customers)return;customers.replaceChildren();const rows=directory();
  elem(customers,'p','မှတ်တမ်းအရ ဝယ်သူ '+rows.length+' ဦး · အမည်နှင့် ဖုန်းတူမှသာ တစ်စုတည်းပြသည်။');
  const body=elem(elem(customers,'table'),'tbody'),h=elem(body,'tr');for(const x of ['အမည်','ဖုန်း','အော်ဒါဟောင်း','အော်ဒါအသစ်','Member'])elem(h,'th',x);
  for(const x of rows){const r=elem(body,'tr');for(const v of [x.name,x.phone,x.old,x.new,x.members.join(', ')])elem(r,'td',v||v===0?v:'—');}
 }
 function csvCell(v){let x=String(v??'');if(/^[=+@\-\t\r\n]/.test(x.trimStart())||/^[\t\r\n]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';}
 async function exportCustomers(){
  const t=currentToken,g=generation;if(!t||await getIdToken()!==t||g!==generation||t!==currentToken)return;
  const lines=[['Name','Phone','Historical orders','New orders','Member codes'],...directory().map(x=>[x.name,x.phone,x.old,x.new,x.members.join(', ')])];
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  try{const a=doc.createElement('a');a.href=url;a.download='Tolimoli-Customer-Directory.csv';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }
 const orderExportButtons=[...doc.querySelectorAll('#ordersTab button')].filter(b=>/Export Orders|CSV Export/.test(b.textContent));
 async function exportOrders(){const t=currentToken,g=generation;if(!t||await getIdToken()!==t||g!==generation||t!==currentToken)return;const term=search.value.trim().toLowerCase();const matches=reportRows.filter(x=>[x.orderId,x.name,x.phone].some(v=>String(v??'').toLowerCase().includes(term)));const rows=[['Order ID','Source','Customer','Phone','Date','Status','Payment','Recorded total','New confirmed cash','New recorded refund'],...matches.map(x=>[x.orderId,x.historical?'Historical':'New',x.name,x.phone,x.date,x.category,x.payment,x.total,x.received,x.refunded])];const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));try{const a=doc.createElement('a');a.href=url;a.download='Tolimoli-Orders.csv';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}
 for(const b of orderExportButtons){b.disabled=true;b.removeAttribute('onclick');b.onclick=exportOrders;if(b.textContent.includes('Export Orders'))b.textContent='Export Orders (CSV)';}
 if(customerSearch){customerSearch.removeAttribute('oninput');customerSearch.addEventListener('input',showCustomers);}
 if(exportButton){exportButton.removeAttribute('onclick');exportButton.disabled=true;exportButton.onclick=()=>exportCustomers();}
 const reportIds=['statGrossSales','statOrderCountSub','statNetSales','statDiscRefSub','statNetProfit','statProfitMarginPct','statAovVal','statDeliCostSub','statRefunds','statDiscounts'];
 const aBy=id=>doc.getElementById(id),set=(id,v)=>{const el=aBy(id);if(el)el.textContent=v;};
 const reportExport=analytics?.querySelector('button[data-tlm-action="owner-report-export"]')??[...analytics?.querySelectorAll('button')??[]].find(b=>b.textContent.includes('Financial Report'));
 const labels={historical_settled:'အရောင်းဟောင်း အပြီး',new_settled:'အရောင်းအသစ် အပြီး',paid_awaiting_fulfillment:'ငွေလက်ခံပြီး / ပို့ရန်',pending:'Pending',returned:'Returned / Cancelled',review:'ငွေစာရင်း ပြန်စစ်ရန်'};
 const money=v=>Number.isSafeInteger(v)&&v>=0;
 const ks=v=>Number.isSafeInteger(v)?v.toLocaleString('en-US')+' Ks':'—';
 const mmDay=ms=>new Date(ms+23400000).toISOString().slice(0,10);
 function orderDay(r){
  if(Number.isSafeInteger(r.timestamp))return mmDay(r.timestamp);
  const str=String(r.date??'').trim(),iso=/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(str),dmy=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:$|[ ,T])/.exec(str);
  if(!iso&&!dmy)return null;const [y,m,d]=iso?[+iso[1],+iso[2],+iso[3]]:[+dmy[3],+dmy[2],+dmy[1]];
  const dt=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2099&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dt.toISOString().slice(0,10):null;
 }
 function reportFilter(){
  const today=mmDay(Date.now()),dayBack=n=>mmDay(Date.now()-n*86400000);
  let from='',to='';if(reportMode==='today')from=to=today;else if(reportMode==='yesterday')from=to=dayBack(1);else if(reportMode==='7days'){from=dayBack(6);to=today;}else if(reportMode==='month'){from=today.slice(0,7)+'-01';to=today;}else if(reportMode==='custom'){from=aBy('anDateFrom')?.value??'';to=aBy('anDateTo')?.value??'';}
  const q=(aBy('adminAnalyticsSearchInput')?.value??'').trim().toLocaleLowerCase();
  return reportRows.filter(r=>{const day=orderDay(r);return (!(from||to)||day&&(!from||day>=from)&&(!to||day<=to))&&[r.orderId,r.name,r.phone,...r.itemNames].some(v=>String(v??'').toLocaleLowerCase().includes(q));});
 }
 const safeSum=(rows,get)=>{let sum=0;for(const r of rows){const v=get(r);if(!Number.isSafeInteger(v)||!Number.isSafeInteger(sum+v))return null;sum+=v;}return sum;};
 function clearReport(){if(!analytics)return;for(const id of reportIds)set(id,'—');analyticsRoot?.replaceChildren();for(const id of ['analyticsTopProductsList','analyticsTopLocationsList','verifiedSalesTrend','verifiedPaymentSplit'])aBy(id)?.replaceChildren();if(reportExport)reportExport.disabled=true;for(const id of ['adminAnalyticsSearchInput','anDateFrom','anDateTo'])if(aBy(id))aBy(id).value='';reportMode='all';}
 function relabel(id,txt){const e=aBy(id)?.parentElement?.querySelector('span');if(e)e.textContent=txt;}
 function ranked(root,rows,label,unit){if(!root)return;root.replaceChildren();elem(root,'small',label);if(!rows.length){elem(root,'p','မှတ်တမ်း မရှိသေးပါ။');return;}const max=Math.max(1,...rows.map(x=>x.amount));for(const [i,x] of rows.entries()){const box=elem(root,'div');box.style.margin='8px 0';const l=elem(box,'div');l.style.cssText='display:flex;justify-content:space-between;gap:8px;font-size:.77rem';elem(l,'span',(i+1)+'. '+x.name);const v=elem(l,'b',unit==='qty'?x.amount.toLocaleString()+' ခု ('+ks(x.revenue)+')':ks(x.amount)+(x.count?' · '+x.count+' ကြိမ်':''));v.style.color='#fbbf24';const bar=elem(box,'div');bar.className='visual-stat-bar';const fill=elem(bar,'div');fill.className='visual-stat-fill';fill.style.width=Math.round(100*x.amount/max)+'%';}}
 function reportCharts(settled){const prod=new Map(),town=new Map(),pay=new Map(),trend=new Map();for(const row of settled){for(const item of row.itemStats??[]){if(!money(item.qty)||!money(item.price)||!Number.isSafeInteger(item.qty*item.price))continue;const key=item.id||item.sku||item.name;if(!key)continue;const prev=prod.get(key)??{name:item.name,amount:0,revenue:0};if(Number.isSafeInteger(prev.amount+item.qty)&&Number.isSafeInteger(prev.revenue+item.qty*item.price)){prev.amount+=item.qty;prev.revenue+=item.qty*item.price;prod.set(key,prev);}}
 const bump=(map,key)=>{if(!key)return;const prev=map.get(key)??{name:key,amount:0,count:0};if(Number.isSafeInteger(prev.amount+row.total)){prev.amount+=row.total;prev.count++;map.set(key,prev);}};bump(town,row.township);bump(pay,row.payment);bump(trend,orderDay(row));}
 const top=m=>[...m.values()].sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name)).slice(0,5);
 ranked(aBy('analyticsTopProductsList'),top(prod),'အပြီးသတ်အော်ဒါမှ မှတ်တမ်းအရေအတွက်နှင့် တန်ဖိုး','qty');ranked(aBy('analyticsTopLocationsList'),top(town),'အပြီးသတ်အော်ဒါမှ မှတ်တမ်းတန်ဖိုး');
 ranked(aBy('verifiedPaymentSplit'),[...pay.values()].sort((a,b)=>b.amount-a.amount),'ငွေချေမှုအလိုက် အပြီးသတ် မှတ်တမ်းတန်ဖိုး');
 ranked(aBy('verifiedSalesTrend'),[...trend.values()].sort((a,b)=>a.name.localeCompare(b.name)).slice(-31),'နောက်ဆုံး ၃၁ ရက်စွဲ · အပြီးသတ် မှတ်တမ်းတန်ဖိုး');}
 function showReport(){
  if(!analyticsRoot||!currentToken)return;const r=reportFilter(),valid=r.filter(x=>money(x.total)),settled=valid.filter(x=>['historical_settled','new_settled'].includes(x.category)),received=safeSum(r,x=>x.received),refunds=safeSum(r,x=>x.refunded);
  relabel('statGrossSales','မှတ်တမ်းတင်ထားသော အော်ဒါတန်ဖိုး (ရောင်းရငွေမဟုတ်)');relabel('statNetSales','စနစ်သစ် အတည်ပြုငွေဝင် − refund');relabel('statNetProfit','Net Profit (အတည်ပြုရန်ကျန်)');relabel('statAovVal','အပြီးသတ်အော်ဒါ ပျမ်းမျှတန်ဖိုး');
  set('statGrossSales',ks(safeSum(valid,x=>x.total)));set('statOrderCountSub',r.length+' အော်ဒါ / '+(r.length-valid.length)+' ငွေပမာဏပြန်စစ်ရန်');
  set('statNetSales',Number.isSafeInteger(received)&&Number.isSafeInteger(refunds)?ks(received-refunds):'—');set('statDiscRefSub','စနစ်သစ် refund အတည်ပြု: '+ks(refunds));set('statNetProfit','—');set('statProfitMarginPct','အရင်း/စရိတ် အတည်ပြုရန်လို');set('statAovVal',settled.length&&Number.isSafeInteger(safeSum(settled,x=>x.total))?ks(Math.round(safeSum(settled,x=>x.total)/settled.length)):'—');set('statDeliCostSub','ပို့ခ/ကုန်ကျစရိတ်ကို မခန့်မှန်းပါ');set('statRefunds',ks(refunds));set('statDiscounts','—');
  reportCharts(settled);analyticsRoot.replaceChildren();elem(analyticsRoot,'p','အော်ဒါ ID တစ်ခုစီ တစ်ကြိမ်သာ · အရောင်းဟောင်း အပြီးစာရင်းသည် မူလမှတ်တမ်းတန်ဖိုးသာ၊ ငွေဝင်အတည်ပြုချက် မဟုတ်ပါ။ Pending ကို အရောင်းအပြီး မတွက်ပါ။');
  const estimable=settled.filter(x=>money(x.recordedDeliveryFee)&&money(x.recordedItemCost));const estimate=safeSum(estimable,x=>x.total-x.recordedDeliveryFee-x.recordedItemCost);elem(analyticsRoot,'p','မှတ်တမ်းအရ အရင်းနှင့်ပို့ခနုတ် ခန့်မှန်းအမြတ်: '+(estimable.length?ks(estimate):'—')+' · '+estimable.length+'/'+settled.length+' အပြီးသတ်မှတ်တမ်းသာ။ အခြားစရိတ်၊ အမှန်တကယ်ငွေဝင် အတည်ပြုရမည်။');
  if(reportMode!=='all')elem(analyticsRoot,'p','ရက်စွဲ မသေချာသည့် အော်ဒါ '+reportRows.filter(x=>!orderDay(x)).length+' ခုကို ရက်စွဲရွေးချယ်မှုတွင် မထည့်ပါ။');
  const t=elem(analyticsRoot,'table'),b=elem(t,'tbody'),h=elem(b,'tr');for(const x of ['အမျိုးအစား','အော်ဒါ','မှတ်တမ်းတန်ဖိုး'])elem(h,'th',x);
  for(const [key,label] of Object.entries(labels)){const group=r.filter(x=>x.category===key);const tr=elem(b,'tr');for(const v of [label,group.length,ks(safeSum(group.filter(x=>money(x.total)),x=>x.total))])elem(tr,'td',v);}
  const d=elem(analyticsRoot,'table'),body=elem(d,'tbody'),head=elem(body,'tr');for(const x of ['Order ID','ရက်စွဲ','အခြေအနေ','တန်ဖိုး','ငွေဝင်အသစ်','Refund အသစ်'])elem(head,'th',x);
  for(const x of r){const tr=elem(body,'tr');for(const v of [x.orderId,orderDay(x)??'ရက်စွဲမသေချာ',labels[x.category]??'ပြန်စစ်ရန်',ks(x.total),x.historical?'—':ks(x.received),x.historical?'—':ks(x.refunded)])elem(tr,'td',v);}
 }
 function configureReport(){
  if(!analytics)return;
  for(const mode of ['all','today','yesterday','7days','month']){const b=aBy('anFilter_'+mode);if(!b)continue;b.disabled=false;b.removeAttribute('aria-disabled');b.removeAttribute('onclick');b.onclick=()=>{if(!currentToken)return;reportMode=mode;for(const x of ['anDateFrom','anDateTo'])if(aBy(x))aBy(x).value='';for(const m of ['all','today','yesterday','7days','month'])aBy('anFilter_'+m)?.classList.toggle('active',m===mode);showReport();};}
  for(const id of ['anDateFrom','anDateTo']){const f=aBy(id);if(!f)continue;f.disabled=false;f.removeAttribute('onchange');f.onchange=()=>{if(!currentToken)return;reportMode='custom';for(const m of ['all','today','yesterday','7days','month'])aBy('anFilter_'+m)?.classList.remove('active');showReport();};}
  const search=aBy('adminAnalyticsSearchInput');if(search){search.disabled=false;search.removeAttribute('oninput');search.oninput=showReport;}
  // Restore the original analytic panels using recorded, settled order amounts, not invented cash or net profit.
  for(const [id,newId] of [['salesTrendChartCanvas','verifiedSalesTrend'],['paymentSplitChartCanvas','verifiedPaymentSplit']]){const el=aBy(id);if(el){el.hidden=true;el.style.display='none';const div=elem(el.parentElement,'div');div.id=newId;div.style.cssText='max-height:340px;overflow:auto';}}
  for(const id of ['analyticsTopProductsList','analyticsTopLocationsList']){const el=aBy(id);if(el?.parentElement?.parentElement)el.parentElement.parentElement.hidden=false;}
  if(reportExport){reportExport.removeAttribute('onclick');reportExport.disabled=true;reportExport.onclick=async()=>{const t=currentToken,g=generation;if(!t||await getIdToken()!==t||g!==generation||t!==currentToken)return;const rows=[['Order ID','Source','Date','Category','Recorded order amount','New confirmed cash','New recorded refund'],...reportFilter().map(x=>[x.orderId,x.historical?'Historical':'New',orderDay(x)??'',x.category,x.total??'',x.historical?'':x.received,x.historical?'':x.refunded])];const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));try{const a=doc.createElement('a');a.href=url;a.download='Tolimoli-Order-Report.csv';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}};}
 }
 configureReport();
 async function memberRequest(c,token){
  if(!token||await getIdToken()!==token)throw Error('owner_changed');
  const r=await transport('/api/business/member',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(c),cache:'no-store',credentials:'same-origin',redirect:'error'});const b=await r.json();if(await getIdToken()!==token||!r.ok||!b.ok)throw Error('member_invite_unconfirmed');return b;
 }
 let memberSeq=0;
 async function reviewMember(code){
  const seq=++memberSeq,g=generation,token=currentToken;
  const current=async()=>seq===memberSeq&&g===generation&&token===currentToken&&await getIdToken()===token;
  const old=members.querySelector('[data-member-review]');old?.remove();
  try{const r=await memberRequest({type:'review',memberCode:code},token);if(!await current()||r.memberCode!==code)return;
   const panel=elem(members,'section');panel.dataset.memberReview='true';elem(panel,'h4','ဝယ်သူ အကောင့်ချိတ်ဆက်မှု');elem(panel,'p',r.memberCode+' · '+r.name+' · '+r.phone);
   const close=elem(panel,'button','ပိတ်မည်');close.type='button';close.onclick=()=>{++memberSeq;panel.remove();};
   if(r.bound){elem(panel,'p','အကောင့်ချိတ်ပြီးပါပြီ။');return;}
   if(r.invite){
    elem(panel,'p','အသုံးမပြုရသေးသော ချိတ်ဆက်ကုဒ် ရှိနေပါသည်။');
    const revoke=elem(panel,'button','ကုဒ်ပယ်ဖျက်မည်');revoke.type='button';revoke.onclick=async()=>{try{if(!await confirmIdentity('အသုံးမပြုရသေးသော ကုဒ်ကို ပယ်ဖျက်မည်လား?')||!await current())return;revoke.disabled=true;await memberRequest({type:'revoke',inviteId:r.invite.id},token);if(await current())await reviewMember(code);}catch{if(await current())onNotice('ကုဒ်ပယ်ဖျက်ချက် မအတည်ပြုရသေးပါ။');}};return;
   }
   const issue=elem(panel,'button','ဝယ်သူစစ်ပြီး ချိတ်ဆက်ကုဒ် ထုတ်မည်');issue.type='button';issue.onclick=async()=>{if(issue.disabled)return;try{if(!await confirmIdentity('ဝယ်သူ၏ အထောက်အထားကို သီးခြားအတည်ပြုပြီးပါသလား?')||!await current())return;issue.disabled=true;const result=await memberRequest({type:'issue',memberCode:code,expectedVersion:r.version,identityReviewed:true},token);if(!await current())return;if(!/^[a-f0-9]{64}$/.test(result.code))throw Error('invite_unconfirmed');
    elem(panel,'p','24 နာရီအတွင်း တစ်ကြိမ်သာသုံးနိုင်သော ကုဒ်။ သက်ဆိုင်ရာဝယ်သူကိုသာ ပေးပါ။');const field=elem(panel,'input');field.type='text';field.readOnly=true;field.value=result.code;field.setAttribute('aria-label','One-time member code');const hide=elem(panel,'button','ကုဒ်ဖျောက်မည်');hide.type='button';hide.onclick=()=>{field.value='';field.remove();hide.remove();};
   }catch{if(await current()){onNotice('ကုဒ်ထုတ်ချက် မအတည်ပြုရသေးပါ။ အကောင့်ပြန်စစ်ပါ။');await reviewMember(code);}}};
  }catch{if(await current())onNotice('ဝယ်သူ အကောင့်ချိတ်ဆက်မှု မအတည်ပြုရသေးပါ။');}
 }
 async function detail(id){
  const seq=generation,token=currentToken;
  try{if(!token||await getIdToken()!==token)throw Error('owner_changed');const d=await send({type:'history_order_detail',orderId:id},token);if(seq!==generation)return;if(await getIdToken()!==token)throw Error('owner_changed');
   if(d.order?.id!==id)throw Error('order_mismatch');
   orders.querySelector('[data-history-detail]')?.remove();const section=elem(orders,'section');section.dataset.historyDetail='true';elem(section,'h4',id);const close=elem(section,'button','ပိတ်မည်');close.type='button';close.addEventListener('click',()=>section.remove());
   for(const [label,value] of [['ဝယ်သူ',d.order.customer],['ဖုန်း',d.order.phone],['လိပ်စာ',d.order.address],['ငွေချေမှု',d.order.payment],['စုစုပေါင်း',d.order.total],['မူလအခြေအနေ',d.order.status],['ပြန်စစ်အခြေအနေ',d.reviewedStatus]])elem(section,'p',label+': '+String(value??'—'));
   for(const item of d.order.items??[])elem(section,'p',String(item.name??item.id??'')+' × '+String(item.qty??'—'));
  }catch{if(seq===generation){clear();onNotice('ပိုင်ရှင်အကောင့် ပြန်အတည်ပြုရန် လိုပါသည်။');}}
 }
 async function load(){
  clear();const seq=generation;
  try{const token=await getIdToken();if(!token)throw Error('owner_required');
   const [o,m,c,r]=await Promise.all([pages('history_orders',token),pages('history_members',token),customers?pages('customer_orders',token):Promise.resolve([]),analytics?pages('sales_report_rows',token):Promise.resolve([])]);
   if(seq!==generation)return false;if(await getIdToken()!==token)throw Error('owner_changed');
   currentToken=token;history=o;memberRows=m;contactOrders=c;reportRows=r;showOrders();showMembers();showCustomers();showReport();if(reportExport){reportExport.disabled=false;reportExport.removeAttribute('aria-disabled');}if(exportButton){exportButton.disabled=false;exportButton.removeAttribute('aria-disabled');}for(const b of orderExportButtons){b.disabled=false;b.removeAttribute('aria-disabled');}return true;
  }catch{if(seq===generation){clear();onNotice('စာရင်းအဟောင်းများ ဖတ်ခွင့် အတည်မပြုနိုင်သေးပါ။');}return false;}
 }
 search.removeAttribute('oninput');search.addEventListener('input',showOrders);
 // The host must call clear() on owner logout/role revoke; pagehide also
 // removes private data before a browser back-forward cache entry.
 target.addEventListener?.('pagehide',clear);
 return {load,clear,detail};
}
