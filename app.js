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
  el('stock-qa').hidden=role!=='owner';
  if(role==='owner')try{el('stock-recovery-id').value=sessionStorage.getItem('tlm-stock-qa-receipt')||'';}catch{}
  el('action-status').textContent='';render();
  el('workspace').classList.add('wide');el('login-title').hidden=true;el('login-note').hidden=true;
}
function closeDashboard(){
  stockData=null;stockAttempt=null;el('stock-qa').hidden=true;el('stock-results').replaceChildren();el('stock-status').textContent='';el('stock-receipt').textContent='';el('stock-recovery-id').value='';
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
let stockData=null,stockAttempt=null,stockBusy=false;
const cartCheckout=a=>a?.type==='cart_checkout'||a?.type==='receipt_checkout';
const checkoutAction=a=>a.type==='checkout'||cartCheckout(a);
const recoveryId=id=>typeof id==='string'&&/^QA-STK-[A-Za-z0-9-]{1,65}$/.test(id);
function showReceipt(r){
 const payment=r.paymentState==='cancelled'?'ပယ်ဖျက်ပြီး':r.paymentState==='collect_on_delivery'?'COD':'ငွေလွှဲပြေစာ စစ်ဆေးရန်';
 el('stock-receipt').textContent=r.orderId+' · '+money(r.total)+' · '+payment;
}
function saveRecoveryId(id){
 el('stock-recovery-id').value=id;
 try{sessionStorage.setItem('tlm-stock-qa-receipt',id);}catch{}
}

const cartLines=[['pack','QA-PACK',''],['rose','QA-LOTION','rose'],['plain','QA-LOTION','plain'],['soap','QA-SOAP','']];
const cartInputs=()=>cartLines.map(([key])=>el('stock-qty-'+key));
const stockNames={'QA-LOTION':'Lotion','QA-SOAP':'Soap','QA-BOX':'လက်ဆောင်'};
function paintStock(){
  el('stock-load').disabled=stockBusy;
  el('stock-order').disabled=stockBusy||!stockData||cartCheckout(stockAttempt);
  el('stock-cart-submit').disabled=stockBusy||!stockData||stockAttempt?.type==='checkout';
  el('stock-recover').disabled=stockBusy;
  el('stock-cart-fields').disabled=stockBusy||!!stockAttempt;
  el('stock-scenario').disabled=stockBusy||!!stockAttempt;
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
async function stockCall(action){
  if(stockBusy||role!=='owner'||!sessionToken)return;
  const token=sessionToken;stockBusy=true;paintStock();el('stock-status').textContent='စစ်နေပါတယ်…';
  if(checkoutAction(action))stockAttempt=action;
  if(action.type==='receipt_checkout')saveRecoveryId(action.id);
  paintStock();
  try{
    const r=await fetch('/qa-stock',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(action),cache:'no-store',redirect:'error'});
    const d=await r.json();if(token!==sessionToken)return;
    if(!r.ok){
      if(checkoutAction(action)&&[400,409].includes(r.status)&&['invalid_checkout','invalid_item','invalid_variant','invalid_gift','catalog_changed','stock_unavailable','request_id_reused','invalid_scenario','invalid_payment'].includes(d.code))stockAttempt=null;
      if(action.type==='receipt_lookup')el('stock-receipt').textContent='';
      el('stock-status').textContent=({
        receipt_not_confirmed:'အော်ဒါသိမ်းပြီးကြောင်း မတွေ့ရသေးပါ။ အော်ဒါနံပါတ်ကို ပြန်စစ်ပါ။',
        stock_unavailable:'လက်ကျန်မလုံလောက်ပါ။ အော်ဒါမသိမ်းပါ။',catalog_changed:'စာရင်းပြောင်းသွားပါတယ်။ လက်ကျန် ပြန်ကြည့်ပါ။',
        invalid_gift:'လက်ဆောင်အတွက် ပစ္စည်းတန်ဖိုး ၂၀,၀၀၀ ကျပ် ပြည့်ရပါမယ်။',
        stock_changed:'လက်ကျန် ပြောင်းသွားပါတယ်။ လက်ကျန် ပြန်ကြည့်ပါ။',owner_required:'ပိုင်ရှင်အကောင့်နဲ့ ဝင်ပါ။',
        stock_preview_not_configured:'Test Stock သီးသန့်သိုလှောင်မှု မချိတ်ရသေးပါ။'
      })[d.code]||'အတည်မပြုနိုင်ပါ။ လက်ကျန်ပြန်စစ်ပါ။';
      return;
    }
    if(action.type==='receipt_lookup'){
      if(d.ok!==true||d.receipt?.orderId!==action.id)throw Error('unconfirmed');
      stockData=d;showReceipt(d.receipt);el('stock-status').textContent='အော်ဒါအခြေအနေ စစ်ပြီးပါပြီ။';
      if(stockAttempt?.id===action.id){stockAttempt=null;for(const input of cartInputs())input.value='0';el('stock-cart-gift').checked=false;}
      return;
    }
    if(action.type==='receipt_checkout'&&d.receipt?.orderId!==action.id)throw Error('unconfirmed');
    if(d.ok!==true||!Array.isArray(d.stock)||!Array.isArray(d.orders)||(checkoutAction(action)&&d.receiptId!==action.id))throw Error('unconfirmed');
    stockData=d;if(checkoutAction(action)){
      stockAttempt=null;
      if(action.type==='receipt_checkout')showReceipt(d.receipt);
      if(cartCheckout(action)){for(const input of cartInputs())input.value='0';el('stock-cart-gift').checked=false;}
    }
    el('stock-status').textContent=action.type==='view'?'Test လက်ကျန် စစ်ပြီးပါပြီ။':'Test မှတ်တမ်း သိမ်းပြီးပါပြီ။';
  }catch{
    if(token===sessionToken)el('stock-status').textContent=stockAttempt?'အတည်မပြုနိုင်ပါ။ အော်ဒါခလုတ်ကို ပြန်နှိပ်ရင် အော်ဒါနံပါတ်တူနဲ့ စစ်ပေးပါမယ်။':'အတည်မပြုနိုင်ပါ။ လက်ကျန် ပြန်ကြည့်ပါ။';
  }finally{stockBusy=false;if(token===sessionToken)paintStock();}
}
el('stock-load').addEventListener('click',()=>stockCall({type:'view'}));
el('stock-order').addEventListener('click',()=>stockData&&stockCall(stockAttempt||{type:'checkout',id:'QA-STK-'+crypto.randomUUID(),revision:stockData.catalogRevision,scenario:el('stock-scenario').value}));

el('stock-cart-submit').addEventListener('click',()=>{
 if(!stockData||stockBusy||role!=='owner')return;
 if(stockAttempt){if(cartCheckout(stockAttempt))void stockCall(stockAttempt);return;}
 const inputs=cartInputs(),qty=inputs.map(input=>input.valueAsNumber);
 if(qty.some(n=>!Number.isInteger(n)||n<0||n>99)||!qty.some(n=>n>0)){
   el('stock-status').textContent='ပစ္စည်းအရေအတွက် ၁ မှ ၉၉ အတွင်း ရွေးပါ။';return;
 }
 const items=cartLines.map(([,id,color],i)=>({id,color,qty:qty[i]})).filter(it=>it.qty>0);
 void stockCall({type:'receipt_checkout',payment:el('stock-cart-payment').value||'cod',id:'QA-STK-'+crypto.randomUUID(),revision:stockData.catalogRevision,items,gift:el('stock-cart-gift').checked});
});

el('stock-recover').addEventListener('click',()=>{
 const id=el('stock-recovery-id').value.trim();
 if(!recoveryId(id)){el('stock-status').textContent='စမ်းသပ်အော်ဒါနံပါတ် အပြည့်အစုံ ထည့်ပါ။';return;}
 void stockCall({type:'receipt_lookup',id});
});
