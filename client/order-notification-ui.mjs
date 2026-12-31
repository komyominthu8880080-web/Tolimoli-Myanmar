// Dedicated owner-only notification panel; no local persistence or shopper data.
// Only a deliberate owner confirmation can dispatch a known queued event.
const ID=/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/;
const DISPLAY=/^ORD-\d{8}-\d{4,9}$/;
const detailWarnings={notification_details_too_long:'Telegram စာလုံးရေ 4,096 ကျော်ပါသည်။ မပို့ရသေးပါ။ Admin မှ အော်ဒါအပြည့်အစုံကို ကိုယ်တိုင် စစ်ဆေးပါ။',notification_receipt_unconfirmed:'မူလအော်ဒါမှတ်တမ်းကို အတည်မပြုနိုင်ပါ။ မပို့ရသေးပါ။ Admin မှ ကိုယ်တိုင် စစ်ဆေးပါ။'};
const statuses={queued:'မပို့ရသေးပါ',claimed:'ပို့ဆောင်နေသည် / စစ်ဆေးရန်',sent:'Telegram လက်ခံကြောင်း အတည်ပြုပြီး',uncertain:'ပို့ပြီး/မပြီး မသေချာပါ'};
const diagnostics={
 verified:'Telegram bot နှင့် လက်ခံမည့် chat မှန်ကန်ကြောင်း စစ်ပြီးပါပြီ (Message မပို့ပါ)။',
 live_telegram_not_configured:'Telegram Order ချိတ်ဆက်မှု အတည်ပြုသတ်မှတ်ချက် မပြည့်စုံသေးပါ။',
 bot_token_rejected:'Telegram bot credential ကို provider က အတည်မပြုပါ။',
 bot_identity_mismatch:'သတ်မှတ်ထားသော Order bot နှင့် အမှန် bot မကိုက်ညီပါ။',
 chat_identity_mismatch:'သတ်မှတ်ထားသော Order chat နှင့် အမှန် chat မကိုက်ညီပါ။',
 bot_request_rejected:'Telegram bot ကို စစ်ဆေး၍မရပါ။',
 chat_request_rejected:'Telegram Order chat ကို စစ်ဆေး၍မရပါ။',
 provider_unavailable:'Telegram ကို ဆက်သွယ်၍ မရသေးပါ။',
 provider_rate_limited:'Telegram အသုံးပြုမှု ကန့်သတ်ထားပါသည်။ နောက်မှ စစ်ဆေးပါ။'
};
function checked(j){
 if(j?.ok!==true||!Array.isArray(j.rows)||j.rows.length>100||typeof j.hasMore!=='boolean'||typeof j.orderConfigured!=='boolean'||typeof j.autoDispatchEnabled!=='boolean'||j.fullMode!==undefined&&typeof j.fullMode!=='boolean')throw Error('notification_unconfirmed');
 const seen=new Set();
 for(const r of j.rows){
  if(!ID.test(r?.id??'')||seen.has(r.id)||!Object.hasOwn(statuses,r.status)||!Number.isSafeInteger(r.queued_at)||r.queued_at<0)throw Error('notification_unconfirmed');
  if(r.status==='queued'&&(r.claimed_at!==null||r.provider_id!==null))throw Error('notification_unconfirmed');
  if(r.status!=='queued'&&(!Number.isSafeInteger(r.claimed_at)||r.claimed_at<r.queued_at))throw Error('notification_unconfirmed');
  if(r.status==='sent'&&(!Number.isSafeInteger(r.provider_id)||r.provider_id<=0))throw Error('notification_unconfirmed');
  if(r.status!=='sent'&&r.provider_id!==null)throw Error('notification_unconfirmed');
  if(r.displayId!==undefined&&r.displayId!==r.id&&!DISPLAY.test(r.displayId??''))throw Error('notification_unconfirmed');
  if(r.detailWarning!=null&&(r.status!=='queued'||!Object.hasOwn(detailWarnings,r.detailWarning)))throw Error('notification_unconfirmed');
  seen.add(r.id);
 }
 return j;
}
export function mountOrderNotificationUi({root,getIdToken,isReady,fetcher=fetch,confirm=msg=>window.confirm(msg),onRows=()=>{}}){
 const doc=root.ownerDocument,add=(p,tag,text)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;p.append(el);return el;};
 const title=add(root,'h3','Telegram Order Notification');
 const summary=add(root,'p'),feedback=add(root,'p'),actions=add(root,'div'),list=add(root,'div');
 root.hidden=true;root.style.cssText='padding:12px;margin:10px 0;border:1px solid #806543;border-radius:10px;color:#f0d29b';
 summary.setAttribute('role','status');feedback.setAttribute('aria-live','polite');list.style.cssText='display:grid;gap:6px;max-height:280px;overflow-y:auto';
 function button(p,text,fn,disabled=false){const b=add(p,'button',text);b.type='button';b.className='btn-secondary';b.disabled=disabled;b.onclick=fn;return b;}
 let sequence=0,busy=false,view=null;
 function emit(rows,options){try{onRows(rows.map(r=>({...r,displayId:r.displayId??r.id})),options);}catch{}}
 const refreshBtn=button(actions,'Telegram အခြေအနေ ပြန်ဖတ်မည်',()=>refresh());
 const verifyBtn=button(actions,'Order bot နှင့် Chat စစ်ဆေးမည် (မပို့ပါ)',()=>verify());
 async function call(c,t){
  if(!isReady()||!t||await getIdToken()!==t)throw Error('owner_required');
  const r=await fetcher('/api/business/notifications',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(c),cache:'no-store',redirect:'error'});
  return r.json();
 }
 const guard=async(s,t)=>s===sequence&&isReady()&&await getIdToken()===t;
 function setBusy(v){busy=v;refreshBtn.disabled=v;verifyBtn.disabled=v;for(const b of list.querySelectorAll?.('button')??[])b.disabled=v||b.dataset.unavailable==='1';}
 function display(j){
  view=checked(j);list.replaceChildren();
  const c={queued:0,claimed:0,sent:0,uncertain:0};for(const r of view.rows)c[r.status]++;
  summary.style.color=c.queued||c.claimed||c.uncertain?'#ff9a9a':'#f0d29b';
  summary.textContent=(view.orderConfigured?'Order bot သတ်မှတ်ချက် ရှိပါသည်။':'Order bot သတ်မှတ်ချက် မပြည့်စုံပါ။')+' · '+(view.fullMode?'Private Order အသေးစိတ်':'Order ID အသိပေးချက်')+' · Auto Notify '+(view.autoDispatchEnabled?'ON':'OFF')+' · မပို့ရသေး '+c.queued+' · စစ်ဆေးရန် '+(c.claimed+c.uncertain)+' · ပို့ပြီး '+c.sent+(view.hasMore?' · အများဆုံး 100 ကြောင်းသာ ပြထားပါသည်':'');
  if(!view.rows.length)add(list,'p','အော်ဒါအသစ် အသိပေးချက် မရှိသေးပါ။');
  for(const r of view.rows){
   const row=add(list,'div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:6px;border-top:1px solid #475569;overflow-wrap:anywhere';
   row.dataset.notificationStatus=r.status;row.style.color=r.status==='queued'?'#ff9a9a':r.status==='uncertain'||r.status==='claimed'?'#fbbf24':'#86efac';
   add(row,'span',(r.displayId??r.id)+' · '+statuses[r.status]);
   if(r.detailWarning)add(row,'small',detailWarnings[r.detailWarning]);
   if(r.status==='queued'&&!r.detailWarning){const b=button(row,'ဤအော်ဒါ အသိပေးချက် ပို့မည်',()=>dispatch(r.id),!view.orderConfigured);b.dataset.unavailable=view.orderConfigured?'0':'1';}
   else if(r.status==='claimed'||r.status==='uncertain')add(row,'small','Telegram chat နှင့် Order ID ကို ကိုယ်တိုင်စစ်ပါ။ ထပ်မပို့ပါ။');
   else if(r.provider_id)add(row,'small','Provider receipt #'+r.provider_id);
  }
  emit(view.rows,{hasMore:view.hasMore,ready:true});
 }
 function clear(){++sequence;view=null;root.hidden=true;list.replaceChildren();summary.textContent='';feedback.textContent='';emit([],{hasMore:false,ready:false});setBusy(false);}
 async function refresh(){
  if(!isReady()||busy)return;const t=await getIdToken();if(!t||!isReady()||busy)return;
  const s=++sequence;root.hidden=false;feedback.textContent='ဖတ်နေပါသည်…';setBusy(true);
  try{const j=await call({type:'order_status'},t);if(!await guard(s,t))return;display(j);feedback.textContent='';}
  catch{if(await guard(s,t)){list.replaceChildren();view=null;emit([],{hasMore:false,ready:false});summary.textContent='Telegram အခြေအနေကို အတည်မပြုနိုင်သေးပါ။';feedback.textContent='Refresh ဖြင့် ပြန်စစ်ပါ။';}}
  finally{if(await guard(s,t))setBusy(false);}
 }
 async function verify(){
  if(!isReady()||busy)return;
  const t=await getIdToken();if(!t||!isReady()||busy)return;const s=++sequence;setBusy(true);
  try{const j=await call({type:'verify_order'},t);if(await guard(s,t))feedback.textContent=(j?.ok===true&&j.sent===false&&Object.hasOwn(diagnostics,j.diagnostic))?diagnostics[j.diagnostic]:'Telegram အခြေအနေ အတည်မပြုနိုင်သေးပါ။';}
  catch{if(await guard(s,t))feedback.textContent='Telegram အခြေအနေ အတည်မပြုနိုင်သေးပါ။';}
  finally{if(await guard(s,t))setBusy(false);}
 }
 async function dispatch(id){
  if(!isReady()||busy||!view?.orderConfigured)return;
  const row=view.rows.find(r=>r.id===id&&r.status==='queued'&&!r.detailWarning);if(!row)return;
  const content=view.fullMode?'အော်ဒါအသေးစိတ်၊ ဝယ်သူအမည်၊ ဖုန်း၊ လိပ်စာနှင့် မှတ်ချက်ကို အတည်ပြုထားသော PRIVATE Telegram Order chat သို့ ပို့မည်။':'Order ID ပါဝင်သည့် အသိပေးချက်ကို သတ်မှတ်ထားသော Telegram Order chat သို့ ပို့မည်။';
  if(!confirm((row.displayId??id)+' အတွက် '+content+' အော်ဒါ/Stock/ငွေစာရင်းကို မပြောင်းပါ။'))return;
  const t=await getIdToken();if(!t||!isReady()||busy)return;const s=++sequence;setBusy(true);let notice='Telegram လက်ခံမှု မသေချာပါ။ ထပ်မပို့ဘဲ အခြေအနေ ပြန်စစ်ပါ။';
  try{const j=await call({type:'dispatch',kind:'order',id},t);if(j?.ok===true&&j.sent===true)notice='Telegram လက်ခံကြောင်း အတည်ပြုပြီးပါပြီ။';else if(Object.hasOwn(detailWarnings,j?.code))notice=detailWarnings[j.code];else if(['telegram_identity_unconfirmed','live_telegram_not_configured','release_not_active'].includes(j?.code))notice='မပို့ရသေးပါ။ Order bot နှင့် Chat ကို စစ်ဆေးပါ။';}
  catch{}
  if(!await guard(s,t))return;
  // Always read back current outbox status; never blindly repeat after lost response.
  try{const j=await call({type:'order_status'},t);if(await guard(s,t))display(j);}
  catch{if(await guard(s,t)){view=null;list.replaceChildren();emit([],{hasMore:false,ready:false});summary.textContent='နောက်ဆုံးအခြေအနေ မဖတ်နိုင်သေးပါ။ Refresh ဖြင့် ပြန်စစ်ပါ။';}}
  finally{if(await guard(s,t)){feedback.textContent=notice;setBusy(false);}}
 }
 return {refresh,clear};
}
