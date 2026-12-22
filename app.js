'use strict';
const form=document.getElementById('login'), pass=document.getElementById('password'),
  owner=document.getElementById('owner'), status=document.getElementById('status');
const say=message=>{status.textContent=message;};
let cfg=null, sessionToken=null, revision=0, saving=false, role=null;
(async()=>{
  try{
    const response=await fetch('/qa-config',{cache:'no-store',redirect:'error'});
    const data=await response.json();
    if(!response.ok||!data.ok||data.projectId!=='tolimoli-myanmar-test'||!/^AIza[\w-]{35}$/.test(data.apiKey||'')){
      say('ပိုင်ရှင် စမ်းသပ်အကောင့် ချိတ်ဆက်ရန် ကျန်ပါသေးတယ်။');return;
    }
    cfg=data; form.hidden=false; say('Test Firebase အကောင့်နဲ့ ဝင်ပါ။');
  }catch{say('Test login အခြေအနေ စစ်မရသေးပါ။ ပြန်ဖွင့်ပြီး စမ်းပါ။');}
})();
form.addEventListener('submit',async event=>{
  event.preventDefault();if(!cfg)return;
  const button=form.querySelector('button');if(button.disabled)return;
  button.disabled=true;say('အကောင့် စစ်နေပါတယ်…');
  try{
    const body=JSON.stringify({email:document.getElementById('email').value.trim(),password:pass.value,returnSecureToken:true});
    pass.value='';
    const endpoint=new URL('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword');
    endpoint.searchParams.set('key',cfg.apiKey);
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,cache:'no-store',redirect:'error'});
    if(!r.ok){
      const err=(await r.json().catch(()=>null))?.error;
      const code=typeof err?.message==='string'?err.message.split(' : ')[0]:'';
      const reasons=Array.isArray(err?.details)?err.details.map(detail=>detail?.reason):[];
      if(r.status===429||code==='TOO_MANY_ATTEMPTS_TRY_LATER')say('QA-04: အကြိမ်များသွားလို့ ခဏစောင့်ပြီး ထပ်စမ်းပါ။');
      else if(['INVALID_LOGIN_CREDENTIALS','INVALID_PASSWORD','EMAIL_NOT_FOUND','MISSING_PASSWORD','INVALID_EMAIL','INVALID_CREDENTIAL'].includes(code))say('QA-01: Firebase က အီးမေးလ်နဲ့ password ကို အတည်မပြုနိုင်ပါ။');
      else if(code==='USER_DISABLED')say('QA-05: စမ်းသပ်အကောင့်ကို ပိတ်ထားပါတယ်။');
      else if(r.status===403||reasons.some(reason=>typeof reason==='string'&&reason.startsWith('API_KEY_'))||['API_KEY_INVALID','OPERATION_NOT_ALLOWED','CONFIGURATION_NOT_FOUND'].includes(code))say('QA-02: Preview ရဲ့ Firebase ချိတ်ဆက်မှုကို စစ်ဖို့ လိုပါတယ်။');
      else say('QA-06: Firebase Login မအောင်မြင်ပါ။');
      return;
    }
    const {idToken}=await r.json();
    if(typeof idToken!=='string')throw Error();
    const check=await fetch('/qa-session',{method:'POST',headers:{Authorization:'Bearer '+idToken},cache:'no-store',redirect:'error'});
    const session=check.ok?await check.json():null;
    if(!session?.ok){
      if(check.status===503){say('QA-09: Test မှတ်တမ်း သိုလှောင်မှု မရသေးပါ။');return;}
      say([401,403].includes(check.status)?'QA-03: Preview က ဒီအကောင့်ရဲ့ သုံးခွင့်ကို အတည်မပြုနိုင်ပါ။':'QA-07: Preview က အကောင့်ကို အတည်ပြုမပေးနိုင်သေးပါ။');
      return;
    }
    openDashboard(session); sessionToken=idToken; form.hidden=true;owner.hidden=false;say('');
  }catch{say('QA-08: Login ချိတ်ဆက်မှု မပြီးသေးပါ။');}
  finally{button.disabled=false;}
});
document.getElementById('logout').addEventListener('click',()=>{closeDashboard();owner.hidden=true;form.hidden=false;say('စမ်းသပ် Login မှ ထွက်ပြီးပါပြီ။');});

const el=id=>document.getElementById(id);
const states={pending:'ထုပ်ပိုးရန်',packed:'ထုပ်ပိုးပြီး',delivered:'ပို့ပြီး'};
const codStates={none:'ငွေချေပြီးသား၊ မကောက်ရန်',unsettled:'COD စာရင်းမပိတ်ရသေး',settled:'COD စာရင်းပိတ်ပြီး'};
const money=n=>new Intl.NumberFormat('en-US').format(n)+' Ks';
let rows=[],events=[];
function node(tag,content,cls){
  const n=document.createElement(tag);if(content!==null)n.textContent=content;if(cls)n.className=cls;return n;
}
function snapshot(row){return states[row.status]+' / '+codStates[row.cod]}
function openDashboard(session){
  if(!['owner','staff'].includes(session.role)||session.mode!=='test-only'||!Array.isArray(session.orders)||!Array.isArray(session.events)||!Number.isInteger(session.revision))throw Error();
  rows=session.orders; events=session.events; revision=session.revision; role=session.role;
  el('role-title').textContent=role==='owner'?'ပိုင်ရှင် အကောင့် အတည်ပြုပြီး':'ထုပ်ပိုးဝန်ထမ်း အကောင့် အတည်ပြုပြီး';
  el('audit-section').hidden=role!=='owner';
  el('stock-qa').hidden=role!=='owner';el('release-qa').hidden=role!=='owner';
  stockEpoch++;checkoutAck=null;checkoutReady=false;if(role==='owner')void readCheckoutJournal();
  el('action-status').textContent='';render();
  el('workspace').classList.add('wide');el('login-title').hidden=true;el('login-note').hidden=true;
}
function closeDashboard(){
  el('release-qa').hidden=true;el('release-status').textContent='';
  stockEpoch++;checkoutReady=false;checkoutRecord=null;checkoutAck=null;stockData=null;el('stock-qa').hidden=true;el('stock-results').replaceChildren();el('stock-status').textContent='';el('stock-receipt').textContent='';el('stock-recovery-id').value='';
  rows=[];events=[];sessionToken=null;revision=0;role=null;
  for(const id of ['metrics','orders','audit'])el(id).replaceChildren();
  el('action-status').textContent='';el('workspace').classList.remove('wide');el('login-title').hidden=false;el('login-note').hidden=false;
}
async function change(id,type){
  if(owner.hidden||saving||!sessionToken)return;
  saving=true;render();el('logout').disabled=true;
  const status=el('action-status');status.textContent='Test မှတ်တမ်း သိမ်းနေပါတယ်…';
  try{
    const options={method:'POST',headers:{Authorization:'Bearer '+sessionToken,'Content-Type':'application/json'},cache:'no-store',redirect:'error'};
    const reply=await fetch('/qa-action',{...options,body:JSON.stringify({id,type,revision})});
    if(reply.status===403&&(await reply.json().catch(()=>null))?.reason==='role-denied'){
      status.textContent='ဒီလုပ်ဆောင်ချက်အတွက် သုံးခွင့်မရှိပါ။';return;
    }
    if(reply.status===401||reply.status===403){
      closeDashboard();owner.hidden=true;form.hidden=false;say('Test Login ပြန်ဝင်ပေးပါ။');return;
    }
    if(reply.status===409){
      const latest=await fetch('/qa-session',options);
      if(!latest.ok)throw Error();
      openDashboard(await latest.json());
      status.textContent='နောက်ဆုံးမှတ်တမ်းကို ပြန်ဖတ်ပြီးပါပြီ။ လိုအပ်ရင် ပြန်နှိပ်ပါ။';return;
    }
    if(!reply.ok)throw Error();
    openDashboard(await reply.json());
    status.textContent=id+' · Test မှတ်တမ်း သိမ်းပြီးပါပြီ။';
  }catch{status.textContent='သိမ်းပြီးကြောင်း အတည်မပြုနိုင်ပါ။ ပြန်ဝင်ပြီး နောက်ဆုံးမှတ်တမ်းကို စစ်ပါ။';}
  finally{
    saving=false;el('logout').disabled=false;
    if(!owner.hidden){
      render();const next=el('orders').querySelector('[data-order="'+id+'"] button');if(next)next.focus();else status.focus();
    }
  }
}
function render(){
  const due=rows.filter(x=>x.status==='delivered'&&x.payment==='cod'&&x.cod==='unsettled');
  const entries=[['ထုပ်ပိုးရန်',rows.filter(x=>x.status==='pending').length],['ထုပ်ပြီး၊ ပို့ရန်',rows.filter(x=>x.status==='packed').length],['ပို့ပြီး၊ COD စာရင်းပိတ်ရန်',money(due.reduce((n,x)=>n+x.amount,0))]];
  el('metrics').replaceChildren(...(role==='staff'?entries.slice(0,1):entries).map(([label,amount])=>{const div=node('div',null,'metric');div.append(node('strong',amount),node('span',label));return div}));
  el('orders-empty').hidden=rows.length!==0;
  el('orders').replaceChildren(...rows.map(row=>{
    const card=node('article',null,'order');card.dataset.order=row.id;
    card.append(node('h3',row.id),node('p',role==='staff'?states[row.status]:snapshot(row)));
    if(role==='owner')card.append(node('p',money(row.amount)));
    const action=row.status==='pending'?['pack','ထုပ်ပိုးပြီး သတ်မှတ်မည်']:row.status==='packed'?['deliver','ပို့ပြီး သတ်မှတ်မည်']:row.payment==='cod'&&row.cod==='unsettled'?['settle','COD စာရင်းပိတ်မည်']:null;
    if(action){const b=node('button',action[1]);b.type='button';b.disabled=saving;b.addEventListener('click',()=>change(row.id,action[0]));card.append(b);}
    return card;
  }));
  el('audit-empty').hidden=events.length>0;el('action-status').tabIndex=-1;
  el('audit').replaceChildren(...[...events].reverse().map(e=>node('li',new Date(e.at).toLocaleTimeString()+' · '+(e.actor==='staff'?'စမ်းသပ်ထုပ်ပိုးဝန်ထမ်း':'စမ်းသပ်ပိုင်ရှင်')+' · '+e.id+' · '+snapshot(e.before)+' → '+snapshot(e.after))));
}
let stockData=null,stockBusy=false,stockEpoch=0;
let checkoutRecord=null,checkoutAck=null,checkoutReady=false;
const cartLines=[['pack','QA-PACK',''],['rose','QA-LOTION','rose'],['plain','QA-LOTION','plain'],['soap','QA-SOAP','']];
const cartInputs=()=>cartLines.map(([key])=>el('stock-qty-'+key));
function showReceipt(r){
 const payment=r.paymentState==='cancelled'?'ပယ်ဖျက်ပြီး':r.paymentState==='collect_on_delivery'?'COD':'ငွေလွှဲပြေစာ စစ်ဆေးရန်';
 el('stock-receipt').textContent=r.orderId+' · '+money(r.total)+' · '+payment;
}
function reflectCheckout(record){
 checkoutRecord=record;
 if(record&&record.state!=='rejected')el('stock-recovery-id').value=record.id;
 paintStock();
}
function checkoutJournal(epoch){
 return globalThis.tlmCheckoutJournal.create({
  storage:globalThis.localStorage,legacy:globalThis.sessionStorage,locks:globalThis.navigator?.locks,
  newId:()=> 'QA-STK-'+crypto.randomUUID(),
  notify:record=>{if(epoch===stockEpoch&&role==='owner')reflectCheckout(record);}
 });
}
async function readCheckoutJournal(){
 const epoch=stockEpoch;
 try{
  await checkoutJournal(epoch).inspect();
  if(epoch===stockEpoch){checkoutReady=true;paintStock();}
 }catch{
  if(epoch===stockEpoch){
   checkoutReady=false;paintStock();el('stock-status').textContent='Checkout မှတ်တမ်း မသိမ်းနိုင်ပါ။ အော်ဒါအသစ် မတင်ပါ။';
  }
 }
}
globalThis.addEventListener?.('storage',event=>{
 if(event.key==='tlm-stock-qa-checkout-v1'&&role==='owner'&&!stockBusy)void readCheckoutJournal();
});
const stockNames={'QA-LOTION':'Lotion','QA-SOAP':'Soap','QA-BOX':'လက်ဆောင်'};
function paintStock(){
  const pending=checkoutRecord?.state==='pending';
  const recoverable=checkoutRecord?.state==='confirmed'&&checkoutRecord.id!==checkoutAck;
  el('stock-load').disabled=stockBusy;
  el('stock-order').disabled=stockBusy||!checkoutReady||(!stockData&&!pending&&!recoverable);
  el('stock-cart-submit').disabled=stockBusy||!checkoutReady||(!stockData&&!pending&&!recoverable);
  el('stock-recover').disabled=stockBusy||!checkoutReady;
  el('stock-recovery-id').readOnly=Boolean(pending);
  el('stock-cart-fields').disabled=stockBusy||!checkoutReady||pending||recoverable;
  el('stock-scenario').disabled=stockBusy||!checkoutReady||pending||recoverable;
  if(!stockData)return;
  const summary=node('ul',null);
  for(const row of stockData.stock){
    const li=node('li',(stockNames[row.product_id]||row.product_id)+(row.variant_id?' ('+row.variant_id+')':'')+' — '+row.qty+' ခု');
    for(const delta of [-1,1]){
      const b=node('button',delta===1?'+1':'−1','secondary');
      b.type='button';b.disabled=stockBusy||(delta<0&&row.qty===0);
      b.setAttribute('aria-label',(stockNames[row.product_id]||row.product_id)+' '+(row.variant_id||'')+' '+b.textContent);
      b.addEventListener('click',()=>stockCall({type:'adjust',id:'QA-STK-'+crypto.randomUUID(),productId:row.product_id,variantId:row.variant_id,version:row.version,delta}));
      li.append(' ',b);
    }
    summary.append(li);
  }
  const orders=node('ul',null);
  for(const row of stockData.orders){
    const li=node('li',row.id.slice(0,15)+' · '+(row.status==='cancelled'?'ပယ်ဖျက်ပြီး':'စမ်းသပ်အော်ဒါ'));
    if(row.status==='pending'){
      const b=node('button','ပယ်ဖျက်ပြီး Stock ပြန်ထည့်မည်','secondary');b.type='button';b.disabled=stockBusy;
      b.addEventListener('click',()=>stockCall({type:'cancel',id:row.id,version:row.version}));li.append(' ',b);
    }
    orders.append(li);
  }
  el('stock-results').replaceChildren(summary,orders);
}
const stockErrors={
 stock_unavailable:'လက်ကျန်မလုံလောက်ပါ။ အော်ဒါမသိမ်းပါ။',
 catalog_changed:'စာရင်းပြောင်းသွားပါတယ်။ လက်ကျန် ပြန်ကြည့်ပါ။',
 invalid_gift:'လက်ဆောင်အတွက် ပစ္စည်းတန်ဖိုး ၂၀,၀၀၀ ကျပ် ပြည့်ရပါမယ်။',
 stock_changed:'လက်ကျန် ပြောင်းသွားပါတယ်။ လက်ကျန် ပြန်ကြည့်ပါ။',
 owner_required:'ပိုင်ရှင်အကောင့်နဲ့ ဝင်ပါ။',
 checkout_client_outdated:'Preview စာမျက်နှာကို refresh လုပ်ပြီးမှ စမ်းပါ။',
 stock_preview_not_configured:'Test Stock သီးသန့်သိုလှောင်မှု မချိတ်ရသေးပါ။'
};
async function stockRequest(action,token,epoch){
 if(epoch!==stockEpoch||token!==sessionToken)throw Error('sign_in_changed');
 const r=await fetch('/qa-stock',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-TLM-Checkout-Protocol':'9'},
  body:JSON.stringify(action),cache:'no-store',redirect:'error',signal:globalThis.AbortSignal?.timeout?.(12000)});
 const body=await r.json();
 return {status:r.status,body};
}
async function stockCall(action){
 if(stockBusy||role!=='owner'||!sessionToken)return;
 const token=sessionToken,epoch=stockEpoch;stockBusy=true;paintStock();
 el('stock-status').textContent='စစ်နေပါတယ်…';
 try{
  const {status,body:d}=await stockRequest(action,token,epoch);
  if(epoch!==stockEpoch)return;
  if(status!==200||d.ok!==true){el('stock-status').textContent=stockErrors[d.code]||'အတည်မပြုနိုင်ပါ။ လက်ကျန်ပြန်စစ်ပါ။';return;}
  stockData=d;el('stock-status').textContent=action.type==='view'?'Test လက်ကျန် စစ်ပြီးပါပြီ။':'Test မှတ်တမ်း သိမ်းပြီးပါပြီ။';
 }catch{if(epoch===stockEpoch)el('stock-status').textContent='အတည်မပြုနိုင်ပါ။ လက်ကျန်ပြန်စစ်ပါ။';}
 finally{stockBusy=false;if(role==='owner')paintStock();}
}
async function guardedCheckout(mode,input){
 if(stockBusy||!checkoutReady||role!=='owner'||!sessionToken)return;
 const token=sessionToken,epoch=stockEpoch;stockBusy=true;paintStock();
 el('stock-status').textContent='စစ်နေပါတယ်…';
 try{
  const journal=checkoutJournal(epoch),send=a=>stockRequest(a,token,epoch);
  const result=mode==='recover'?await journal.recover(input,send):await journal.checkout(input,checkoutAck,send);
  if(epoch!==stockEpoch)return;
  if(result.kind==='confirmed'){
   if(result.reply.body.stock&&result.reply.body.orders)stockData=result.reply.body;
   if(result.ack){
    checkoutAck=result.ack;
    for(const field of cartInputs())field.value='0';
    el('stock-cart-gift').checked=false;
   }
   showReceipt(result.reply.body.receipt);
   el('stock-status').textContent='အော်ဒါအခြေအနေ အတည်ပြုပြီးပါပြီ။';
  }else if(result.kind==='recover_first')el('stock-status').textContent='အော်ဒါအသစ် မတင်ခင် ရှိပြီးသား အော်ဒါအခြေအနေကို ပြန်စစ်ပါ။';
  else if(result.kind==='invalid')el('stock-status').textContent=mode==='recover'?'စမ်းသပ်အော်ဒါနံပါတ် အပြည့်အစုံ ထည့်ပါ။':'ပစ္စည်းအရေအတွက် ၁ မှ ၉၉ အတွင်း ရွေးပါ။';
  else if(result.kind==='rejected')el('stock-status').textContent=stockErrors[result.reply.body.code]||'အော်ဒါ မသိမ်းပါ။';
  else el('stock-status').textContent=stockErrors[result.reply?.body?.code]||'အတည်မပြုနိုင်သေးပါ။ မူလအော်ဒါအခြေအနေကို ပြန်စစ်ပါ။';
 }catch{
  if(epoch===stockEpoch){
   el('stock-status').textContent='အတည်မပြုနိုင်ပါ။ အော်ဒါအသစ် မတင်ဘဲ မူလအော်ဒါကို ပြန်စစ်ပါ။';
   // Reinspect after a read/write failure. A committed pending record is
   // never cleared simply because this tab could not confirm the result.
   try{await checkoutJournal(epoch).inspect();}catch{if(epoch===stockEpoch)checkoutReady=false;}
  }
 }finally{stockBusy=false;if(role==='owner')paintStock();}
}
el('stock-load').addEventListener('click',()=>stockCall({type:'view'}));
el('stock-order').addEventListener('click',()=>guardedCheckout('checkout',stockData?{revision:stockData.catalogRevision,scenario:el('stock-scenario').value,payment:'cod'}:null));
el('stock-cart-submit').addEventListener('click',()=>{
 const qty=cartInputs().map(input=>input.valueAsNumber);
 const good=stockData&&qty.every(n=>Number.isInteger(n)&&n>=0&&n<=99)&&qty.some(n=>n>0);
 const items=good?cartLines.map(([,id,color],i)=>({id,color,qty:qty[i]})).filter(it=>it.qty>0):[];
 void guardedCheckout('checkout',good?{payment:el('stock-cart-payment').value||'cod',revision:stockData.catalogRevision,items,gift:el('stock-cart-gift').checked}:null);
});
el('stock-recover').addEventListener('click',()=>guardedCheckout('recover',el('stock-recovery-id').value.trim()));

el('release-test').addEventListener('click',async()=>{
 const button=el('release-test');if(button.disabled||role!=='owner'||!sessionToken)return;
 const token=sessionToken,epoch=stockEpoch;button.disabled=true;el('release-status').textContent='Hosted Test စစ်နေပါတယ်…';
 try{
  const stages=['init','checkout','packing','return','sheet','reconcile'];
  for(const [i,stage] of stages.entries()){
   if(epoch!==stockEpoch||sessionToken!==token)return;
   el('release-status').textContent='Hosted Test '+(i+1)+' / '+stages.length+' စစ်နေပါတယ်…';
   const reply=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({stage}),cache:'no-store',redirect:'error'});
   const data=await reply.json();
   if(epoch!==stockEpoch)return;
   if(!reply.ok||data.ok!==true||data.stage!==stage){
    el('release-status').textContent='Hosted Test အဆင့် '+(i+1)+' ကို အတည်မပြုနိုင်သေးပါ။ '+(typeof data.code==='string'?data.code:'');
    return;
   }
  }
  el('release-status').textContent='Hosted Test စစ်ချက် ၆ ခုလုံး အောင်ပါတယ်။ Test Stock လက်ကျန်လည်း မူလအတိုင်းပါ။';
 }catch{if(epoch===stockEpoch)el('release-status').textContent='Hosted Test ချိတ်မရသေးပါ။';}
 finally{button.disabled=false;}
});

el('wallet-test').addEventListener('click',async()=>{
 const button=el('wallet-test');if(button.disabled||role!=='owner'||!sessionToken)return;
 const token=sessionToken,epoch=stockEpoch,visible=el('wallet-quote'),status=el('wallet-status');
 button.disabled=true;visible.hidden=true;status.textContent='Hosted Wallet စစ်နေပါတယ်…';
 const active=()=>epoch===stockEpoch&&sessionToken===token;
 const stages=['wallet_init','wallet_quote','wallet_place','wallet_return'];
 try{
  let total;
  for(const [i,stage] of stages.entries()){
   if(!active())return;
   status.textContent='Hosted Wallet '+(i+1)+' / '+stages.length+' စစ်နေပါတယ်…';
   const reply=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(stage==='wallet_place'?{stage,expectedTotal:total}:{stage}),cache:'no-store',redirect:'error'});
   const data=await reply.json();if(!active())return;
   if(!reply.ok||data.ok!==true||data.stage!==stage)throw Error(typeof data.code==='string'?data.code:'not_confirmed');
   if(stage==='wallet_quote'){
    if(![data.subtotal,data.deliveryFee,data.walletApplied,data.total].every(n=>Number.isSafeInteger(n)&&n>=0)||
       data.subtotal+data.deliveryFee-data.walletApplied!==data.total)throw Error('wallet_quote_changed');
    total=data.total;
    visible.textContent='ပစ္စည်း '+data.subtotal.toLocaleString('en-US')+' Ks + ပို့ခ '+data.deliveryFee.toLocaleString('en-US')+
     ' Ks − Test Wallet '+data.walletApplied.toLocaleString('en-US')+' Ks = '+total.toLocaleString('en-US')+' Ks';
    visible.hidden=false;
   }
   if(stage==='wallet_place'&&data.total!==total)throw Error('wallet_receipt_not_confirmed');
   if(stage==='wallet_return'&&(data.balance!==2000||data.stockUnits!==63))throw Error('wallet_reconciliation');
  }
  status.textContent='Hosted Wallet ၄/၄ အောင်ပါတယ်။ ပြထားတဲ့ဈေးနဲ့ သိမ်းထားတဲ့ဈေး တူပြီး Test Wallet 2,000 Ks နဲ့ Stock 63 ခု မူလအတိုင်း ပြန်ရောက်ပါတယ်။';
 }catch(e){if(active())status.textContent='Hosted Wallet ကို အတည်မပြုနိုင်သေးပါ။ '+(/^[a-z_]+$/.test(e?.message||'')?e.message:'not_confirmed');}
 finally{button.disabled=false;}
});

el('benefits-test').addEventListener('click',async()=>{
 const button=el('benefits-test');if(button.disabled||role!=='owner'||!sessionToken)return;
 const token=sessionToken,epoch=stockEpoch,visible=el('benefits-quote'),status=el('benefits-status');
 button.disabled=true;visible.hidden=true;status.textContent='Hosted VIP + ကူပွန် စစ်နေပါတယ်…';
 const active=()=>epoch===stockEpoch&&sessionToken===token;
 const stages=['benefits_init','benefits_quote','benefits_place','benefits_return'];
 try{
  let total;
  for(const [i,stage] of stages.entries()){
   if(!active())return;
   status.textContent='Hosted VIP + ကူပွန် '+(i+1)+' / '+stages.length+' စစ်နေပါတယ်…';
   const reply=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(stage==='benefits_place'?{stage,expectedTotal:total}:{stage}),cache:'no-store',redirect:'error'});
   const data=await reply.json();if(!active())return;
   if(!reply.ok||data.ok!==true||data.stage!==stage)throw Error(typeof data.code==='string'?data.code:'not_confirmed');
   if(stage==='benefits_quote'){
    if(![data.subtotal,data.deliveryFee,data.vipDiscount,data.couponItems,data.walletApplied,data.total].every(n=>Number.isSafeInteger(n)&&n>=0)||
       data.subtotal+data.deliveryFee-data.vipDiscount-data.couponItems-data.walletApplied!==data.total)throw Error('benefits_quote_changed');
    total=data.total;
    visible.textContent='ပစ္စည်း '+data.subtotal.toLocaleString('en-US')+' Ks + ပို့ခ '+data.deliveryFee.toLocaleString('en-US')+
     ' Ks − VIP '+data.vipDiscount.toLocaleString('en-US')+' Ks − ကူပွန် '+data.couponItems.toLocaleString('en-US')+' Ks − Test Wallet '+data.walletApplied.toLocaleString('en-US')+' Ks = '+total.toLocaleString('en-US')+' Ks';
    visible.hidden=false;
   }
   if(stage==='benefits_place'&&data.total!==total)throw Error('benefits_receipt_not_confirmed');
   if(stage==='benefits_return'&&(data.balance!==2000||data.stockUnits!==63))throw Error('benefits_reconciliation');
  }
  status.textContent='Hosted VIP + ကူပွန် ၄/၄ အောင်ပါတယ်။ အော်ဒါအတု 36,670 Ks၊ ကူပွန် တစ်ကြိမ်၊ Test Wallet 2,000 Ks နဲ့ Stock 63 ခု မူလအတိုင်း ပြန်ရောက်တာ အတည်ပြုပြီးပါပြီ။';
 }catch(e){if(active())status.textContent='Hosted VIP + ကူပွန် ကို အတည်မပြုနိုင်သေးပါ။ '+(/^[a-z_]+$/.test(e?.message||'')?e.message:'not_confirmed');}
 finally{button.disabled=false;}
});

{
 const status=el('browser-status'),amount=el('browser-amount'),place=el('browser-place');
 const buttons=['browser-quote','browser-place','browser-lookup','browser-pack','browser-cancel'].map(el);
 const storageKey='tlm-hosted-browser-fixture-intent-v1';
 let quote=null,busy=false;
 const money=n=>n.toLocaleString('en-US')+' Ks';
 async function operation(fn){
  if(busy||role!=='owner'||!sessionToken)return;
  const token=sessionToken,epoch=stockEpoch,valid=()=>token===sessionToken&&epoch===stockEpoch;
  busy=true;for(const b of buttons)b.disabled=true;
  status.textContent='Hosted Test စစ်နေပါတယ်…';
  try{
   await fn(async(stage,extra={})=>{
    if(!valid())throw Error('session_changed');
    const response=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
     body:JSON.stringify({stage,...extra}),cache:'no-store',redirect:'error'});
    const data=await response.json();
    if(!valid())throw Error('session_changed');
    return {...data,http:response.status};
   });
  }catch{if(valid())status.textContent='Test အဆင့်ကို အတည်မပြုနိုင်သေးပါ။';}
  finally{busy=false;for(const b of buttons)b.disabled=false;place.disabled=quote===null||!valid();}
 }
 el('browser-quote').onclick=()=>operation(async ask=>{
  if(!(await ask('browser_init')).ok)throw Error('initialization');
  const q=await ask('browser_quote');
  if(!q.ok||q.total!==36670)throw Error('quote');
  quote=q.total;amount.hidden=false;amount.textContent='Test စုစုပေါင်း '+money(quote);status.textContent='ပြထားတဲ့ ဈေးနှုန်းကို စစ်ပြီး အော်ဒါတင်နိုင်ပါတယ်။';
 });
 function show(receipt){
  if(receipt?.total!==36670)throw Error('receipt');
  status.textContent='Test အော်ဒါ '+money(receipt.total)+(receipt.status==='cancelled'?' · ပယ်ဖျက်ပြီး':' · ငွေလွှဲစစ်ဆေးရန်');
 }
 el('browser-lookup').onclick=()=>operation(async ask=>{
  const r=await ask('browser_lookup');
  if(!r.ok)throw Error('lookup');
  show(r.receipt);
 });
 place.onclick=()=>operation(async ask=>{
  const before=await ask('browser_lookup');
  if(before.ok){show(before.receipt);return;}
  if(before.http!==404||quote!==36670)throw Error('lookup');
  const state=JSON.stringify({expectedTotal:quote});
  localStorage.setItem(storageKey,state);
  if(localStorage.getItem(storageKey)!==state)throw Error('storage');
  const r=await ask('browser_place',{expectedTotal:quote});
  if(!r.ok)throw Error('place');
  // Test simulation: deliberately withhold the acknowledgement from the buyer UI.
  status.textContent='Test အဖြေပြတ်သွားတာ စမ်းထားပါတယ်။ Test အော်ဒါ ပြန်ရှာမည် ကို နှိပ်ပါ။';
 });
 el('browser-pack').onclick=()=>operation(async ask=>{
  const r=await ask('browser_pack');
  if(!r.ok)throw Error('packing');
  status.textContent=r.alreadyCancelled?'Test အော်ဒါ ပယ်ဖျက်ပြီးသားပါ။':'Test ထုပ်ပိုးပြီးပါပြီ။';
 });
 el('browser-cancel').onclick=()=>operation(async ask=>{
  const r=await ask('browser_cancel');
  if(!r.ok||r.balance!==2000||r.stockUnits!==63)throw Error('restoration');
  status.textContent='Test အော်ဒါ ပယ်ဖျက်ပြီး။ Test Wallet 2,000 Ks နဲ့ Stock 63 ခု မူလအတိုင်း ပြန်ရောက်ပါပြီ။';
 });
}

{
 const mount=el('full-frame-mount'),notice=el('full-status');
 let frame=null,activeEpoch=-1,token=null;
 async function full(stage,extra={}){
  if(role!=='owner'||stockEpoch!==activeEpoch||!token||token!==sessionToken)throw Error('owner_session_changed');
  const r=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({stage,...extra}),cache:'no-store',redirect:'error'});
  const out=await r.json();
  if(token!==sessionToken||stockEpoch!==activeEpoch)throw Error('owner_session_changed');
  return {...out,http:r.status};
 }
 addEventListener('message',async e=>{
  if(!frame||e.source!==frame.contentWindow||e.origin!=='null'||activeEpoch!==stockEpoch||role!=='owner')return;
  const d=e.data;
  if(!d||d.kind!=='tlm-full-test'||!Number.isSafeInteger(d.nonce)||d.nonce<1||
     !['browser_quote','browser_place','browser_lookup'].includes(d.stage)||
     Object.keys(d).sort().join(',')!==(d.stage==='browser_place'?'expectedTotal,kind,nonce,stage':'kind,nonce,stage'))return;
  if(d.stage==='browser_place'&&d.expectedTotal!==36670)return;
  const target=e.source;
  try{
   const result=await full(d.stage.replace('browser_','full_'),d.stage==='browser_place'?{expectedTotal:d.expectedTotal}:{});
   if(frame?.contentWindow===target&&activeEpoch===stockEpoch)target.postMessage({kind:'tlm-full-result',nonce:d.nonce,result},'*');
  }catch{if(frame?.contentWindow===target&&activeEpoch===stockEpoch)target.postMessage({kind:'tlm-full-result',nonce:d.nonce,result:{ok:false,http:503}},'*');}
 });
 el('logout').addEventListener('click',()=>{
  mount.replaceChildren();mount.hidden=true;frame=null;token=null;
  el('full-pack').disabled=true;el('full-cancel').disabled=true;
 });
 el('full-open').onclick=async()=>{
  if(role!=='owner'||!sessionToken)return;
  token=sessionToken;activeEpoch=stockEpoch;el('full-open').disabled=true;
  try{
   if(!(await full('full_init')).ok)throw Error('init');
   frame=document.createElement('iframe');frame.src='/qa-storefront/';
   frame.title='Tolimoli ဆိုင်စာမျက်နှာအပြည့် Test';
   frame.setAttribute('sandbox','allow-scripts');
   mount.replaceChildren(frame);mount.hidden=false;
   el('full-pack').disabled=false;el('full-cancel').disabled=false;
   notice.textContent='ဆိုင် Test စာမျက်နှာ ဖွင့်ပြီးပါပြီ။';
  }catch{notice.textContent='ဆိုင် Test စာမျက်နှာ ဖွင့်မရသေးပါ။';}
  finally{el('full-open').disabled=false;}
 };
 el('full-pack').onclick=async()=>{
  try{if(!(await full('full_pack')).ok)throw Error('pack');
   notice.textContent='ဆိုင် Test အော်ဒါ ထုပ်ပိုးပြီးပါပြီ။';
  }catch{notice.textContent='ဆိုင် Test အော်ဒါ ထုပ်ပိုးမှု အတည်မပြုနိုင်သေးပါ။';}
 };
 el('full-cancel').onclick=async()=>{
  try{const r=await full('full_cancel');if(!r.ok||r.balance!==2000||r.stockUnits!==63)throw Error('restore');
   notice.textContent='ဆိုင် Test အော်ဒါ ပယ်ဖျက်ပြီး။ Test Wallet 2,000 Ks နဲ့ Stock 63 ခု မူလအတိုင်းပါ။';
  }catch{notice.textContent='ဆိုင် Test အော်ဒါ ပယ်ဖျက်မှု အတည်မပြုနိုင်သေးပါ။';}
 };
}

el('writer-test').addEventListener('click',async()=>{
 const button=el('writer-test'), status=el('writer-status'),token=sessionToken,epoch=stockEpoch;
 const stageOrigin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
 if(location.origin!==stageOrigin||!token||button.disabled)return;
 const stillActive=()=>sessionToken===token&&stockEpoch===epoch;
 button.disabled=true;
 const legacy=['orders','products','members','admin-db','telegram-webhook','sms','upload'];
 const stages=['writer_init','writer_quote','writer_place','writer_pack','writer_cancel','writer_confirm'];
 try{
  status.textContent='Staging လမ်းဟောင်းတွေ ပိတ်ထားမထား စစ်နေပါတယ်…';
  const blocked=await Promise.all(legacy.map(name=>fetch('/api/'+name,{method:'HEAD',redirect:'error',cache:'no-store'})));
  if(blocked.some(r=>r.status!==404||r.headers.get('X-Tolimoli-Preview')!=='admin-owner-qa-v20-native-cod'))throw Error('legacy_route_not_confirmed');
  for(const [i,stage] of stages.entries()){
   if(!stillActive())return;
   status.textContent='Staging စမ်းသပ်မှု '+(i+1)+' / '+stages.length+' စစ်နေပါတယ်…';
   const r=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(stage==='writer_place'?{stage,expectedTotal:36670}:{stage}),cache:'no-store',redirect:'error'});
   const v=await r.json();
   if(!stillActive())return;
   if(r.status!==200||v.ok!==true||v.stage!==stage)throw Error(typeof v.code==='string'?v.code:'writer_test_not_confirmed');
   if(['writer_quote','writer_place'].includes(stage)&&v.total!==36670)throw Error('writer_total_not_confirmed');
   if(stage==='writer_confirm'&&(v.orders!==1||v.stockUnits!==63||v.balance!==2000||v.debits!==1||v.refunds!==1||v.coupons!==1))
    throw Error('writer_reconciliation_failed');
  }
  status.textContent='Staging ၆/၆ အောင်ပါတယ်။ လမ်းဟောင်း ၇ ခု ပိတ်ထားပြီး အော်ဒါအတု ၁ ခုသာ ရှိပါတယ်။ Stock 63 ခုနဲ့ Test Wallet 2,000 Ks မူလအတိုင်းပါ။';
 }catch(e){if(stillActive())status.textContent='Staging စမ်းသပ်မှု အတည်မပြုနိုင်သေးပါ။ '+(/^[a-z_]+$/.test(e?.message||'')?e.message:'writer_test_not_confirmed');}
 finally{button.disabled=false;}
});

el('migration-run').addEventListener('click',async()=>{
 const token=sessionToken,epoch=stockEpoch,button=el('migration-run'),status=el('migration-status'),out=el('migration-output');
 if(location.origin!=='https://qa-admin-owner.tolimoli-myanmar.pages.dev'||!token||button.disabled)return;
 const active=()=>sessionToken===token&&stockEpoch===epoch;
 button.disabled=true;out.value='';
 try{
  const raw=el('migration-source').value;
  if(raw.length>3500)throw Error('snapshot_too_large');
  const source=JSON.parse(raw);
  async function call(stage,extra={}){
   if(!active())throw Error('session_changed');
   const r=await fetch('/qa-migrate',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({stage,...extra}),cache:'no-store',redirect:'error'});
   const v=await r.json();
   if(!active()||!r.ok||v.ok!==true||v.stage!==stage)throw Error(typeof v.code==='string'?v.code:'not_confirmed');
   return v;
  }
  status.textContent='D1 Test ထဲ စာရင်းပြောင်းနေပါတယ်…';
  await call('import',{source});
  await call('checkout');
  if(!(await call('checkout')).replayed)throw Error('duplicate_not_confirmed');
  const {snapshot}=await call('rollback');
  if(Object.keys(snapshot.orders).length!==4||snapshot.snapshot_cutoff!==5||snapshot.stock['QA-LOTION'].qty!==22||
     snapshot.wallet.balance_ks!==2000||Object.keys(snapshot.coupon_uses).length!==1)throw Error('rollback_reconciliation_failed');
  out.value=JSON.stringify(snapshot,null,2);
  status.textContent='D1 Test စာရင်းကိုက်ပါတယ်။ အော်ဒါ ၄ ခု၊ Stock ၂၂ ခု၊ Test Wallet ၂,၀၀၀ Ks၊ ကူပွန် ၁ ကြိမ်။ Firebase ပြန်တင်ရန် JSON ရပါပြီ။';
 }catch(e){if(active())status.textContent='D1 Test အတည်မပြုနိုင်သေးပါ။ '+(/^[a-z_]+$/.test(e?.message||'')?e.message:'not_confirmed');}
 finally{button.disabled=false;}
});

el('m810-qa-run').addEventListener('click',async()=>{
 const token=sessionToken,epoch=stockEpoch,b=el('m810-qa-run'),s=el('m810-qa-status'),labels=el('m810-qa-labels');
 if(location.origin!=='https://qa-admin-owner.tolimoli-myanmar.pages.dev'||!token||b.disabled)return;
 const active=()=>sessionToken===token&&stockEpoch===epoch;
 b.disabled=true;labels.replaceChildren();s.textContent='Hosted M810 စမ်းသပ်နေပါတယ်…';
 try{
  const {renderWaybillRaster}=await import('/qa-waybill.mjs');
  for(const stage of ['m810_init','m810_checkout','m810_pack','m810_before','m810_deliver','m810_settle','m810_settle','m810_after']){
   if(!active())return;
   const r=await fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({stage}),cache:'no-store',redirect:'error'});
   const v=await r.json();if(!active())return;
   if(!r.ok||v.ok!==true||v.stage!==stage)throw Error(typeof v.code==='string'?v.code:'waybill_not_confirmed');
   if(!['m810_before','m810_after'].includes(stage))continue;
   const before=stage==='m810_before';
   if(v.collection!==(before?'COD: 15,000 MMK':'DO NOT COLLECT')||v.orders!==1||v.stock!==62)throw Error('waybill_not_confirmed');
   const c=await renderWaybillRaster(v.order,{widthDots:576});
   if(!active())return;
   const tag=document.createElement('canvas');tag.width=c.width;tag.height=c.height+42;
   const g=tag.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,tag.width,tag.height);
   g.fillStyle='#000';g.font='bold 20px sans-serif';g.fillText('TEST ONLY | DO NOT SHIP',13,28);g.drawImage(c,0,42);
   const a=document.createElement('a');a.href=tag.toDataURL('image/png');a.download=before?'M810-Test-COD-15000.png':'M810-Test-DO-NOT-COLLECT.png';
   a.textContent=before?'စာရင်းမပိတ်မီ PNG သိမ်းမည်':'စာရင်းပိတ်ပြီး PNG သိမ်းမည်';
   const img=document.createElement('img');img.src=a.href;img.width=288;img.alt=v.collection;
   const panel=document.createElement('div');panel.append(img,document.createElement('br'),a);labels.append(panel);
  }
  s.textContent='Hosted M810 Test အောင်ပါတယ်။ အော်ဒါ ၁ ခု၊ Stock ၆၂ ခု။ စာရင်းမပိတ်မီ ၁၅,၀၀၀ Ks၊ ပိတ်ပြီး DO NOT COLLECT ဖြစ်ပါတယ်။';
 }catch(e){if(active())s.textContent='Hosted M810 Test အတည်မပြုနိုင်သေးပါ။ '+(/^[a-z_]+$/.test(e?.message||'')?e.message:'waybill_not_confirmed');}
 finally{b.disabled=false;}
});

async function prepareNativeLink(cod){
 const origin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
 const token=sessionToken,epoch=stockEpoch;
 if(location.origin!==origin||!token)return;
 const button=el('m810-native-prepare'),codButton=el('m810-native-cod-prepare'),link=el('m810-native-link'),note=el('m810-native-status');
 if(button.disabled||codButton.disabled)return;
 button.disabled=codButton.disabled=true;link.hidden=true;link.removeAttribute('href');
 const active=()=>sessionToken===token&&stockEpoch===epoch;
 try{
  const call=stage=>fetch('/qa-release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({stage}),cache:'no-store',redirect:'error'});
  if(cod){
   for(const stage of ['m810_cod_init','m810_cod_checkout','m810_cod_pack']){
    const result=await call(stage);const body=await result.json();
    if(!active())return;
    if(!result.ok||body.ok!==true||body.stage!==stage)throw Error('cod_prepare_failed');
   }
  }
  const stage=cod?'m810_native_cod_prepare':'m810_native_prepare';
  const r=await call(stage);
  const v=await r.json();if(!active())return;
  if(!r.ok||v.ok!==true||v.stage!==stage||!/^[0-9a-f]{48}$/.test(v.ticket)||!Number.isSafeInteger(v.expires))
   throw Error(v.code==='settled_test_order_required'?'prepare_first':'not_confirmed');
  const url='intent://handoff/open/'+v.ticket+'#Intent;scheme=tolimoli-m810-qa;package=io.tolimoli.m810staging;end';
  link.href=url;link.hidden=false;
  note.textContent=(cod?'COD 15,000 Ks • ':'DO NOT COLLECT • ')+'Android Chrome မှာ Test APK ဖွင့်မည် ကို နှိပ်ပါ။ လင့်ခ်ကို ၃ မိနစ်အတွင်း တစ်ကြိမ်သာ သုံးနိုင်ပါတယ်။';
  link.onclick=e=>{
   if(!active()||Date.now()>=v.expires){e.preventDefault();link.hidden=true;link.removeAttribute('href');note.textContent='လင့်ခ်အသစ် ပြန်ယူပါ။';}
  };
  setTimeout(()=>{if(link.getAttribute('href')===url){link.hidden=true;link.removeAttribute('href');}},180000);
 }catch(e){if(active())note.textContent=e.message==='prepare_first'?'Hosted M810 Waybill စစ်မည် ကို အရင်နှိပ်ပါ။':'Test APK လင့်ခ် မရသေးပါ။';}
 finally{button.disabled=codButton.disabled=false;}
}
el('m810-native-prepare').addEventListener('click',()=>prepareNativeLink(false));
el('m810-native-cod-prepare').addEventListener('click',()=>prepareNativeLink(true));
