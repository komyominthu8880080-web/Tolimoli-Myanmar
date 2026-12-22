import {createStockTestUi} from '/modules/stock-ui.mjs';
import {createReleaseTestUi,TEST_ORIGIN} from '/modules/ui-bridge.mjs';
if(location.origin!=='https://tolimoli-stock-test-20261222.pages.dev')throw Error('dedicated test host required');
const $=id=>document.getElementById(id);
let token=sessionStorage.getItem('tlm-stock-test-token')||'';
const id=()=> 'QA-STK-'+crypto.randomUUID(), productId='QA-LOTION', variantId='rose';
const send=async p=>{
 const r=await fetch('/api/release-checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(p.id?{'Idempotency-Key':p.id}:{})},body:JSON.stringify(p)});
 return {status:r.status,...await r.json()};
};
let version, sheetId;
const report=(r)=>{ $('result').textContent=r.ok===true||r.success===true?'PASS': 'BLOCKED: '+(r.reason||r.code||r.status); return r; };
async function refresh(){
 const o=await send({type:'count_readiness'});if(!o.success)return report(o);
 const row=o.rows.find(r=>r.product_id===productId&&r.variant_id===variantId);
 version=row.version;$('available').textContent=row.available;$('reserved').textContent=row.reserved_not_dispatched;
 $('adjProductInfo').textContent='Test lotion · rose · '+row.available;
 return o;
}
const stockUI=createStockTestUi({origin:TEST_ORIGIN,storage:localStorage,locks:navigator.locks,send,newId:id,onConfirmed:r=>{version=r.version;$('available').textContent=r.qty;}});
const checkoutUI=createReleaseTestUi({origin:TEST_ORIGIN,storage:localStorage,locks:navigator.locks,send,newId:id,onQuote:()=>true,onReceipt:r=>{$('orderId').value=r.orderId;sessionStorage.setItem('orderId',r.orderId);}});
$('orderId').value=sessionStorage.getItem('orderId')||'';
$('confirmStock').onclick=async()=>{const r=await stockUI.confirmModal({doc:document,productId,variantId,displayedVersion:version});report(r);};
$('adjColorSelect').innerHTML='<option value="rose">Rose</option>';
$('refresh').onclick=async()=>report(await refresh());
$('recoverStock').onclick=async()=>report(await stockUI.recoverPending());
$('place').onclick=async()=>report(await checkoutUI.checkout({catalogRevision:1,items:[{id:productId,color:variantId,qty:Number($('orderQty').value)}],payment:'COD',deliveryServiceId:'QA-YANGON'}));
$('recoverOrder').onclick=async()=>report(await checkoutUI.recover());
const orderAction=async(type)=>{const r=await send({type,id:$('orderId').value,version:Number($('orderVersion').value)});if(r.success)$('orderVersion').value=Number($('orderVersion').value)+1;report(r);};
$('pack').onclick=()=>orderAction('pack');$('dispatch').onclick=()=>orderAction('dispatch');$('cancel').onclick=()=>orderAction('cancel');
$('intake').onclick=async()=>{const r=await send({type:'return_intake',id:id(),orderId:$('orderId').value,version:Number($('orderVersion').value),rows:[{productId,variantId,sellable:Number($('sellable').value),damaged:Number($('damaged').value)}]});if(r.success)$('orderVersion').value=r.version;report(r);};
$('previewCount').onclick=async()=>{if($('count').value.trim()==='')return report({reason:'count_required'});sheetId='QA-STK-XLS-'+crypto.randomUUID();const r=await send({type:'stock_sheet_preview',id:sheetId,rows:[{productId,variantId,counted:Number($('count').value),version}]});$('preview').textContent=JSON.stringify(r.changes||r.code);$('confirmCount').disabled=!r.success;report(r);};
$('confirmCount').onclick=async()=>{const r=await send({type:'stock_sheet_confirm',id:sheetId});report(r);if(r.success){$('confirmCount').disabled=true;await refresh();}};
$('ledger').onclick=async()=>{const r=await send({type:'stock_ledger',productId,variantId});$('logs').textContent=JSON.stringify(r.movements||r.code,null,2);report(r);};

const boundedSend=async p=>{
 const r=await fetch('/qa-bounded-benchmark',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p)});
 return {status:r.status,...await r.json()};
};
$('boundedBenchmark').onclick=async()=>{
 const button=$('boundedBenchmark');button.disabled=true;
 const out=$('boundedResult');out.textContent='Test database setup...';
 try{
  const setup=await boundedSend({type:'setup'});
  if(!setup.ok&&setup.code!=='already_initialized'){out.textContent='BLOCKED: '+setup.code;return;}
  out.textContent='Submitting 12 test orders simultaneously...';
  const start=performance.now(),responses=await Promise.allSettled(Array.from({length:12},(_,index)=>boundedSend({type:'run',index})));
  const elapsed=Math.round(performance.now()-start),results=responses.map((r,i)=>r.status==='fulfilled'?{index:i,ok:r.value.ok,replayed:r.value.replayed??false,code:r.value.code??null}:{index:i,ok:false,code:'response_unknown'});
  const summary=await boundedSend({type:'result'});
  out.textContent=JSON.stringify({firstAttempt:results.filter(x=>x.ok&&!x.replayed).length,replayed:results.filter(x=>x.ok&&x.replayed).length,elapsedMs:elapsed,...summary,results},null,2);
 }catch{out.textContent='Test result not confirmed. Same IDs can be checked again.';}finally{button.disabled=false;}
};
const boundedAdminSend=async p=>{
 const r=await fetch('/qa-bounded-admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p)});return {status:r.status,...await r.json()};
};
$('boundedAdmin').onclick=async()=>{
 const btn=$('boundedAdmin'),out=$('boundedAdminResult');btn.disabled=true;out.textContent='Preparing isolated Admin schema...';
 try{
  const setup=await boundedAdminSend({type:'setup'});if(!setup.ok&&setup.code!=='already_initialized'){out.textContent='BLOCKED: '+setup.code;return;}
  const steps=[];
  for(let index=0;index<12;index++){const r=await boundedAdminSend({type:'step',index});steps.push(r);out.textContent=JSON.stringify({steps},null,2);if(!r.ok)return;}
  const result=await boundedAdminSend({type:'result'});out.textContent=JSON.stringify({steps,...result},null,2);
 }catch{out.textContent='Test response not confirmed; replay exact commands.';}finally{btn.disabled=false;}
};
$('integrationLifecycle').onclick=async()=>{
 const btn=$('integrationLifecycle'),out=$('integrationResult');btn.disabled=true;out.textContent='Preparing separate Test integration schema...';
 const send=async p=>{const r=await fetch('/qa-integration-lifecycle',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p)});return r.json();};
 try{
  const setup=await send({type:'setup'});if(!setup.ok&&setup.code!=='already_initialized'){out.textContent='BLOCKED: '+setup.code;return;}
  const steps=[];for(let index=0;index<15;index++){const r=await send({type:'step',index});steps.push(r);out.textContent=JSON.stringify({steps},null,2);if(!r.ok)return;}
  const result=await send({type:'result'});out.textContent=JSON.stringify({...result,steps},null,2);
 }catch{out.textContent='Test result not confirmed. Replay same steps.';}finally{btn.disabled=false;}
};
const sendPending=async p=>{const r=await fetch('/qa-pending-lifecycle',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p)});return r.json();};
$('pendingLifecycle').onclick=async()=>{
 const btn=$('pendingLifecycle'),out=$('pendingResult');btn.disabled=true;out.textContent='Preparing separate Test namespace...';
 try{
 const setup=await sendPending({type:'setup'});if(!setup.ok&&setup.code!=='already_initialized'){out.textContent='BLOCKED: '+setup.code;return;}
 const steps=[];for(let index=0;index<14;index++){const r=await sendPending({type:'step',index});steps.push(r);out.textContent=JSON.stringify({steps},null,2);if(!r.ok)return;}
 out.textContent=JSON.stringify({...await sendPending({type:'result'}),steps},null,2);
 }catch{out.textContent='Test result unconfirmed; replay exact steps.';}finally{btn.disabled=false;}
};
for(const [id,type] of [['shopperCheck','shopper-check'],['ownerChatCheck','owner-chat-check']])$(id).onclick=async()=>{try{$('pendingResult').textContent=JSON.stringify(await sendPending({type}),null,2);}catch{$('pendingResult').textContent='Test result unconfirmed';}};
$('quickReason').onchange=()=>{$('adjActionReason').value=$('quickReason').value;};
function loggedOut(message='Test Firebase အကောင့်ဖြင့် ဝင်ပါ။'){
 token='';sessionStorage.removeItem('tlm-stock-test-token');$('workspace').hidden=true;$('login').hidden=false;$('loginStatus').textContent=message;
}
async function enter(){
 const who=await fetch('/qa-original-role',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({type:'role'})}).then(r=>r.json()).catch(()=>null);
 if(!who?.ok&& !['wrong_test_database','original_test_unconfirmed'].includes(who?.code)){loggedOut('Test account အခွင့်ပြုချက် အတည်ပြုမရပါ: '+(who?.code||'identity_unconfirmed'));return;}
 $('workspace').hidden=false;
 const shopper=who?.ok&&who.role==='shopper';
 for(const el of $('workspace').children)el.hidden=shopper&&el!==$('workspace').firstElementChild&&el!==$('pendingTestSection');
 $('pendingLifecycle').hidden=shopper;$('ownerChatCheck').hidden=shopper;$('shopperCheck').hidden=!shopper;
 $('refresh').hidden=shopper;$('available').parentElement.hidden=shopper;
 if(shopper){$('login').hidden=true;$('bootstrap').hidden=true;return;}

 const r=await refresh();
 if(!r?.success){if(r?.code==='dedicated_test_db_required'){ $('login').hidden=true;$('bootstrap').hidden=false;return;} loggedOut('Test account အတည်ပြုမရပါ');return;}
 $('login').hidden=true;
}
$('signIn').onclick=async()=>{
 const email=$('email').value.trim(),password=$('password').value;$('password').value='';
 if(!email||!password){$('loginStatus').textContent='Email / Password ထည့်ပါ';return;}
 try{
  const config=await (await fetch('/qa-config',{cache:'no-store'})).json();
  if(!config.success||config.projectId!=='tolimoli-myanmar-test')throw Error('test not configured');
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  const result=await response.json();
  if(!response.ok||typeof result.idToken!=='string')throw Error('Test sign in failed');
  token=result.idToken;sessionStorage.setItem('tlm-stock-test-token',token);await enter();
 }catch{loggedOut('Test account / Test configuration ပြန်စစ်ပါ');}
};
$('bootstrap').onclick=async()=>{
 $('bootstrap').disabled=true;
 try{
  for(let i=0;i<11;i++){
   const res=await fetch('/qa-bootstrap',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({type:'bootstrap'})});
   const data=await res.json();
   if(!data.success){if(data.code==='already_bootstrapped'){await refresh();$('bootstrap').hidden=true;return;}return report(data);}
   $('result').textContent='Test setup '+data.stage+'/'+data.total;
   if(data.stage===data.total){await refresh();$('bootstrap').hidden=true;return;}
  }
 }catch{report({reason:'bootstrap_not_confirmed'});}finally{$('bootstrap').disabled=false;}
};
$('signOut').onclick=()=>loggedOut();
if(token)await enter();else loggedOut();
