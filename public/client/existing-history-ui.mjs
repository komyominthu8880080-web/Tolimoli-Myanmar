// Read-only owner history mounted into the original Orders and Members panels.
// No legacy Firebase, no mutation handlers, no persisted customer data.
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',MAX_PAGES=200;
export function installHistoryUi({target,doc,getIdToken,transport=fetch,onNotice=()=>{}}){
 if(target?.location?.origin!==ORIGIN||typeof getIdToken!=='function')return null;
 const orders=doc.getElementById('adminOrdersContainer'),members=doc.getElementById('adminMembersListContainer'),search=doc.getElementById('adminOrderSearchInput');
 if(!orders||!members||!search)return null;
 let generation=0,history=[],memberRows=[],currentToken=null;
 function elem(parent,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=String(text);parent.append(el);return el;}
 function clear(){generation++;history=[];memberRows=[];currentToken=null;orders.replaceChildren();members.replaceChildren();search.value='';}
 async function send(command,token){
  const r=await transport('/api/business/admin',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(command),cache:'no-store',credentials:'same-origin',redirect:'error'});
  const body=await r.json();if(!r.ok||!body.ok)throw Error('owner_history_unconfirmed');return body;
 }
 async function pages(type,token){
  const all=[],seen=new Set();let cursor='';
  for(let i=0;i<MAX_PAGES;i++){
   const r=await send({type,after:cursor},token);if(!Array.isArray(r.rows)||r.rows.length>50||!(r.next===null||typeof r.next==='string'))throw Error('history_page_invalid');
   for(const row of r.rows){const k=type==='history_orders'?row.orderId:row.memberCode;if(!k||seen.has(k))throw Error('history_page_duplicate');seen.add(k);all.push(row);}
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
  for(const x of ['Member','အမည်','ဖုန်း','Wallet','Points','အရောင်းအကြိမ်','စုစုပေါင်း'])elem(header,'th',x);const body=elem(table,'tbody');
  for(const item of memberRows){const row=elem(body,'tr');for(const x of [item.memberCode,item.name,item.phone,item.walletCredit,item.points,item.orderCount,item.totalSpent])elem(row,'td',x??'—');}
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
   const [o,m]=await Promise.all([pages('history_orders',token),pages('history_members',token)]);
   if(seq!==generation)return false;if(await getIdToken()!==token)throw Error('owner_changed');
   currentToken=token;history=o;memberRows=m;showOrders();showMembers();return true;
  }catch{if(seq===generation){clear();onNotice('စာရင်းအဟောင်းများ ဖတ်ခွင့် အတည်မပြုနိုင်သေးပါ။');}return false;}
 }
 search.removeAttribute('oninput');search.addEventListener('input',showOrders);
 // The host must call clear() on owner logout/role revoke; pagehide also
 // removes private data before a browser back-forward cache entry.
 target.addEventListener?.('pagehide',clear);
 return {load,clear,detail};
}
