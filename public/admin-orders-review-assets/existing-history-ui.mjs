// Read-only owner history mounted into the original Orders and Members panels.
// No legacy Firebase, no mutation handlers, no persisted customer data.
import {recordedOrderVoucher,printRecordedOrder,clearPrintedOrderRecord} from './existing-admin-order-ui.mjs';
const ORIGIN='https://www.tolimolimyanmar.com',MAX_PAGES=200;
export function installHistoryUi({target,doc,getIdToken,transport=fetch,onNotice=()=>{},confirmIdentity=()=>false,onNewOrder,onEditContact,onWaybill,onOpenHistorical}){
 if(target?.location?.origin!==ORIGIN||typeof getIdToken!=='function')return null;
 const orders=doc.getElementById('adminOrdersContainer'),members=doc.getElementById('adminMembersListContainer'),search=doc.getElementById('adminOrderSearchInput');
 if(!orders||!members||!search)return null;
 const customers=doc.getElementById('adminCustomerContainer'),customerSearch=doc.getElementById('adminCustomerSearchInput'),exportButton=doc.querySelector('#customersTab button');
 const analytics=doc.getElementById('analyticsTab'),analyticsRoot=doc.getElementById('analyticsOrdersBreakdown');
 let generation=0,detailSerial=0,history=[],memberRows=[],contactOrders=[],reportRows=[],currentToken=null,reportMode='all',orderScope='work',orderStage='all',orderFrom='',orderTo='',orderTown='',orderCarrier='',customerSegment='all';
 function elem(parent,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=String(text);parent.append(el);return el;}
 function clear(){generation++;detailSerial++;clearPrintedOrderRecord(doc);history=[];memberRows=[];contactOrders=[];reportRows=[];currentToken=null;clearReport();if(orderTools){orderTools.replaceChildren();orderTools.hidden=true;}if(customerTools){customerTools.replaceChildren();customerTools.hidden=true;}orders.replaceChildren();members.replaceChildren();customers?.replaceChildren();if(customerSearch)customerSearch.value='';orderScope='work';orderStage='all';orderFrom=orderTo=orderTown=orderCarrier='';customerSegment='all';if(exportButton)exportButton.disabled=true;for(const b of orderExportButtons)b.disabled=true;search.value='';}
 async function send(command,token,{readOnly=false,seq}={}){
  for(let attempt=0;attempt<(readOnly?2:1);attempt++){
   if(readOnly&&(seq!==generation||await getIdToken()!==token))throw Error('owner_changed');
   let r;
   try{r=await transport('/api/business/admin',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(command),cache:'no-store',credentials:'same-origin',redirect:'error',...(readOnly?{signal:AbortSignal.timeout(15000)}:{})});}
   catch(e){if(readOnly&&attempt===0){await new Promise(resolve=>setTimeout(resolve,250));continue;}throw e;}
   if(readOnly&&attempt===0&&[502,503,504].includes(r.status)){await new Promise(resolve=>setTimeout(resolve,250));continue;}
   const body=await r.json();if(!r.ok||!body.ok)throw Error('owner_history_unconfirmed');return body;
  }throw Error('owner_history_unconfirmed');
 }
 async function pages(type,token,seq){
  const all=[],seen=new Set();let cursor='';const limit=type==='sales_report_rows'?100:150;
  for(let i=0;i<MAX_PAGES;i++){
   const r=await send({type,after:cursor,limit},token,{readOnly:true,seq});if(!Array.isArray(r.rows)||r.rows.length>limit||!(r.next===null||typeof r.next==='string'))throw Error('history_page_invalid');
   for(const row of r.rows){const k=type==='history_members'?row.memberCode:row.orderId;if(!k||seen.has(k))throw Error('history_page_duplicate');seen.add(k);all.push(row);}
   if(r.next===null)return all;if(r.next===cursor||!r.rows.length)throw Error('history_cursor_invalid');cursor=r.next;
  }throw Error('history_page_limit');
 }
 const action=(parent,label,fn,cls='btn-secondary')=>{const b=elem(parent,'button',label);b.type='button';b.className=cls;b.onclick=fn;return b;};
 const choice=(parent,label,values,current,change)=>{const l=elem(parent,'label',label+' '),el=elem(l,'select');for(const [value,title] of values){const o=elem(el,'option',title);o.value=value;}el.value=current;el.onchange=()=>change(el.value);return el;};
 const sortRecent=(a,b)=>(orderMillis(b)||0)-(orderMillis(a)||0)||String(b.orderId).localeCompare(String(a.orderId));
 const stages={pending:'လက်ခံရရှိ / ထုပ်ပိုးရန်',packed:'ထုပ်ပိုးပြီး',dispatched:'ပို့ဆောင်ရေးသို့ လွှဲပြီး',delivered:'လက်ခံရရှိပြီး',cod_due:'COD ငွေရရန်',settled:'စာရင်းရှင်းပြီး',returned:'Return / Cancel',review:'ပြန်စစ်ရန်'};
 const orderMillis=r=>Number.isSafeInteger(r.timestamp)?r.timestamp:typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(r.date)&&Number.isFinite(Date.parse(r.date))?Date.parse(r.date):orderDay(r)?Date.parse(orderDay(r)+'T00:00:00+06:30'):0;
 function displayDate(r){const d=orderDay(r);if(!d)return '—';const [y,m,day]=d.split('-');const t=Number.isSafeInteger(r.timestamp)?r.timestamp:typeof r.date==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(r.date)?Date.parse(r.date):null;return day+'/'+m+'/'+y+(Number.isFinite(t)&&t>0?' · '+new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Yangon',hour:'2-digit',minute:'2-digit'}):'');}
 const oldReview=r=>r.historical&&['pending','review'].includes(r.category);
 const stage=r=>r.category==='returned'?'returned':r.category==='review'||oldReview(r)?'review':r.category==='new_settled'||r.category==='historical_settled'?'settled':r.activeStatus==='packed'?'packed':r.activeStatus==='dispatched'?'dispatched':r.activeStatus==='delivered'?'delivered':r.activeStatus==='pending'?'pending':'review';
 const due=r=>!r.historical&&r.payment==='COD'&&['dispatched','delivered'].includes(r.activeStatus)&&r.paymentState==='collect_on_delivery'&&Number.isSafeInteger(r.total)&&r.total>0&&r.received===0&&r.category!=='review'&&r.category!=='returned';
 const scopeRows=scope=>reportRows.filter(r=>scope==='all'||scope==='archive'&&r.historical||scope==='new'&&!r.historical||scope==='review'&&oldReview(r)||scope==='work'&&(oldReview(r)||!r.historical&&!['new_settled','returned'].includes(r.category)));
 const statusMatch=(r,k)=>k==='all'||k==='cod_due'&&due(r)||k!=='cod_due'&&stage(r)===k;
 function ordersFiltered(){const q=search.value.trim().toLocaleLowerCase();return scopeRows(orderScope).filter(r=>statusMatch(r,orderStage)&&[r.orderId,r.name,r.phone,r.township,r.deliveryService].some(v=>String(v??'').toLocaleLowerCase().includes(q))&&(!orderFrom||((orderDay(r)??'')>=orderFrom))&&(!orderTo||((orderDay(r)??'9999-12-31')<=orderTo))&&(!orderTown||r.township===orderTown)&&(!orderCarrier||r.deliveryService===orderCarrier)).sort((a,b)=>Number(a.historical)-Number(b.historical)||sortRecent(a,b));}
 let orderTools=null;
 function buildOrderTools(){if(orderTools)return;orderTools=doc.createElement('section');orderTools.id='verifiedOrdersTools';orderTools.className='tlm-work-tools';orderTools.hidden=true;orders.before(orderTools);}
 function showOrders(){
  orders.replaceChildren();buildOrderTools();orderTools.replaceChildren();orderTools.hidden=!currentToken;if(!currentToken)return;
  const quick=elem(orderTools,'div');quick.className='tlm-work-fields';
  const pending=reportRows.filter(r=>!r.historical&&stage(r)==='pending'),unpaid=reportRows.filter(due),old=reportRows.filter(oldReview),returns=reportRows.filter(r=>stage(r)==='returned');
  for(const [label,rows,amount,description] of [['ထုပ်ပိုးရန် / Pending',pending,false,'စနစ်သစ်'],['COD ငွေရရန်',unpaid,true,'စနစ်သစ် ပို့ပြီး ငွေမရသေး'],['အဟောင်း ပြန်စစ်ရန်',old,true,'မှတ်တမ်းတန်ဖိုးသာ'],['Return / Cancel',returns,false,'သမိုင်းဟောင်း + စနစ်သစ်']]){const box=elem(quick,'div');box.className='tlm-work-stat';elem(box,'small',label);elem(box,'strong',rows.length+' ခု'+(amount?' · '+(rows.every(r=>money(r.total))?ks(rows.reduce((n,r)=>n+r.total,0)):'တန်ဖိုးစစ်ရန်'):''));elem(box,'small',description);}
  const scopeList=[['work','လုပ်ဆောင်ရန်'],['new','အော်ဒါအသစ်'],['review','အဟောင်း ပြန်စစ်ရန်'],['archive','Archive / စာရင်းဟောင်း'],['all','အားလုံး']];
  const summary=elem(orderTools,'div');summary.className='tlm-work-chips';for(const [k,label] of scopeList){const b=action(summary,label+' ('+scopeRows(k).length+')',()=>{orderScope=k;orderStage='all';showOrders();});b.setAttribute('aria-pressed',String(orderScope===k));}
  const statusBar=elem(orderTools,'div');statusBar.className='tlm-work-chips';for(const [key,label] of [['all','အခြေအနေအားလုံး'],...Object.entries(stages)]){const b=action(statusBar,label+' ('+scopeRows(orderScope).filter(r=>statusMatch(r,key)).length+')',()=>{orderStage=key;showOrders();});b.setAttribute('aria-pressed',String(orderStage===key));}
  const fields=elem(orderTools,'div');fields.className='tlm-work-fields';
  const dateField=(label,value,fn)=>{const x=elem(elem(fields,'label',label),'input');x.type='date';x.value=value;x.onchange=()=>fn(x.value);return x;};
  dateField('ရက်မှ',orderFrom,v=>{orderFrom=v;showOrders();});dateField('ရက်အထိ',orderTo,v=>{orderTo=v;showOrders();});
  const unique=(name)=>[...new Set(reportRows.map(r=>r[name]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  choice(fields,'မြို့နယ်',[['','အားလုံး'],...unique('township').map(v=>[v,v])],orderTown,v=>{orderTown=v;showOrders();});
  choice(fields,'Deli',[['','အားလုံး'],...unique('deliveryService').map(v=>[v,v])],orderCarrier,v=>{orderCarrier=v;showOrders();});
  action(fields,'စစ်ထုတ်မှု ရှင်းမည်',()=>{search.value='';orderStage='all';orderFrom=orderTo=orderTown=orderCarrier='';showOrders();});
  const matches=ordersFiltered();elem(orders,'h4','ရွေးချယ်ထားသော အော်ဒါ '+matches.length+' ခု · စာရင်းဟောင်း '+history.length+' ခု သီးခြားရှိပါသည်။');
  const historicalOld=matches.filter(r=>r.historical),newRows=matches.filter(r=>!r.historical);
  elem(orders,'p','ငွေဝင်အမှန်နှင့် စာရင်းဟောင်း မှတ်တမ်းတန်ဖိုး သီးခြားဖြစ်ပါသည်။ အရင် Pending အော်ဒါကို မစစ်မချင်း ငွေရှင်းပြီးဟု မတွက်ပါ။');
  const table=elem(orders,'table'),head=elem(table,'thead'),row=elem(head,'tr');for(const x of ['စဉ်','Order ID / ရက်စွဲ','ဝယ်သူ','မြို့နယ် / Deli','မှတ်တမ်းတန်ဖိုး','အခြေအနေ','လုပ်ဆောင်ရန်'])elem(row,'th',x);const body=elem(table,'tbody');
  for(const [i,r] of matches.entries()){
   const tr=elem(body,'tr');elem(tr,'td',matches.length-i);
   const id=elem(tr,'td');elem(id,'strong',r.orderId);elem(id,'small',displayDate(r)).style.display='block';elem(id,'small',r.historical?'Archive':'စနစ်သစ်').style.display='block';
   elem(tr,'td',r.name||'—');const location=elem(tr,'td',r.township||'—');if(r.deliveryService)elem(location,'small',r.deliveryService).style.display='block';elem(tr,'td',ks(r.total));
   const st=elem(tr,'td');const badge=elem(st,'span',stages[stage(r)]);badge.className='tlm-work-status';badge.dataset.state=stage(r);
   if(r.historical){const old=history.find(x=>x.orderId===r.orderId);if(old)elem(st,'small',old.reviewedStatus??old.historicalStatus).style.display='block';}else if(due(r))elem(st,'small','COD ငွေကျန် · '+ks(r.total)).style.display='block';
   const cell=elem(tr,'td');cell.className='tlm-work-actions';
   if(r.historical)action(cell,'အသေးစိတ် / ပြန်စစ်',()=>detail(r.orderId));else if(onNewOrder){action(cell,'အခြေအနေ / အသေးစိတ်',()=>onNewOrder(r.orderId));if(onEditContact&&['pending','packed'].includes(r.activeStatus))action(cell,'ဝယ်သူအချက်အလက် ပြင်မည်',()=>onEditContact(r.orderId));if(onWaybill&&['pending','packed','dispatched'].includes(r.activeStatus)&&r.category!=='review'&&(r.payment==='COD'&&r.paymentState==='collect_on_delivery'||r.payment!=='COD'&&r.paymentState==='prepaid_verified'))action(cell,'Waybill စစ်မည်',()=>onWaybill(r.orderId));}
  }
  if(!matches.length)elem(orders,'p','ကိုက်ညီသည့် မှတ်တမ်း မရှိပါ။');
 }
 function showMembers(){
  members.replaceChildren();elem(members,'h4','ဝယ်သူစာရင်း ('+memberRows.length+')');const table=elem(members,'table'),header=elem(elem(table,'thead'),'tr');
  for(const x of ['Member','အမည်','ဖုန်း','Wallet','Points','အရောင်းအကြိမ်','စုစုပေါင်း','Account'])elem(header,'th',x);const body=elem(table,'tbody');
  for(const item of memberRows){const row=elem(body,'tr');for(const x of [item.memberCode,item.name,item.phone,item.walletCredit,item.points,item.orderCount,item.totalSpent])elem(row,'td',x??'—');const b=elem(elem(row,'td'),'button','အကောင့်ချိတ်ရန်');b.type='button';b.onclick=()=>reviewMember(item.memberCode);}
 }
 // Exact name + phone grouping only; do not merge two different contacts
 // by phone alone. Keep individual member balances separate.
 function directoryAll(){
  const rows=new Map(),clean=v=>typeof v==='string'?v.trim():'';
  const get=(name,phone,unique)=>{name=clean(name);phone=clean(phone);const k=JSON.stringify(name&&phone?[name,phone]:['unmatched',unique]);if(!rows.has(k))rows.set(k,{name,phone,old:0,new:0,members:[],orders:[]});return rows.get(k);};
  for(const x of reportRows){const r=get(x.name,x.phone,x.orderId);if(x.historical)r.old++;else r.new++;r.orders.push(x);}
  for(const x of memberRows)get(x.name,x.phone,x.memberCode).members.push(x.memberCode);
  return [...rows.values()].map(r=>{const sorted=r.orders.slice().sort(sortRecent),complete=sorted.filter(x=>['historical_settled','new_settled'].includes(x.category)),recorded=complete.filter(x=>x.historical),fresh=complete.filter(x=>!x.historical);return {...r,orders:sorted,last:complete[0]??null,completed:complete.length,oldValue:recorded.reduce((n,x)=>n+(money(x.total)?x.total:0),0),newCash:fresh.reduce((n,x)=>n+(money(x.received)&&money(x.refunded)?Math.max(0,x.received-x.refunded):0),0),pending:sorted.filter(x=>['pending','review','paid_awaiting_fulfillment'].includes(x.category)).length,returned:sorted.filter(x=>x.category==='returned').length};}).sort((a,b)=>orderMillis(b.last??{})-orderMillis(a.last??{})||a.name.localeCompare(b.name));
 }
 const segments={all:'ဝယ်သူအားလုံး',new:'တစ်ကြိမ် ဝယ်သူ',repeat:'ပုံမှန် / ၂ ကြိမ်နှင့်အထက်',inactive:'ရက် ၉၀ ကျော် မဝယ်ဖြစ်သူ',none:'အပြီးသတ်ရောင်းချမှု မရှိသေး'};
 const segmentMatch=(r,k)=>k==='all'||k==='new'&&r.completed===1||k==='repeat'&&r.completed>=2||k==='inactive'&&r.last&&orderMillis(r.last)>0&&(Date.now()-orderMillis(r.last))/86400000>=90||k==='none'&&r.completed===0;
 function directory(){const q=(customerSearch?.value??'').trim().toLocaleLowerCase();return directoryAll().filter(r=>segmentMatch(r,customerSegment)&&[r.name,r.phone,...r.members].some(v=>v.toLocaleLowerCase().includes(q)));}
 const maskPhone=p=>!p?'—':p.length<5?'••••':p.slice(0,2)+'••••'+p.slice(-4);
 let customerTools=null;
 function buildCustomerTools(){if(!customers||customerTools)return;customerTools=doc.createElement('section');customerTools.id='verifiedCustomerTools';customerTools.className='tlm-work-chips';customerTools.hidden=true;customers.before(customerTools);}
 function showCustomers(){
  if(!customers)return;customers.replaceChildren();buildCustomerTools();customerTools.replaceChildren();customerTools.hidden=!currentToken;if(!currentToken)return;const all=directoryAll(),rows=directory();
  for(const [k,label] of Object.entries(segments)){const b=action(customerTools,label+' ('+all.filter(r=>segmentMatch(r,k)).length+')',()=>{customerSegment=k;showCustomers();});b.setAttribute('aria-pressed',String(customerSegment===k));}
  elem(customers,'p','ဝယ်သူ '+rows.length+' / '+all.length+' ဦး · အမည်နှင့် ဖုန်းတူမှသာ တစ်စုတည်းပြသည်။');
  const body=elem(elem(customers,'table'),'tbody'),h=elem(body,'tr');for(const x of ['စဉ်','အမည် / Profile','ဖုန်း','အော်ဒါဟောင်း','အော်ဒါအသစ်','အပြီးသတ်နောက်ဆုံးရက်','Member'])elem(h,'th',x);
  for(const [i,x] of rows.entries()){const r=elem(body,'tr');elem(r,'td',rows.length-i);action(elem(r,'td'),x.name||'အမည်မပါ',()=>showProfile(x));elem(r,'td',maskPhone(x.phone));elem(r,'td',x.old);elem(r,'td',x.new);elem(r,'td',x.last?displayDate(x.last):'—');elem(r,'td',x.members.join(', ')||'—');}
 }
 function showProfile(x){if(!currentToken||!customers)return;customers.querySelector('[data-customer-profile]')?.remove();const panel=doc.createElement('section');panel.dataset.customerProfile='true';panel.className='tlm-work-profile';customers.prepend(panel);elem(panel,'h4',x.name||'အမည်မပါသော ဝယ်သူ');action(panel,'Profile ပိတ်မည်',()=>panel.remove());
  const phone=elem(panel,'p','ဖုန်း: '+maskPhone(x.phone));if(x.phone){const reveal=action(panel,'ဖုန်းအပြည့်အစုံ ကြည့်မည်',async()=>{const t=currentToken;if(!t||await getIdToken()!==t||!panel.isConnected)return;const shown=reveal.dataset.shown==='yes';phone.textContent='ဖုန်း: '+(shown?maskPhone(x.phone):x.phone);reveal.dataset.shown=shown?'no':'yes';reveal.textContent=shown?'ဖုန်းအပြည့်အစုံ ကြည့်မည်':'ဖုန်း ဖျောက်မည်';});}
  const facts=elem(panel,'div');facts.className='tlm-work-fields';for(const [label,val] of [['အော်ဒါစုစုပေါင်း',x.orders.length+' ခု'],['အပြီးသတ် နောက်ဆုံးရက်',x.last?displayDate(x.last):'—'],['စာရင်းဟောင်း အပြီးသတ် မှတ်တမ်းတန်ဖိုး',ks(x.oldValue)],['စနစ်သစ် အပြီးသတ် အတည်ပြုငွေ (Refund နုတ်ပြီး)',ks(x.newCash)],['Pending / ပြန်စစ်ရန်',x.pending+' ခု'],['Return / Cancel',x.returned+' ခု']]){const card=elem(facts,'div');card.className='tlm-work-stat';elem(card,'small',label);elem(card,'strong',val);}
  elem(panel,'p','သမိုင်းဟောင်းတန်ဖိုးသည် မူလမှတ်တမ်းအရသာ ဖြစ်ပြီး အမှန်တကယ်ငွေဝင်အဖြစ် ထပ်မတွက်ပါ။');
  for(const code of x.members){const m=memberRows.find(v=>v.memberCode===code);if(!m)continue;const box=elem(panel,'div');box.className='tlm-work-stat';elem(box,'strong',m.memberCode+' · VIP '+(m.vipTier==='disabled'?'စနစ်ပိတ်':m.vipTier??m.manualTier??'ပြန်စစ်ရန်'));elem(box,'p','Wallet '+(money(m.walletCredit)?ks(m.walletCredit):'—')+' · Points '+(money(m.points)?m.points.toLocaleString('en-US'):'—'));if(x.members.length>1)elem(box,'small','Member အကောင့်တစ်ခုချင်းစီ သီးခြားပြသထားသည်။');}
  const table=elem(panel,'table'),head=elem(elem(table,'thead'),'tr');for(const label of ['စဉ်','ရက် / Order ID','အခြေအနေ','တန်ဖိုး','လုပ်ဆောင်ရန်'])elem(head,'th',label);const body=elem(table,'tbody');for(const [i,o] of x.orders.entries()){const tr=elem(body,'tr');elem(tr,'td',x.orders.length-i);const cell=elem(tr,'td',displayDate(o));elem(cell,'small',o.orderId).style.display='block';elem(tr,'td',stages[stage(o)]);elem(tr,'td',ks(o.total));action(elem(tr,'td'),'အော်ဒါကြည့်မည်',()=>{if(o.historical){onOpenHistorical?.();detail(o.orderId);}else onNewOrder?.(o.orderId);});}panel.scrollIntoView({block:'start'});
 }
 function csvCell(v){let x=String(v??'');if(/^[=+@\-\t\r\n]/.test(x.trimStart())||/^[\t\r\n]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';}
 async function exportCustomers(){
  const t=currentToken,g=generation;if(!t||await getIdToken()!==t||g!==generation||t!==currentToken)return;
  if(!await confirmIdentity('Customer CSV တွင် ဖုန်းနံပါတ်အပြည့် ပါဝင်မည်။ Owner အတွက်သာ သိမ်းမည်လား?')||await getIdToken()!==t||g!==generation)return;const lines=[['Name','Phone','Historical orders','New orders','Member codes'],...directory().map(x=>[x.name,x.phone,x.old,x.new,x.members.join(', ')])];
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  try{const a=doc.createElement('a');a.href=url;a.download='Tolimoli-Customer-Directory.csv';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }
 const orderExportButtons=[...doc.querySelectorAll('#ordersTab button')].filter(b=>/Export Orders|CSV Export/.test(b.textContent));
 async function exportOrders(){const t=currentToken,g=generation;if(!t||await getIdToken()!==t||g!==generation||t!==currentToken)return;const matches=ordersFiltered();const rows=[['Order ID','Source','Customer','Phone','Date','Status','Payment','Recorded total','New confirmed cash','New recorded refund'],...matches.map(x=>[x.orderId,x.historical?'Historical':'New',x.name,x.phone,x.date,x.category,x.payment,x.total,x.received,x.refunded])];const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));try{const a=doc.createElement('a');a.href=url;a.download='Tolimoli-Orders.csv';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}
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
  const str=String(r.date??'').trim();if(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(str)&&Number.isFinite(Date.parse(str)))return mmDay(Date.parse(str));const iso=/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(str),dmy=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:$|[ ,T])/.exec(str);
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
  const seq=generation,serial=++detailSerial,token=currentToken;
  try{if(!token||await getIdToken()!==token)throw Error('owner_changed');const d=await send({type:'history_order_detail',orderId:id},token);if(seq!==generation||serial!==detailSerial)return;if(await getIdToken()!==token)throw Error('owner_changed');
   if(d.order?.id!==id)throw Error('order_mismatch');
   orders.querySelector('[data-history-detail]')?.remove();const section=doc.createElement('section');orders.prepend(section);section.dataset.historyDetail='true';section.className='tlm-work-profile';elem(section,'h4',id);const close=elem(section,'button','ပိတ်မည်');close.type='button';close.addEventListener('click',()=>section.remove());
   elem(section,'p','Archive / မူလအော်ဒါ မှတ်တမ်းသာ ဖြစ်ပါသည်။ ဝယ်သူ၊ ဖုန်း၊ လိပ်စာ၊ ပစ္စည်းနှင့် မူလအခြေအနေကို မပြင်နိုင်ပါ။ သက်သေအထောက်အထားဖြင့် သီးခြားပြန်စစ်ရပါမည်။');
   const o=d.order,shown=v=>typeof v==='string'&&v.trim()?v:Number.isSafeInteger(v)?String(v):'မူလစာရင်းတွင် မပါ / မသေချာ';
   const amountShown=v=>money(v)?ks(v):v!==undefined?'မူလငွေပမာဏ ပြန်စစ်ရန်':'မူလစာရင်းတွင် မပါ / မသေချာ';
   const amountAlias=(a,b)=>o[a]!==undefined&&o[b]!==undefined&&o[a]!==o[b]?'မူလစာရင်း မကိုက်ညီ: '+shown(o[a])+' / '+shown(o[b]):amountShown(o[a]??o[b]);
   for(const [label,value] of [['ရက်စွဲ',o.date??o.createdAtFormatted],['ဝယ်သူ',o.customer],['ဖုန်း',o.phone],['လိပ်စာ',o.address],['မြို့နယ်',o.township],['ငွေချေမှု',o.payment],['ပို့ဆောင်ရေး',o.deliveryService??o.deliveryType],['ကားဂိတ် / ရုံးခွဲ',o.busLineName],['ဂိတ်ဖုန်း',o.stationPhone],['ဂိတ်လိပ်စာ',o.stationAddress],['မူလဘောင်ချာ / Tracking',o.voucherNo],['မှတ်ချက်',o.specialNote],['ပစ္စည်းကျသင့်ငွေ',amountAlias('subtotal','subTotal')],['လျှော့ဈေး',amountAlias('discount','discountAmount')],['ပို့ခ',amountAlias('deliveryFee','deliFee')],['မူလစုစုပေါင်း',amountShown(o.total)],['မူလအခြေအနေ',o.status],['ပြန်စစ်အခြေအနေ',d.reviewedStatus]])elem(section,'p',label+': '+shown(value));
   elem(section,'h4','မူလမှာယူထားသော ပစ္စည်းများ');
   const lines=elem(section,'table'),header=elem(lines,'tr');for(const label of ['ပစ္စည်း / SKU / အရောင်','Qty','တစ်ခုဈေး','သင့်ငွေ'])elem(header,'th',label);
   for(const item of o.items??[]){const row=elem(lines,'tr'),label=[item.name??item.id,item.sku,item.color].filter(x=>typeof x==='string'&&x.trim()).join(' · ');for(const value of [label||'—',money(item.qty)?item.qty:'—',money(item.price)?ks(item.price):'—',money(item.qty)&&money(item.price)&&money(item.qty*item.price)?ks(item.qty*item.price):'—'])elem(row,'td',value);}
   if(!(o.items??[]).length)elem(section,'p','မူလပစ္စည်းမှတ်တမ်း မရှိပါ။ မခန့်မှန်းပါ။');
   const record=recordedOrderVoucher(d,{historical:true});
   if(record){
    elem(section,'p','မူလဘောင်ချာနံပါတ်နှင့် စာရင်းတန်ဖိုး အချက်အလက် ကိုက်ညီသဖြင့် မှတ်တမ်းအဖြစ် Print / PDF ထုတ်နိုင်ပါသည်။ ငွေလက်ခံပြေစာ သို့မဟုတ် Waybill မဟုတ်ပါ။');
    action(section,'မူလဘောင်ချာ မှတ်တမ်း Print / PDF',async()=>{
     const current=async()=>section.isConnected&&seq===generation&&serial===detailSerial&&token===currentToken&&await getIdToken()===token;
     try{
      if(!await current())return;
      const fresh=await send({type:'history_order_detail',orderId:id},token,{readOnly:true,seq});const voucher=recordedOrderVoucher(fresh,{historical:true});
      if(!await current()||fresh.version!==d.version||JSON.stringify(voucher)!==JSON.stringify(record)){onNotice('မူလမှတ်တမ်း ပြောင်းလဲနေသည်။ ပြန်စစ်ပါ။');return;}
      if(!await confirmIdentity('သမိုင်းအော်ဒါ မှတ်တမ်းသာ Print / PDF ထုတ်မည်။ ငွေလက်ခံပြေစာ မဟုတ်ပါ။')||!await current())return;
      printRecordedOrder(doc,target,voucher);
     }catch{if(await current())onNotice('မူလဘောင်ချာ မှတ်တမ်း ပြန်စစ်ရန် လိုအပ်ပါသည်။');}
    });
   }else elem(section,'p','မူလဘောင်ချာ အမှတ် သို့မဟုတ် မူလငွေပမာဏ/ပစ္စည်းစာရင်း အထောက်အထား မပြည့်စုံ၍ ဘောင်ချာအသစ် မထုတ်ပါ။');
   if(d.reviewDisposition==='deferred_pending'&&d.version===-1&&/pending|အော်ဒါလက်ခံရရှိ/iu.test(String(d.order.status??''))){
    const reviewBox=elem(section,'div');reviewBox.className='tlm-work-stat';elem(reviewBox,'h4','အရောင်းဟောင်း ပြန်စစ်၍ ပိတ်မည်');
    elem(reviewBox,'p','ယခင်စနစ်တွင် အပြီးသတ်စာရင်းရှင်းပြီး သို့မဟုတ် ပြန်ရောက်ပြီးသား ဖြစ်မှသာ သုံးပါ။ လက်ရှိ Stock၊ Wallet၊ Points နှင့် ငွေစာရင်းကို မပြောင်းပါ။ ပို့ဆောင်နေဆဲအော်ဒါကို မပိတ်ပါနှင့်။');
    let resolution='';choice(reviewBox,'အရင်က အခြေအနေ',[['','ရွေးချယ်ပါ'],['settled_before_opening','ယခင်က စာရင်းရှင်းပြီး'],['returned_before_opening','ယခင်က ပစ္စည်းပြန်ရောက်ပြီး']],resolution,v=>resolution=v);
    const evidence=elem(elem(reviewBox,'label','ပြန်စစ်ထားသော မှတ်ချက် / အထောက်အထား'),'textarea');evidence.rows=2;evidence.maxLength=400;evidence.setAttribute('aria-label','အရောင်းဟောင်း ပြန်စစ်မှတ်ချက်');
    const checked=elem(elem(reviewBox,'label','ယခင်စနစ်တွင် အပြီးတွက်ပြီးသားဖြစ်ကြောင်း အတည်ပြုပါသည်။ '),'input');checked.type='checkbox';
    const save=action(reviewBox,'အရောင်းဟောင်း အခြေအနေ သိမ်းမည်',async()=>{if(save.disabled||!section.isConnected||seq!==generation||serial!==detailSerial||token!==currentToken||await getIdToken()!==token)return;if(!resolution||!evidence.value.trim()||!checked.checked){onNotice('ယခင်စာရင်း အထောက်အထားနှင့် အတည်ပြုချက် ထည့်ပါ။');return;}if(!await confirmIdentity('အော်ဒါဟောင်း '+id+' ကို ရွေးထားသည့် ယခင်အခြေအနေအဖြစ် အတည်ပြုမည်။ ငွေ/Stock အသစ် မပြောင်းပါ။'))return;if(!section.isConnected||seq!==generation||serial!==detailSerial||token!==currentToken||await getIdToken()!==token)return;save.disabled=true;
     try{const cmd={id:'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),type:'legacy_close_historical',orderId:id,expectedVersion:d.version,resolution,confirmedPreviouslyAccounted:true,evidence:evidence.value.trim()};await send(cmd,token);if(seq!==generation||token!==currentToken)return;await load();onNotice('အရောင်းဟောင်း ပြန်စစ်ချက် အတည်ပြု သိမ်းပြီးပါပြီ။');await detail(id);}catch{if(seq===generation&&token===currentToken){onNotice('ပြန်စစ်ချက် အတည်မပြုနိုင်သေးပါ။ အော်ဒါကို ပြန်ဖတ်မည်။');await load();await detail(id);}}finally{save.disabled=false;}
    },'btn-gold');
   }
   section.scrollIntoView({block:'start'});
  }catch{if(seq===generation){clear();onNotice('ပိုင်ရှင်အကောင့် ပြန်အတည်ပြုရန် လိုပါသည်။');}}
 }
 async function load(){
  const previous=currentToken,filters={orderScope,orderStage,orderFrom,orderTo,orderTown,orderCarrier,customerSegment,search:search.value,customerSearch:customerSearch?.value??''};
  clear();const seq=generation;
  try{const token=await getIdToken();if(!token)throw Error('owner_required');
   const [o,m,r]=await Promise.all([pages('history_orders',token,seq),pages('history_members',token,seq),pages('sales_report_rows',token,seq)]);
   if(seq!==generation)return false;if(await getIdToken()!==token)throw Error('owner_changed');
   currentToken=token;history=o;memberRows=m;reportRows=r;if(previous===token){({orderScope,orderStage,orderFrom,orderTo,orderTown,orderCarrier,customerSegment}=filters);search.value=filters.search;if(customerSearch)customerSearch.value=filters.customerSearch;}showOrders();showMembers();showCustomers();showReport();if(reportExport){reportExport.disabled=false;reportExport.removeAttribute('aria-disabled');}if(exportButton){exportButton.disabled=false;exportButton.removeAttribute('aria-disabled');}for(const b of orderExportButtons){b.disabled=false;b.removeAttribute('aria-disabled');}return true;
  }catch{if(seq===generation){clear();onNotice('စာရင်းအဟောင်းများ ဖတ်ခွင့် အတည်မပြုနိုင်သေးပါ။');}return false;}
 }
 search.removeAttribute('oninput');search.addEventListener('input',showOrders);
 // The host must call clear() on owner logout/role revoke; pagehide also
 // removes private data before a browser back-forward cache entry.
 target.addEventListener?.('pagehide',clear);
 return {load,clear,detail};
}
