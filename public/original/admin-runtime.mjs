import {installHistoryUi} from '../client/existing-history-ui.mjs';
import {installAdminOrderUi} from '../client/existing-admin-order-ui.mjs';
import {installProductionStockUi} from '../client/existing-stock-ui.mjs';
// Dedicated Test owner. Keep ID token memory-only and never send password to
// the application server. Original dashboard is hidden unless verified.
const by=id=>document.getElementById(id),open=id=>{if(['adminOrderDetailModal','orderEditModal','stockAdjustmentModal'].includes(id))for(const other of ['adminModal','adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])if(other!==id)by(other)?.classList.remove('active');by(id)?.classList.add('active');},close=id=>by(id)?.classList.remove('active');
const add=(p,t,v)=>{const e=document.createElement(t);if(v!==undefined)e.textContent=v;p.append(e);return e;};
const btn=(p,text,fn)=>{const b=add(p,'button',text);b.type='button';b.className='btn-secondary';b.onclick=fn;return b;};
const status=s=>{by('originalOwnerStatus').textContent=s;};
let token=null,epoch=0,adminReady=false;
const getIdToken=async()=>token;
async function call(c){const t=token;if(!t)throw Error('owner_required');const r=await fetch('/api/business/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(c),cache:'no-store',redirect:'error'});const j=await r.json();if(!j.ok||t!==token)throw Error('owner_view_unconfirmed');return j;}
const panel=add(by('qa-original-marker'),'div');panel.id='originalOwnerTools';const login=add(panel,'div');login.id='originalOwnerLogin';const email=add(login,'input');email.type='email';email.placeholder='Test owner email';email.setAttribute('aria-label','Test owner email');const pass=add(login,'input');pass.type='password';pass.setAttribute('aria-label','Test owner password');pass.placeholder='Test owner password';
const ownerStatus=add(panel,'span');ownerStatus.id='originalOwnerStatus';
const ownerActions=add(panel,'span');ownerActions.hidden=true;
const mainOrderRoot=add(by('ordersTab'),'section');mainOrderRoot.id='activeOriginalOrders';
for(const id of ['summaryCodPending','summaryCodSettled','summaryCodReturned','summaryStockIn','summaryStockSold','summaryStockDamaged','summaryStockLeft','summaryStockLow','summaryExpiryGood','summaryExpiryWarning','summaryExpiryExpired'])by(id).textContent='—';
const history=installHistoryUi({target:window,doc:document,getIdToken,onNotice:status});
const admin=installAdminOrderUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,getIdToken,openModal:open,onNotice:status,onConfirmed:()=>refresh().catch(()=>{}),confirm:msg=>window.confirm('TEST ONLY · '+msg)});
const stock=installProductionStockUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,getIdToken,openModal:open,onNotice:status,onConfirmed:()=>refresh().catch(()=>{})});
function tab(id){for(const e of by('adminModal').querySelectorAll('.admin-tab')){e.style.display=e.id===id?'block':'none';e.classList.toggle('active',e.id===id);}for(const e of by('adminModal').querySelectorAll('.admin-nav-btn'))e.classList.toggle('active',e.dataset.qaTab===id);}
for(const [label,id] of [['Stock Inventory','stockTab'],['Orders & COD','ordersTab'],['VIP Members','membersTab']]){const b=[...by('adminModal').querySelectorAll('.admin-nav-btn')].find(x=>x.textContent.trim().includes(label));if(b){b.disabled=false;b.removeAttribute('aria-disabled');b.dataset.qaTab=id;b.onclick=()=>{if(adminReady)tab(id);};}}
async function refresh(){
 const e=epoch,t=token;const [orders,inventory,dashboard]=await Promise.all([call({type:'order_view'}),call({type:'inventory_view'}),call({type:'dashboard_summary'})]);if(e!==epoch||t!==token)return;
 const v=dashboard.summary;const summary=(id,n,suffix)=>{if(!Number.isSafeInteger(n))throw Error('summary_unconfirmed');by(id).textContent=n.toLocaleString('en-US')+' '+suffix;};
 for(const [id,n] of Object.entries({summaryCodPending:v.codPending,summaryCodSettled:v.codCollected,summaryCodReturned:v.codCancelled}))summary(id,n,'Ks');
 for(const [id,n] of Object.entries({summaryStockIn:v.stockIn,summaryStockSold:v.stockIssued,summaryStockDamaged:v.stockDamaged,summaryStockLeft:v.stockLeft}))summary(id,n,'ခု');summary('summaryStockLow',v.stockLow,'မျိုး');
 for(const id of ['summaryExpiryGood','summaryExpiryWarning','summaryExpiryExpired'])by(id).textContent='—';
 let breakdown=by('originalFinanceScope');if(!breakdown){breakdown=add(by('ordersTab'),'div');breakdown.id='originalFinanceScope';by('ordersTab').prepend(breakdown);}breakdown.textContent='စနစ်သစ်စာရင်းသာ · မပို့ရသေး '+v.codNotDispatched.toLocaleString()+' Ks · ပို့ဆောင်ရေးမှ ရရန် '+v.codAwaitingCarrier.toLocaleString()+' Ks · Return ငွေစာရင်းပြန်စစ်ရန် '+v.codReview.toLocaleString()+' Ks · စာရင်းဟောင်း '+v.historicalCount+' ခု သီးခြား';
 let movement=by('originalMovementScope');if(!movement){movement=add(by('stockTab'),'div');movement.id='originalMovementScope';by('stockTab').prepend(movement);}movement.textContent='စနစ်သစ်မှတ်တမ်း · အော်ဒါအတွက် ထုတ် '+v.stockIssued+' ခု · ပြန်ရောက်ပစ္စည်းအကောင်း '+v.inspectedReturns+' ခု · ပယ်ဖျက်၍ ပြန်ဖြည့် '+v.cancelledReservations+' ခု';
 mainOrderRoot.replaceChildren();add(mainOrderRoot,'h4','TEST အော်ဒါအသစ် ('+orders.rows.length+')');
 for(const row of orders.rows){const line=add(mainOrderRoot,'div',row.orderId+' · '+row.status+' ');btn(line,'အသေးစိတ်',()=>admin.showDetail(row.orderId));}
 const root=by('adminStockTableContainer');root.replaceChildren();const table=add(root,'table'),heading=add(table,'tr');for(const x of ['SKU','ပစ္စည်း','အရောင်','လက်ကျန်','လုပ်ဆောင်ရန်'])add(heading,'th',x);
 for(const row of inventory.rows){const tr=add(table,'tr');for(const x of [row.sku,row.name,row.variantKey,String(row.available)])add(tr,'td',x);btn(add(tr,'td'),'Stock ချိန်ညှိမည်',()=>window.openStockAdjustmentModal(row.productId));}
 await history.load();
}
function logout(){++epoch;token=null;adminReady=false;history.clear();admin?.clear();mainOrderRoot.replaceChildren();by('adminStockTableContainer').replaceChildren();for(const id of ['originalFinanceScope','originalMovementScope','summaryCodPending','summaryCodSettled','summaryCodReturned','summaryStockIn','summaryStockSold','summaryStockDamaged','summaryStockLeft','summaryStockLow']){const e=by(id);if(e)e.textContent='—';}for(const id of ['adminModal','adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])close(id);by('adjProductInfo').textContent='';login.hidden=false;ownerActions.hidden=true;status('TEST owner logged out');}
btn(login,'Test owner login',async()=>{if(token)return;const e=++epoch,password=pass.value,account=email.value;pass.value='';try{if(account!=='qa-m810@example.com')throw Error('Test account only');const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account,password,returnSecureToken:true})});const j=await r.json();if(e!==epoch||!r.ok||j.localId!=='bckZYAKHSOce2BCK4qVSvYxILhm1'||!j.idToken)throw Error('Test owner unconfirmed');token=j.idToken;await refresh();if(e!==epoch||!token)return;adminReady=true;login.hidden=true;ownerActions.hidden=false;status('TEST owner verified');tab('ordersTab');open('adminModal');}catch{if(e===epoch)logout();status('TEST owner login unconfirmed');}});
btn(ownerActions,'Admin Test Dashboard',()=>{if(adminReady){tab('ordersTab');open('adminModal');}});btn(ownerActions,'Refresh',()=>refresh().catch(()=>logout()));btn(ownerActions,'ထွက်မည်',logout);
function enable(selector,fn){const e=document.querySelector(selector);if(e){e.disabled=false;e.removeAttribute('aria-disabled');e.onclick=()=>{if(adminReady)return fn();};}}
enable('[data-tlm-action="owner-stock-confirm"]',()=>window.confirmStockAdjustment());enable('#btnSaveDetailVoucher',()=>admin.submit());enable('[data-tlm-action="owner-order-edit"]',()=>window.openOrderEditModal(by('invOrderId').textContent));enable('[data-tlm-action="owner-save-edit"]',()=>window.saveOrderEdits());
by('dtlOrderStatusSelect').onchange=()=>{if(adminReady)admin.preview(by('dtlOrderStatusSelect').value);};
for(const id of ['adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])by(id)?.querySelector('.modal-close')?.addEventListener('click',()=>{if(adminReady){close(id);open('adminModal');}});
window.addEventListener('pagehide',logout);
