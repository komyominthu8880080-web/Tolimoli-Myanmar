import {profile} from './profile.mjs';
import {mountOrderNotificationUi} from '../client/order-notification-ui.mjs';
import {mountOrderPresentationInstallUi} from '../client/order-presentation-install-ui.mjs';
import {mountEmergencyCheckoutUi} from '../client/checkout-emergency-ui.mjs';
import {mountPromotionPreview} from '../client/promotion-wheel-preview.mjs';
import {communityPanel} from '../client/community-ui.mjs';
import {installPrivateChatUi} from '../client/existing-chat-ui.mjs';
import {installProductUi} from '../client/existing-product-ui.mjs';
import {installHistoryUi,shownOrderId} from '../client/existing-history-ui.mjs';
import {installAdminOrderUi} from '../client/existing-admin-order-ui.mjs';
import {installProductionStockUi} from '../client/existing-stock-ui.mjs';
import {mountWorkbookCountUi} from '../client/workbook-count-ui.mjs';
// Dedicated Test owner. Keep ID token memory-only and never send password to
// the application server. Original dashboard is hidden unless verified.
const test=profile.rehearsal,dedicated=document.body.classList.contains('tlm-admin-shell');const message=s=>test?'TEST '+s:s;
const by=id=>document.getElementById(id),open=id=>{if(['adminOrderDetailModal','orderEditModal','stockAdjustmentModal'].includes(id))for(const other of ['adminModal','adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])if(other!==id)by(other)?.classList.remove('active');by(id)?.classList.add('active');},close=id=>by(id)?.classList.remove('active');
const add=(p,t,v)=>{const e=document.createElement(t);if(v!==undefined)e.textContent=v;p.append(e);return e;};
const btn=(p,text,fn)=>{const b=add(p,'button',text);b.type='button';b.className='btn-secondary';b.onclick=fn;return b;};
const status=s=>{by('originalOwnerStatus').textContent=s;const inline=by('ownerInlineStatus');if(inline){inline.textContent=s;inline.hidden=!s;}for(const id of ['stockAdjustmentModal','adminOrderDetailModal','orderEditModal']){const m=by(id);if(!m)continue;let box=m.querySelector('.tlm-modal-save-feedback');if(!box){box=document.createElement('p');box.className='tlm-modal-save-feedback';box.setAttribute('role','status');box.style.cssText='background:#251e30;color:#f0d29b;border:1px solid #806543;padding:9px;border-radius:9px;margin:8px 0;overflow-wrap:anywhere';m.querySelector('.modal-content')?.prepend(box);}box.textContent=m.classList.contains('active')?s:'';box.hidden=!box.textContent;}};
let token=null,epoch=0,adminReady=false,loginBusy=false,verifiedOwner=false,initialLoadBusy=false;
const getIdToken=async()=>token;
const retryableReads=new Set(['order_view','inventory_view','inventory_product_view','dashboard_summary','stock_recount_status']);
async function rawCall(c){
 const t=token;if(!t)throw Error('owner_required');const retryable=retryableReads.has(c.type);
 for(let attempt=0;attempt<(retryable?2:1);attempt++){
  if(t!==token)throw Error('owner_view_unconfirmed');let r;
  try{r=await fetch('/api/business/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(c),cache:'no-store',redirect:'error',...(retryable?{signal:AbortSignal.timeout(15000)}:{})});}
  catch(e){if(retryable&&attempt===0){await new Promise(resolve=>setTimeout(resolve,250));continue;}throw e;}
  if(retryable&&attempt===0&&[502,503,504].includes(r.status)){await new Promise(resolve=>setTimeout(resolve,250));continue;}
  const j=await r.json();if(t!==token)throw Error('owner_view_unconfirmed');return j;
 }throw Error('owner_view_unconfirmed');
}
async function call(c){const j=await rawCall(c);if(!j.ok)throw Error(j.code||'owner_view_unconfirmed');return j;}
const entry=by('qa-original-marker'),phase=value=>{if(!dedicated)return;entry.dataset.phase=value;entry.hidden=value==='ready';const title=by('tlmEntryTitle');if(title)title.textContent=value==='loading'?'Dashboard ဖတ်နေပါသည်':value==='retry'?'စာရင်းများ ပြန်ဖတ်ရန်':'ပိုင်ရှင်အကောင့် ဝင်ရန်';};
const panel=add(dedicated?by('tlmOwnerMount'):entry,'div');panel.id='originalOwnerTools';
const login=add(panel,'form');login.autocomplete=dedicated?'off':'on';login.id='originalOwnerLogin';
const emailWrap=dedicated?add(login,'label','Email'):login;const email=add(emailWrap,'input');email.type='email';email.name='email';email.autocomplete=dedicated?'off':'username';email.required=true;email.placeholder=test?'Test owner email':'Owner email';email.setAttribute('aria-label',email.placeholder);email.autocapitalize='none';email.spellcheck=false;
const passWrap=dedicated?add(login,'label','Password'):login;const passBox=dedicated?add(passWrap,'span'):passWrap;if(dedicated)passBox.className='tlm-entry-pass';const pass=add(passBox,'input');pass.type='password';pass.name='password';pass.autocomplete=dedicated?'off':'current-password';pass.required=true;pass.placeholder=test?'Test owner password':'Owner password';pass.setAttribute('aria-label',pass.placeholder);
let passwordToggle=null;
const hidePassword=()=>{pass.type='password';if(passwordToggle){passwordToggle.textContent='ပြမည်';passwordToggle.setAttribute('aria-pressed','false');passwordToggle.setAttribute('aria-label','Password ပြမည်');}};
if(dedicated){passwordToggle=btn(passBox,'ပြမည်',()=>{if(pass.type==='password'){pass.type='text';passwordToggle.textContent='ဖျောက်မည်';passwordToggle.setAttribute('aria-label','Password ဖျောက်မည်');passwordToggle.setAttribute('aria-pressed','true');}else hidePassword();});hidePassword();}
const ownerStatus=add(panel,'span');ownerStatus.id='originalOwnerStatus';ownerStatus.setAttribute('role','status');ownerStatus.setAttribute('aria-live','polite');
const ownerActions=add(panel,'span');ownerActions.hidden=true;
const mainOrderRoot=add(by('ordersTab'),'section');mainOrderRoot.id='activeOriginalOrders';
const notificationRoot=add(by('ordersTab'),'section');notificationRoot.id='orderNotificationStatus';by('ordersTab').prepend(notificationRoot);
let history=null;
const notifications=mountOrderNotificationUi({root:notificationRoot,getIdToken,isReady:()=>adminReady&&verifiedOwner&&!!token,confirm:msg=>window.confirm((test?'TEST ONLY · ':'')+msg),onRows:(rows,meta)=>history?.updateNotificationRows(rows,meta)});
const orderPresentationDetails=add(by('ordersTab'),'details');orderPresentationDetails.style.cssText='margin:8px 0;padding:8px;border:1px solid #354259;border-radius:8px;color:#e8ca91';add(orderPresentationDetails,'summary','Order ID / Tracking စနစ်ထိန်းသိမ်းမှု');
const orderPresentationRoot=add(orderPresentationDetails,'section');
const orderPresentationInstaller=mountOrderPresentationInstallUi({root:orderPresentationRoot,send:rawCall,getIdentity:()=>token,isReady:()=>!test&&adminReady&&verifiedOwner&&!!token,locks:navigator.locks,confirm:msg=>window.confirm(msg),onNotice:status,onInstalled:async()=>{await history?.load();await notifications.refresh();}});
const recountBox=add(by('stockTab'),'section');recountBox.id='openingRecountStatus';recountBox.hidden=true;
const recountText=add(recountBox,'div');const activate=btn(recountBox,'Stock အားလုံး အမှန်ရေတွက်ချက် အတည်ပြုမည်',async()=>{
 if(!adminReady||activate.disabled)return;
 if(!window.confirm('ပစ္စည်းနှင့် အရောင်ခွဲအားလုံး အမှန်ရေတွက်ပြီး Stock စာရင်းကို အတည်ပြုပါ။ Checkout ကို သီးခြား ထိန်းချုပ်ရမည်။'))return;
 activate.disabled=true;try{await call({type:'stock_recount_activate',confirmAllCounts:true});await refresh();status('Stock အမှန်ရေတွက်ချက် အတည်ပြုပြီးပါပြီ။ Checkout အခြေအနေကို သီးခြား စစ်ပါ။');}catch{status('ရေတွက်စာရင်း အားလုံး အတည်မပြုရသေးပါ။');await refreshRecount().catch(()=>{});}
});activate.disabled=true;
const emergencySection=add(by('stockTab'),'section');emergencySection.id='checkoutEmergencyControls';emergencySection.hidden=true;
const emergencyUi=mountEmergencyCheckoutUi({root:emergencySection,send:rawCall,storage:localStorage,locks:navigator.locks,getIdentity:()=>token,isReady:()=>adminReady&&verifiedOwner&&!!token,onNotice:status,confirm:msg=>window.confirm((test?'TEST ONLY · ':'')+msg)});
async function refreshRecount(preloaded){const e=epoch,t=token,r=preloaded??await call({type:'stock_recount_status'});if(e!==epoch||t!==token)return;if(r.checkoutEnabled===null||r.checkoutEnabled===undefined){recountBox.hidden=true;activate.disabled=true;return;}if(![0,1].includes(r.checkoutEnabled)||!Number.isSafeInteger(r.counted)||!Number.isSafeInteger(r.required)||r.counted<0||r.required<0||r.counted>r.required)throw Error('recount_unconfirmed');recountBox.hidden=false;recountText.textContent='Stock အမှန်ရေတွက်ပြီး '+r.counted+' / '+r.required+' · '+(r.effectiveCheckoutEnabled===true?'Checkout ON':'Checkout OFF');emergencySection.hidden=false;emergencyUi.update(r.emergency,r.emergencyInstallOffer);activate.hidden=r.checkoutEnabled===1;activate.disabled=r.checkoutEnabled!==0||r.required===0||r.counted!==r.required;}
for(const id of ['summaryCodPending','summaryCodSettled','summaryCodReturned','summaryStockIn','summaryStockSold','summaryStockDamaged','summaryStockLeft','summaryStockLow','summaryExpiryGood','summaryExpiryWarning','summaryExpiryExpired'])by(id).textContent='—';
history=installHistoryUi({target:window,doc:document,getIdToken,onNotice:status,confirmIdentity:msg=>window.confirm((test?'TEST ONLY · ':'')+msg),onNewOrder:id=>admin.showDetail(id),onEditContact:id=>admin.editContact(id),onWaybill:id=>admin.showWaybill(id),onRecordedVoucher:id=>admin.showRecordedVoucher(id),onOpenHistorical:()=>tab('ordersTab')});
const admin=installAdminOrderUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,getIdToken,openModal:open,onNotice:status,onConfirmed:()=>refresh().catch(()=>{}),confirm:msg=>window.confirm((test?'TEST ONLY · ':'')+msg)});
const stock=installProductionStockUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,getIdToken,openModal:open,onNotice:status,onConfirmed:(_events,command)=>refreshStockAfterConfirmation(command)});
let stockSupplier='ALL',renderStockCurrent=()=>{},applyScopedStock=null,refreshQueue=Promise.resolve(),stockSnapshotPartial=false;
const stockStaleProducts=new Set();
const stockFreshness=add(by('stockTab'),'p'),productStockFreshness=add(by('productsTab'),'p');
for(const notice of [stockFreshness,productStockFreshness]){notice.hidden=true;notice.setAttribute('role','status');notice.style.cssText='padding:9px;border:1px solid #806543;color:#f0d29b;border-radius:8px';}
by('stockTab').prepend(stockFreshness);by('productsTab').prepend(productStockFreshness);
function stockFreshnessNotice(text){for(const notice of [stockFreshness,productStockFreshness]){notice.textContent=text;notice.hidden=!text;}}
function queueOwnerRefresh(job){const e=epoch,t=token;const next=refreshQueue.catch(()=>{}).then(()=>e===epoch&&t===token&&t?job(e,t):undefined);refreshQueue=next.catch(()=>{});return next;}
function invalidateStockDisplay(productId){stockSnapshotPartial=true;if(productId)stockStaleProducts.add(productId);else if(!stockStaleProducts.size)stockStaleProducts.add('*');activate.disabled=true;if(!recountBox.hidden)recountText.textContent='Stock သိမ်းပြီးဖြစ်ပါသည်။ အမှန်စာရင်းကို Refresh ဖြင့် ပြန်စစ်ပါ။';stockFreshnessNotice('Stock သိမ်းပြီးပါပြီ။ ပြသထားသော စာရင်းကို ပြန်ဖတ်ရန် Refresh နှိပ်ပါ။');products.markStockUnconfirmed?.();for(const id of ['summaryStockIn','summaryStockSold','summaryStockDamaged','summaryStockLeft','summaryStockLow'])by(id).textContent='—';renderStockCurrent();}
const workbookCounts=(!test&&dedicated)?mountWorkbookCountUi({target:window,doc:document,root:by('stockTab'),storage:localStorage,locks:navigator.locks,send:rawCall,isReady:()=>adminReady&&verifiedOwner&&!!token,onStale:()=>invalidateStockDisplay(null),onVerified:()=>{activate.disabled=true;status('Stock ဖိုင် သိမ်းပြီးပြီ။ အရောင်အသစ်နှင့် Checkout ကို မပြောင်းထားပါ။');}}):null;
function refreshStockAfterConfirmation(command){
 return queueOwnerRefresh(async(e,t)=>{
  const ids=command?.type==='count'&&Array.isArray(command.rows)?[...new Set(command.rows.map(x=>x.productId))]:['adjust','verified_conversion'].includes(command?.type)?[command.productId]:[];
  if(ids.length!==1||typeof ids[0]!=='string'||!ids[0]||!applyScopedStock){invalidateStockDisplay(ids.length===1?ids[0]:null);return false;}
  const productId=ids[0];try{const r=await call({type:'inventory_product_view',productId});if(e!==epoch||t!==token)return false;if(!applyScopedStock?.(productId,r))throw Error('scoped_stock_unconfirmed');return true;}
  catch{if(e===epoch&&t===token)invalidateStockDisplay(productId);return false;}
 });
}

const products=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:rawCall,onNotice:status,onConfirmed:r=>(r?.variantTopology===true||r?.variantTopologyGeneral===true)?refreshStockAfterConfirmation({type:'verified_conversion',productId:r.productId}):refresh(),onStock:(id,options={})=>window.openStockAdjustmentModal(id,undefined,options),onStockFilter:v=>{stockSupplier=v;renderStockCurrent();}});
const ownerChat=installPrivateChatUi({target:window,doc:document,role:'owner',getIdToken,storage:localStorage,locks:navigator.locks,onNotice:status});
function tab(id){for(const e of by('adminModal').querySelectorAll('.admin-tab,.admin-tab-content')){e.hidden=e.id!==id;e.style.display=e.id===id?'block':'none';e.classList.toggle('active',e.id===id);}for(const e of by('adminModal').querySelectorAll('.admin-nav-btn')){const active=e.dataset.qaTab===id;e.classList.toggle('active',active);if(active)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');}const selection=by('ownerMobileSection');if(selection)selection.value=id;const box=by('adminModal').querySelector('.admin-modal-content');if(box)box.scrollTop=0;if(id==='ordersTab'&&adminReady)void notifications.refresh();}
for(const [label,id] of [['Items & Products','productsTab'],['Stock Inventory','stockTab'],['Orders & COD','ordersTab'],['Customers','customersTab'],['VIP Members','membersTab'],['Sales Analytics','analyticsTab'],['Ledger & COD','proOpsTab'],['Discounts & VIP','discountsTab'],['News & Sliders','newsTab'],['သတင်းနှင့် ဗဟုသုတ','articleTab'],['Settings & Logistics','logisticsTab'],['Live Chat (Inbox)','liveChatAdminTab']]){const b=[...by('adminModal').querySelectorAll('.admin-nav-btn')].find(x=>x.textContent.trim().includes(label));if(b){b.disabled=false;b.removeAttribute('aria-disabled');b.dataset.qaTab=id;b.onclick=()=>{if(adminReady){tab(id);if(id==='liveChatAdminTab')ownerChat.open();if(id==='stockTab')refreshStockPolicy().catch(()=>status('Stock Settings အတည်မပြုနိုင်သေးပါ။'));if(id==='proOpsTab')refreshLedger().catch(()=>logout());if(id==='logisticsTab')refreshLogistics().catch(()=>status('Settings ကို အတည်မပြုနိုင်သေးပါ။'));if(id==='discountsTab')refreshDiscounts().catch(()=>status('Discounts ကို အတည်မပြုနိုင်သေးပါ။'));if(id==='articleTab')refreshArticles().catch(()=>status('ဆောင်းပါးစာရင်း အတည်မပြုနိုင်သေးပါ။'));if(id==='newsTab')refreshBanners().catch(()=>status('သတင်းစာတန်း အတည်မပြုနိုင်သေးပါ။'));}};}}
// Native mobile section picker keeps every verified Admin tab discoverable.
const desktopNav=by('adminModal').querySelector('.admin-nav');
// Original HTML accidentally nests Ledger within Logistics. Move the
// verified ledger panel out before Logistics hides its unsupported children.
const ledgerTab=by('proOpsTab');
if(ledgerTab){ledgerTab.classList.add('admin-tab');by('adminModal').querySelector('.admin-modal-content').append(ledgerTab);const refresh=[...ledgerTab.querySelectorAll('button')].find(b=>b.textContent.includes('Refresh'));if(refresh){refresh.disabled=false;refresh.removeAttribute('aria-disabled');refresh.onclick=()=>{if(adminReady)refreshLedger().catch(()=>status('Ledger အတည်မပြုနိုင်သေးပါ။'));};}}

const mobileNav=document.createElement('div');mobileNav.id='ownerMobileNav';
const mobileLabel=add(mobileNav,'label','စီမံခန့်ခွဲမည့် အပိုင်း');mobileLabel.htmlFor='ownerMobileSection';
const mobileSelect=add(mobileNav,'select');mobileSelect.id='ownerMobileSection';mobileSelect.setAttribute('aria-label','Admin အပိုင်း ရွေးမည်');
for(const control of desktopNav.querySelectorAll('.admin-nav-btn')){if(!control.dataset.qaTab||control.disabled)continue;const choice=add(mobileSelect,'option',control.textContent.trim());choice.value=control.dataset.qaTab;}
mobileSelect.onchange=()=>{if(adminReady)[...desktopNav.querySelectorAll('.admin-nav-btn')].find(x=>x.dataset.qaTab===mobileSelect.value&&!x.disabled)?.click();};
const mobileClose=btn(mobileNav,'ပိတ်မည်',()=>close('adminModal'));mobileClose.id='ownerMobileClose';mobileClose.setAttribute('aria-label','Admin မီနူး ပိတ်မည်');
desktopNav.after(mobileNav);
const feedback=document.createElement('p');feedback.id='ownerInlineStatus';feedback.hidden=true;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');mobileNav.after(feedback);
// Keep existing controls and source order; enhance only presentation of actual data tables.
const ownerContent=by('adminModal').querySelector('.admin-modal-content');
const ownerHeading=ownerContent.querySelector(':scope > div:has(>h3)');
const ownerClose=ownerContent.querySelector(':scope > .modal-close');
const ownerHeader=document.createElement('header');ownerHeader.className='tlm-owner-header';
ownerContent.prepend(ownerHeader);
if(ownerHeading){ownerHeading.classList.add('tlm-owner-heading');const title=ownerHeading.querySelector('h3');if(title){const subtitle=add(ownerHeading,'small','OWNER WORKSPACE · ADMIN');subtitle.className='tlm-owner-kicker';}ownerHeader.append(ownerHeading);}
if(ownerClose){if(dedicated)ownerClose.remove();else ownerHeader.append(ownerClose);}
if(dedicated)mobileClose.remove();
const workspaceActions=dedicated?add(ownerHeader,'div'):null;if(workspaceActions)workspaceActions.className='tlm-workspace-actions';
ownerHeader.append(desktopNav,mobileNav,feedback);
const serialNames=new Set(['စဉ်','စဥ်','No.','No','#']);
function columnKind(label){
 if(serialNames.has(label))return 'serial';
 if(/^(ပုံ|ဓာတ်ပုံ)$/.test(label))return 'image';
 if(/^(SKU|Order ID|Member|ဖုန်း|Member Code|မှတ်တမ်း ID)/i.test(label))return 'identifier';
 if(/^(လုပ်ဆောင်ရန်|ပြင်ရန်|Account|အသေးစိတ်)/i.test(label))return 'action';
 if(/^(COD|Stock|Wallet|Points|လက်ကျန်|အမျိုး|အရောင်းအကြိမ်|အော်ဒါဟောင်း|အော်ဒါအသစ်)$/.test(label))return 'count';
 if(/(ဈေး|စျေး|တန်ဖိုး|ငွေဝင်|ငွေထွက်|ပို့ခ|အမြတ်|အရင်း|Refund|စုစုပေါင်း|^ငွေ$)/i.test(label))return 'money';
 if(/^(ရက်စွဲ|နေ့စွဲ|သက်တမ်းကုန်ရက်|အပြီးသတ်နောက်ဆုံးရက်)$/.test(label))return 'date';
 return 'text';
}
function presentAdminTable(table){
 const rows=Array.from(table.rows);
 const header=rows.find(r=>r.cells.length>1&&Array.from(r.cells).every(c=>c.tagName==='TH'));
 if(!header)return;
 const first=header.cells[0],native=serialNames.has(first.textContent.trim()),generated=first.dataset.adminSerial==='generated';
 if(!native&&!generated){const th=document.createElement('th');th.textContent='စဉ်';th.scope='col';th.dataset.adminSerial='generated';header.prepend(th);}
 const inserted=header.cells[0].dataset.adminSerial==='generated';
 const width=header.cells.length;
 const records=[];
 for(const row of rows){
  if(row===header||!row.cells.length||row.cells[0].tagName!=='TD')continue;
  if(row.cells.length===1&&row.cells[0].colSpan>1){if(inserted&&row.cells[0].colSpan===width-1){row.cells[0].colSpan=width;}continue;}
  if(inserted&&row.cells.length===width-1){const td=document.createElement('td');td.dataset.adminSerial='generated';row.prepend(td);}
  if(row.cells.length===width)records.push(row);
 }
 const kinds=Array.from(header.cells,c=>columnKind(c.textContent.trim()));
 for(const [i,cell] of Array.from(header.cells).entries()){cell.dataset.adminColumn=kinds[i];cell.scope='col';}
 for(const [i,row] of records.entries()){
  const c=row.cells[0];const prefix=!inserted&&c.textContent.trim().startsWith('#')?'#':'';
  const n=prefix+String(records.length-i);if(c.textContent!==n)c.textContent=n;
  for(const [j,cell] of Array.from(row.cells).entries())cell.dataset.adminColumn=kinds[j];
 }
 table.classList.add('tlm-record-table');
 table.dataset.adminColumns=String(width);
 const wrap=table.closest('.tlm-deli-list,.tlm-owner-table-scroll');
 if(wrap){wrap.classList.toggle('tlm-record-scroll',true);wrap.classList.toggle('tlm-long-list',records.length>12);}
}
const wrapAdminTables=()=>{for(const table of by('adminModal').querySelectorAll('.admin-tab table')){if(table.classList.contains('tlm-orders-table'))continue;if(!table.closest('.tlm-deli-list,.tlm-owner-table-scroll')){const parent=table.parentElement;if(!parent)continue;const frame=document.createElement('div');frame.className='tlm-owner-table-scroll';frame.tabIndex=0;frame.setAttribute('role','region');frame.setAttribute('aria-label','စာရင်းဇယား — ဘေးတိုက် ရွှေ့ကြည့်နိုင်သည်');table.before(frame);frame.append(table);}presentAdminTable(table);}};
const explainDisabled=()=>{for(const b of by('adminModal').querySelectorAll('button[disabled][aria-disabled=true]'))if(!b.title)b.title='စနစ်သစ်နှင့် အတည်ပြုချိတ်ဆက်ပြီးမှ အသုံးပြုနိုင်ပါမည်။';};explainDisabled();
const tableObserver=new MutationObserver(wrapAdminTables);tableObserver.observe(by('adminModal'),{childList:true,subtree:true});wrapAdminTables();
// Owner-only design system. Deliberately scoped to the existing admin UI;
// no hidden/disabled controls are re-enabled and no shopper styles change.
const luxuryStyle=document.createElement('style');luxuryStyle.id='ownerLuxuryStyle';
luxuryStyle.textContent=`
#originalOwnerLogin{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#originalOwnerLogin[hidden]{display:none!important}
#originalOwnerLogin input{min-height:44px;padding:10px 12px;border-radius:9px;border:1px solid #59495d;background:#201a2d;color:#f5eef9;font:inherit;box-sizing:border-box}
#originalOwnerLogin input::placeholder{color:#bfb2ce}
#originalOwnerLogin button{min-height:44px;border-radius:9px;background:#d8b76f;color:#21172b;font-weight:700;padding:10px 16px}
#originalOwnerLogin button:disabled{opacity:.65;cursor:wait}
#originalOwnerStatus{display:block;margin-top:6px;line-height:1.6}
@media(max-width:600px){#originalOwnerLogin{display:grid;grid-template-columns:1fr;gap:8px}#originalOwnerLogin input,#originalOwnerLogin button{width:100%;min-width:0}}
body:has(#adminModal.active,#adminOrderDetailModal.active,#orderEditModal.active,#stockAdjustmentModal.active) #qa-original-marker{visibility:hidden!important;pointer-events:none!important}
#adminModal{--a-bg:#171323;--a-card:#211b31;--a-line:#50435a;--a-gold:#eacb83;--a-text:#f5eef9;--a-muted:#c4b9d0;color-scheme:dark}
#adminModal .admin-modal-content{background:linear-gradient(145deg,#21182e 0%,#171323 55%,#151422 100%);border:1px solid #77623e;border-radius:22px;box-shadow:0 25px 75px #0008;padding:clamp(12px,2vw,24px)}
#adminModal .admin-nav{gap:6px;padding:6px 0 10px;border-bottom:1px solid #5e4c39;scrollbar-color:#9b8255 #211b31}
#adminModal .admin-nav-btn{white-space:nowrap;border:1px solid transparent;border-radius:11px;color:var(--a-muted);padding:12px 14px;min-height:44px;transition:background .15s,border-color .15s}
#adminModal .admin-nav-btn.active{background:linear-gradient(135deg,#e8c987,#bb9454);color:#211424!important;border-color:#f0d39a;box-shadow:0 4px 16px #d6ae5540;font-weight:700}
#adminModal .admin-nav-btn:not(.active):not(:disabled):hover{border-color:#796344;background:#30243e}
#adminModal :is(h3,h4){color:var(--a-gold);line-height:1.6;letter-spacing:.01em}
#adminModal .admin-tab :is(input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),select,textarea){box-sizing:border-box;background:#201a2d;color:var(--a-text);border:1px solid #51465e;border-radius:10px;padding:10px 12px;font:inherit;min-height:44px;max-width:100%;outline-offset:2px}
#adminModal .admin-tab :is(input,select,textarea):focus-visible{outline:2px solid #eacb83}
#adminModal .admin-tab :is(input[type=checkbox],input[type=radio]){accent-color:#dbb66e;width:19px;height:19px;vertical-align:middle;flex-shrink:0}
#adminModal .admin-tab :is(input,textarea)::placeholder{color:#aa9db7}
#adminModal .admin-tab button:not([class]):not([hidden]){color:#f4e6cc;background:#33283e;border:1px solid #806a49;border-radius:10px;padding:9px 13px;min-height:40px;font:inherit;cursor:pointer}
#adminModal .admin-tab button:disabled{opacity:.55;cursor:not-allowed}
#adminModal .admin-tab table{border-collapse:separate;border-spacing:0;width:100%;font-variant-numeric:tabular-nums}
#adminModal .admin-tab th{background:#2b233c;color:#eacb83;font-weight:650;text-align:start;padding:12px 9px;border-block-end:1px solid #806a49}
#adminModal .admin-tab td{padding:10px 9px;border-block-end:1px solid #51435866;vertical-align:middle;overflow-wrap:anywhere}
#adminModal .admin-tab tbody tr:nth-child(even){background:#ffffff04}
#adminModal .admin-tab tbody tr:hover{background:#eacb8310}
#adminModal label:has(>textarea[id^=safeProduct]){display:block;color:var(--a-muted);font-size:.88rem;margin:8px 0}
#adminModal textarea[id^=safeProduct]{display:block;width:100%;margin-top:6px;min-height:76px;resize:vertical}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:16px;background:#1c1729;border:1px solid #594761;border-radius:16px;min-width:0}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings)>:not(label){grid-column:1/-1;min-width:0}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings) label{display:flex;flex-direction:column;gap:7px;font-size:.88rem;color:var(--a-muted);min-width:0;line-height:1.7}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings) label:has(>input[type=checkbox]){flex-direction:row;align-items:center;background:#2a2238;border-radius:9px;padding:12px}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings)>button{justify-self:start;background:linear-gradient(135deg,#e6c585,#bc9455);color:#241a23;font-weight:700;border:1px solid #f0d29b;border-radius:11px;padding:12px 16px;min-height:44px}
#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings) h4{margin:8px 0 0;padding:12px 0 5px;border-bottom:1px solid #54445c}
#adminModal .tlm-deli-card{display:grid;gap:10px;padding:14px;background:#241d32;border:1px solid #62516c;border-radius:14px;min-width:0}
#adminModal .tlm-deli-card h5{margin:0;color:#efcf8c;font-size:1rem}
#adminModal .tlm-deli-card p{margin:0;color:#d6cbe0;line-height:1.7}
#adminModal .tlm-deli-list{max-height:390px;overflow:auto;overscroll-behavior:contain;border:1px solid #50435a;border-radius:10px}
#adminModal .tlm-deli-list table{min-width:420px}
#adminModal .tlm-deli-list th{position:sticky;top:0;z-index:1}
#adminModal .tlm-deli-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:10px}
#adminModal .tlm-deli-filter-row{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr)) auto auto auto;gap:6px;align-items:center;padding:8px;background:#251e32;border-radius:10px;margin-bottom:7px}
#adminModal .tlm-deli-filter-row input{width:100%;min-width:0}
#adminModal .tlm-deli-list button{white-space:nowrap}
@media print{body.tlm-print-stock-only *{visibility:hidden!important}body.tlm-print-stock-only #adminStockTableContainer,body.tlm-print-stock-only #adminStockTableContainer *{visibility:visible!important;color:#000!important;background:#fff!important}body.tlm-print-stock-only #adminStockTableContainer{position:absolute!important;left:0;top:0;width:100%!important;max-width:none!important;overflow:visible!important}body.tlm-print-stock-only #adminStockTableContainer table{min-width:0!important;width:100%!important}body.tlm-print-stock-only #adminStockTableContainer button,body.tlm-print-stock-only #adminStockTableContainer img{display:none!important}}

#adminModal .tlm-work-tools{display:flex;flex-direction:column;gap:10px;padding:12px;background:#221a31;border:1px solid #66513e;border-radius:12px}
#adminModal .tlm-work-chips{display:flex;gap:6px;flex-wrap:wrap}
#adminModal .tlm-work-chips button[aria-pressed=true]{background:#e1bc74;color:#211727;border:1px solid #f3d8a1;font-weight:bold}
#adminModal .tlm-work-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px;align-items:end}
#adminModal .tlm-work-fields label{display:grid;gap:4px;font-size:.78rem;color:#c4b9d0;min-width:0}
#adminModal .tlm-work-fields :is(input,select){width:100%;min-width:0}
#adminModal .tlm-work-stat{display:grid;gap:6px;background:#1c1729;border:1px solid #594761;border-radius:10px;padding:10px;color:#f0e7f7;overflow-wrap:anywhere}
#adminModal .tlm-work-stat strong{color:#eacb83;font-size:1rem}
#adminModal .tlm-work-stat small{font-size:.76rem;color:#c4b9d0}
#adminModal .tlm-work-profile{background:#261d35;border:1px solid #806543;border-radius:14px;padding:14px;margin:12px 0;display:grid;gap:10px;min-width:0}
#adminModal .tlm-work-profile h4{margin:0;color:#eacb83}
#adminModal .tlm-work-profile button{justify-self:start}
#adminModal .tlm-work-status{display:inline-block;padding:4px 8px;border-radius:8px;background:#48381f;color:#f6d992;border:1px solid #967849;font-size:.76rem}
#adminModal .tlm-work-status[data-state=settled]{background:#183b34;color:#b7f5d7;border-color:#3a806b}
#adminModal .tlm-work-status:is([data-state=review],[data-state=returned]){background:#472531;color:#ffc8c8;border-color:#95565e}
#adminModal .tlm-work-actions button{white-space:normal;margin:3px;min-width:105px}
#adminModal #adminOrdersContainer td small,#adminModal #adminCustomerContainer td small{display:block;color:#c4b9d0}
@media(max-width:600px){#adminModal .tlm-work-tools{padding:8px}#adminModal .tlm-work-chips button{padding:7px 9px;font-size:.78rem}#adminModal .tlm-work-fields{grid-template-columns:repeat(2,minmax(0,1fr))}#adminModal .tlm-work-stat{padding:8px}#adminModal .tlm-work-profile{padding:10px}}
#ownerMobileNav{display:none}
#ownerInlineStatus{margin:4px 0 8px;padding:9px 12px;border:1px solid #6e5b42;border-radius:11px;color:#eacb83;background:#251e30;overflow-wrap:anywhere;font-size:.85rem}
#ownerInlineStatus[hidden]{display:none!important}
#adminModal .tlm-owner-table-scroll{min-width:0;max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain;border-radius:10px;scrollbar-color:#9b8255 #211b31}
#adminModal .tlm-owner-table-scroll:focus-visible{outline:2px solid #eacb83}
#adminModal .tlm-news-card{padding:14px;min-width:0;background:#241d32;border:1px solid #68536a;border-radius:14px;display:grid;gap:9px}
#adminModal .tlm-news-card h5{color:#eacb83;font-size:1rem;margin:0;overflow-wrap:anywhere}
#adminModal .tlm-news-card p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;color:#f0e4f6}
#adminModal .tlm-news-card img{max-width:100%;max-height:220px;object-fit:contain;border-radius:10px}
#adminModal .tlm-news-card button{min-height:44px}
@media(max-width:768px){
 #adminModal .admin-modal-content{width:calc(100vw - 12px)!important;max-height:calc(100dvh - 12px)!important;padding:12px!important;overscroll-behavior:contain}
 #adminModal .admin-nav{display:none!important}
 #ownerMobileNav{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:end;padding:9px;background:#21182f;border:1px solid #806543;border-radius:12px;box-shadow:0 6px 20px #0006}
 #ownerMobileNav label{grid-column:1/-1;font-size:.78rem;color:#eacb83}
 #ownerMobileSection{width:100%;min-width:0;min-height:46px;background:#1a1426;color:#f5eef9;border:1px solid #846a48;border-radius:9px;padding:9px;font-size:16px}
 #ownerMobileClose{min-height:46px;min-width:72px;color:#eed9ae;border:1px solid #846a48;border-radius:9px}
 #ownerInlineStatus{position:sticky;top:88px;z-index:4;background:#271e30}
 #adminModal .admin-tab{min-width:0}
 #adminModal .admin-tab :is(input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),select,textarea){font-size:16px!important;min-width:0;max-width:100%;min-height:44px}
 #adminModal .admin-tab button:not([hidden]){min-height:44px;max-width:100%;touch-action:manipulation}
 #adminModal .admin-tab button:focus-visible,#ownerMobileSection:focus-visible{outline:2px solid #eacb83}
 #adminModal .admin-tab .tlm-owner-table-scroll table{display:table;min-width:560px;width:100%;font-size:14px}
 #adminModal .admin-tab .tlm-owner-table-scroll th,#adminModal .admin-tab .tlm-owner-table-scroll td{padding:12px 10px;overflow-wrap:normal}
 #adminModal .admin-tab .tlm-owner-table-scroll td:first-child{min-width:85px}
 #adminModal .admin-tab div[style*="grid-template-columns"]{grid-template-columns:minmax(0,1fr)!important;min-width:0}
 #adminModal :is(#productForm,#adminChatConversationPane,#adminChatSessionsListContainer){min-width:0;max-width:100%}
 #adminModal #productForm label{overflow-wrap:anywhere}
 #adminModal #liveChatAdminTab>div:has(>#adminChatSessionsListContainer){height:auto!important;grid-template-columns:minmax(0,1fr)!important}
 #adminModal #adminChatSessionsListContainer{max-height:200px;min-height:64px;overscroll-behavior:contain}
 #adminModal #adminChatConversationPane{min-height:360px;height:52dvh;max-height:520px}
 #adminModal #adminActiveChatMessages{min-height:0}
 #adminModal #btnAdminSendChat{min-height:44px}
 #adminModal #adminChatReplyInput{font-size:16px!important;min-width:0}
}

@media(max-width:600px){
 #adminModal .admin-modal-content{padding:12px;border-radius:16px}
 #adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings){grid-template-columns:1fr;padding:11px}
 #adminModal .admin-tab table{display:block;overflow-x:auto}
 #adminModal .tlm-deli-list table{display:table}
 #adminModal .tlm-deli-filter-row{grid-template-columns:repeat(3,minmax(0,1fr))}
 #adminModal .tlm-deli-filter-row input:first-child{grid-column:1/-1}
 #adminModal .tlm-deli-filter-row input:nth-child(2),#adminModal .tlm-deli-filter-row input:nth-child(3){grid-column:span 1}
}

/* Admin v2: calm charcoal panels, champagne accent, legible numeric columns.
   These rules are screen-only and never change receipt/stock print output. */
@media screen{
 #adminModal{--a-bg:#101521;--a-card:#192131;--a-line:#334153;--a-gold:#e5c78e;--a-text:#f3f5f8;--a-muted:#b6c1cf;align-items:center}
 #adminModal .admin-modal-content{width:calc(100vw - 38px)!important;max-width:1600px!important;max-height:calc(100dvh - 36px)!important;background:#101521;border:1px solid #3a4554;border-radius:24px;padding:20px 24px!important;box-shadow:0 30px 105px #000a;overflow-x:hidden;scroll-padding-top:150px}
 #adminModal :is(.admin-modal-content,.admin-tab,button,input,select,textarea,th,td,p,h3,h4,h5,small,span,label,strong){font-family:"TLM Myanmar",system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
 #adminModal .admin-modal-content{font-size:14px;line-height:1.65;color:var(--a-text)}
 #adminModal .tlm-owner-header{position:sticky;top:0;z-index:14;background:#101521;display:flex;flex-direction:column;gap:8px;padding:4px 0 10px;margin:0 0 18px;border-bottom:1px solid #354052;box-shadow:0 8px 14px #101521aa}
 #adminModal .tlm-owner-header::before{content:"";position:absolute;top:-20px;left:-24px;right:-24px;height:20px;background:#101521;pointer-events:none}
 #adminModal .tlm-owner-heading{min-height:48px!important;display:flex!important;flex-direction:column;align-items:flex-start!important;justify-content:center;gap:0!important;padding-right:60px;margin-bottom:0!important}
 #adminModal .tlm-owner-heading>i{display:none}
 #adminModal .tlm-owner-heading h3{color:#f1d6a3!important;font-size:clamp(17px,1.25vw,22px)!important;font-weight:700;line-height:1.5}
 #adminModal .tlm-owner-kicker{font-size:10px;font-weight:700;letter-spacing:.15em;color:#8b9aaf}
 #adminModal .tlm-owner-header>.modal-close{position:absolute!important;top:4px!important;right:0!important;z-index:16;background:#212c3d!important;color:#e5c78e!important;border:1px solid #47566a!important;box-shadow:none!important;border-radius:12px!important;width:44px!important;height:44px!important}
 #adminModal .admin-nav{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;padding:0;border:0;margin:0;overflow:visible}
 #adminModal .admin-nav-btn{display:flex;justify-content:center;align-items:center;font-size:12px!important;white-space:normal!important;line-height:1.45;min-width:0;min-height:40px;padding:8px!important;background:#192131;color:#c4cfdd!important;border:1px solid #2c394c;border-radius:10px;font-weight:600}
 #adminModal .admin-nav-btn.active{background:linear-gradient(135deg,#eed6a4,#cda86f)!important;color:#1c2330!important;border-color:#f1d6a3;box-shadow:0 4px 14px #d5b77c25}
 #adminModal .admin-nav-btn:disabled{opacity:.48;cursor:not-allowed}
 #adminModal .admin-tab{color:var(--a-text);min-width:0}
 #adminModal .admin-tab :is(h3,h4,h5){color:#e7ca98!important;font-weight:650;line-height:1.65;margin-block:10px 8px}
 #adminModal .admin-tab :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),textarea,select){background:#182131!important;border:1px solid #3c4b60!important;color:var(--a-text)!important;border-radius:10px!important;font-size:14px;line-height:1.6;min-height:44px}
 #adminModal .admin-tab :is(input,textarea)::placeholder{color:#a5b1c3}
 #adminModal .admin-tab button{font-size:13px;line-height:1.5;border-radius:9px!important;font-weight:600;min-height:38px}
 #adminModal .admin-tab button:focus-visible{outline:2px solid #e8c88d;outline-offset:2px}
 #adminModal .admin-tab .btn-secondary{background:#212c3d;border:1px solid #47566a;color:#e4ebf4;box-shadow:none}
 #adminModal .admin-tab .btn-secondary:not(:disabled):hover{background:#32425a;border-color:#dabe87}
 #adminModal .admin-tab button[aria-pressed=true]{background:#e2c48c!important;color:#172031!important;border-color:#efd7a5!important}
 #adminModal .admin-tab .tlm-work-tools,#adminModal .admin-tab .tlm-work-profile,#adminModal .admin-tab .tlm-work-stat,#adminModal .admin-tab .tlm-deli-card,#adminModal .admin-tab .tlm-news-card,#adminModal :is(#verifiedLogisticsSettings,#verifiedDiscountSettings,#verifiedBannerSettings,#verifiedArticleSettings){background:#192131;border:1px solid #354155;border-radius:14px;box-shadow:0 7px 24px #080e1720}
 #adminModal h5[data-admin-card-number]::before{content:attr(data-admin-card-number);display:inline-block;padding:2px 7px;margin-right:8px;border-radius:7px;background:#283449;color:#efd6a6;font-variant-numeric:tabular-nums;font-size:12px;white-space:nowrap}
 #adminModal .admin-tab .tlm-work-profile{padding:clamp(12px,1.7vw,22px);gap:12px;scroll-margin-top:155px}
 #adminModal .admin-tab .tlm-work-status{white-space:nowrap;font-size:12px;line-height:1.45;padding:5px 10px;border-radius:999px}
 #adminModal .admin-tab .tlm-work-fields label{color:#b6c1cf;font-size:13px;gap:6px}
 #adminModal .admin-tab .tlm-record-scroll{overflow:auto;max-width:100%;border:1px solid #354155;border-radius:12px;background:#151e2c;scrollbar-color:#5c6b7e #121b2a;overscroll-behavior:contain}
 #adminModal .admin-tab .tlm-record-scroll.tlm-long-list{max-height:min(62dvh,620px)}
 #adminModal .admin-tab table.tlm-record-table{display:table!important;table-layout:auto!important;width:100%!important;min-width:max(100%,650px)!important;overflow:visible!important;border-spacing:0!important;border-collapse:separate!important;font-size:14px!important;color:var(--a-text)}
 #adminModal .admin-tab table.tlm-record-table[data-admin-columns="3"]{min-width: min(100%,440px)!important}
 #adminModal .admin-tab table.tlm-record-table th,#adminModal .admin-tab table.tlm-record-table td{box-sizing:border-box;font-size:14px!important;line-height:1.65!important;padding:10px 12px!important;overflow-wrap:normal!important;word-break:normal!important;vertical-align:middle;text-align:start;border-bottom:1px solid #303b4d!important;white-space:normal}
 #adminModal .admin-tab table.tlm-record-table th{position:sticky;top:0;z-index:2;background:#263247!important;color:#e5c78e!important;font-weight:650;line-height:1.55!important}
 #adminModal .admin-tab table.tlm-record-table td{background:#192232;transition:background .12s}
 #adminModal .admin-tab table.tlm-record-table tr:nth-child(even) td{background:#1c2637}
 #adminModal .admin-tab table.tlm-record-table tr:hover td{background:#253247}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=serial]{width:64px!important;min-width:64px!important;max-width:82px!important;text-align:center!important;white-space:nowrap!important;overflow-wrap:normal!important;word-break:keep-all!important;font-variant-numeric:tabular-nums;letter-spacing:0!important;color:#e8cca0!important;font-weight:650}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=image]{width:70px;min-width:60px;text-align:center}
 #adminModal .admin-tab table.tlm-record-table td[data-admin-column=image] img{width:47px!important;height:47px!important;object-fit:cover;border:1px solid #46576b;border-radius:8px!important;background:#fff}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=identifier]{min-width:112px;white-space:nowrap!important;word-break:normal!important;overflow-wrap:normal!important;font-variant-numeric:tabular-nums}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=money]{min-width:108px;white-space:nowrap!important;word-break:normal!important;overflow-wrap:normal!important;text-align:right!important;font-variant-numeric:tabular-nums}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=count]{min-width:74px;text-align:center!important;white-space:nowrap!important;font-variant-numeric:tabular-nums}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=date]{min-width:115px;white-space:nowrap!important;font-variant-numeric:tabular-nums}
 #adminModal .admin-tab table.tlm-record-table :is(th,td)[data-admin-column=action]{min-width:132px;white-space:nowrap!important}
 #adminModal .admin-tab table.tlm-record-table td[data-admin-column=action] button{white-space:nowrap!important;font-size:12px!important;min-width:max-content!important;min-height:38px!important;padding:7px 10px!important;margin:2px!important}
 #adminModal .admin-tab table.tlm-record-table td[data-admin-column=text]{min-width:125px;max-width:540px;overflow-wrap:anywhere!important}
 #adminModal .admin-tab table.tlm-record-table td small{font-size:11.5px!important;line-height:1.6!important;color:#aebbd0}
 #adminModal #adminProductTableContainer table.tlm-record-table{min-width:1040px!important}
 #adminModal #adminProductTableContainer table.tlm-record-table td:nth-child(4){min-width:240px}
 #adminModal #adminStockTableContainer table.tlm-record-table{min-width:920px!important}
 #adminModal #adminOrdersContainer table.tlm-record-table:not(.tlm-orders-table){min-width:1030px!important}
 #adminModal #adminCustomerContainer table.tlm-record-table{min-width:840px!important}
 #adminModal #verifiedDeliveryDirectory table.tlm-record-table{min-width:850px!important}
 #adminModal .tlm-deli-list table.tlm-record-table td:nth-child(5){white-space:nowrap!important}
 #adminModal [data-history-detail].tlm-work-profile{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #adminModal [data-history-detail]>h4{align-self:center;margin:0!important}
 #adminModal [data-history-detail]>button{justify-self:end;align-self:center}
 #adminModal [data-history-detail]>p{background:#141d2b;border:1px solid #303e52;border-radius:10px;padding:10px 13px;margin:0!important;min-width:0;overflow-wrap:anywhere}
 #adminModal [data-history-detail]>.tlm-work-stat{grid-column:1/-1;padding:16px;gap:12px}
 #adminModal [data-history-detail]>.tlm-work-stat label{display:flex;flex-direction:column;gap:6px;line-height:1.7;color:#c6d0dc}
 #adminModal [data-history-detail]>.tlm-work-stat label:has(input[type=checkbox]){flex-direction:row;align-items:center;padding:10px;background:#222e41;border-radius:9px}
 #adminModal [data-history-detail]>.tlm-work-stat :is(select,textarea){width:100%;max-width:100%;min-width:0}
 #adminModal [data-history-detail]>.tlm-work-stat textarea{min-height:100px;resize:vertical}
 #ownerInlineStatus{position:static!important;margin:0;font-size:13px;color:#e8cb9a;background:#263042;border:1px solid #536076}
 @media(max-width:1100px) and (min-width:769px){#adminModal .admin-nav{grid-template-columns:repeat(5,minmax(0,1fr))}}
 @media(max-width:768px){
  #adminModal .admin-modal-content{width:calc(100vw - 12px)!important;max-width:100%!important;max-height:calc(100dvh - 12px)!important;padding:11px!important;border-radius:16px!important;scroll-padding-top:130px}
  #adminModal .tlm-owner-header{gap:4px;padding:0 0 8px;margin-bottom:12px}
  #adminModal .tlm-owner-header::before{top:-11px;left:-11px;right:-11px;height:11px}
  #adminModal .tlm-owner-heading{min-height:35px!important;padding-right:0}
  #adminModal .tlm-owner-heading h3{font-size:17px!important}
  #adminModal .tlm-owner-kicker{font-size:9px}
  #adminModal .tlm-owner-header>.modal-close{display:none!important}
  #ownerMobileNav{position:static;display:grid!important;box-shadow:none;background:#192131;border:1px solid #344255;padding:7px}
  #ownerMobileSection,#ownerMobileClose{background:#202c3e;color:#f5e5c0;border-color:#47566a}
  #adminModal .admin-tab button{min-height:44px}
  #adminModal .admin-tab table.tlm-record-table th,#adminModal .admin-tab table.tlm-record-table td{padding:9px 10px!important;font-size:13px!important}
  #adminModal .admin-tab .tlm-record-scroll.tlm-long-list{max-height:54dvh}
  #adminModal [data-history-detail].tlm-work-profile{grid-template-columns:minmax(0,1fr)}
  #adminModal [data-history-detail]>button{justify-self:start}
  #adminModal [data-history-detail]>.tlm-work-stat{padding:12px}
  #adminModal [data-history-detail]>.tlm-work-stat label{font-size:14px}
 }
}
@media print{#adminModal .tlm-record-scroll,#adminModal .tlm-long-list{max-height:none!important;overflow:visible!important}}

@media screen{
 body.tlm-admin-shell #adminModal.active{position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;max-height:none!important;padding:0!important;display:flex!important;align-items:stretch!important;justify-content:stretch!important;background:#101521!important}
 body.tlm-admin-shell #adminModal .admin-modal-content{width:100%!important;max-width:none!important;height:100dvh!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:clamp(12px,2vw,26px)!important;overflow-y:auto!important}
 body.tlm-admin-shell #adminModal .tlm-owner-header{position:sticky;top:0;z-index:14;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 16px}
 body.tlm-admin-shell #adminModal .tlm-owner-heading{padding-right:0!important;min-width:0}
 body.tlm-admin-shell #adminModal .tlm-owner-header>.admin-nav,body.tlm-admin-shell #adminModal .tlm-owner-header>#ownerMobileNav,body.tlm-admin-shell #adminModal .tlm-owner-header>#ownerInlineStatus{grid-column:1/-1}
 body.tlm-admin-shell #adminModal .tlm-workspace-actions{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
 body.tlm-admin-shell #adminModal .tlm-workspace-actions button{min-height:44px;border-radius:11px;padding:9px 15px;background:#1f2b3c;color:#e8c990;border:1px solid #46556a;font-weight:600;white-space:nowrap}
 body.tlm-admin-shell #adminModal .tlm-workspace-actions button:last-child{background:#2d2731;border-color:#765c5b;color:#ffdcce}
 body.tlm-admin-shell #adminModal .tlm-workspace-actions button:disabled{opacity:.65}
 body.tlm-admin-shell #adminModal #ownerMobileNav{grid-template-columns:minmax(0,1fr)}
 @media(max-width:768px){
  body.tlm-admin-shell #adminModal .admin-modal-content{padding:11px!important}
  body.tlm-admin-shell #adminModal .tlm-owner-header{grid-template-columns:minmax(0,1fr);gap:6px}
  body.tlm-admin-shell #adminModal .tlm-workspace-actions{justify-content:flex-start}
  body.tlm-admin-shell #adminModal .tlm-workspace-actions button{min-height:40px;font-size:13px;padding:8px 12px}
 }
}
`;document.head.append(luxuryStyle);
const stockPolicyBox=by('cfgMinOrderAmount')?.closest('#stockTab > div');
const stockPolicySave=[...stockPolicyBox?.querySelectorAll('button')??[]].find(b=>b.textContent.includes('ပြင်ဆင်ချက် သိမ်းမည်'));
const stockPresetAdd=[...stockPolicyBox?.querySelectorAll('button')??[]].find(b=>b.textContent.includes('ခလုတ်တိုးမည်'));
const presetRoot=by('minOrderPresetsContainer'),presetInput=by('newMinOrderPresetInput'),stockMin=by('cfgMinOrderAmount'),stockMode=by('cfgStockOutMode');
let stockPolicyLoading=0,stockPolicyBusy=false;
const presetKey='tm_min_order_presets';function stockPresets(){try{const a=JSON.parse(localStorage.getItem(presetKey)??'[]');return Array.isArray(a)?[...new Set(a.map(Number).filter(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000))].slice(0,30):[];}catch{return [];}}
function drawPresets(){if(!presetRoot)return;presetRoot.replaceChildren();for(const amount of stockPresets())btn(presetRoot,amount.toLocaleString('en-US')+' Ks',()=>{if(adminReady&&!stockPolicyBusy)stockMin.value=String(amount);});}
async function refreshStockPolicy(){
 if(!stockPolicyBox||!stockPolicySave)return;const e=epoch,t=token,seq=++stockPolicyLoading;stockPolicySave.disabled=true;stockMin.disabled=stockMode.disabled=true;const cfg=await call({type:'logistics_view'});if(e!==epoch||t!==token||seq!==stockPolicyLoading)return;if(!Number.isSafeInteger(cfg.stock?.minOrderAmount)||!Number.isSafeInteger(cfg.stock.version))throw Error('policy_unconfirmed');
 stockMode.querySelector('option[value=show]')?.remove();stockMode.value=cfg.stock.stockOutMode;stockMin.value=String(cfg.stock.minOrderAmount);stockMin.disabled=stockMode.disabled=false;stockPolicySave.disabled=false;stockPolicySave.removeAttribute('aria-disabled');
 stockPolicySave.onclick=async()=>{if(!adminReady||stockPolicyBusy||e!==epoch||t!==token||seq!==stockPolicyLoading)return;const s=stockMin.value.trim(),n=Number(s);if(!/^\d+$/.test(s)||!Number.isSafeInteger(n)||n<0||n>100000000){status('အနည်းဆုံးမှာယူငွေ အမှန်ထည့်ပါ။');return;}if(!confirm('အနည်းဆုံး '+n.toLocaleString('en-US')+' Ks နှင့် Stock ပြသမှု ပြောင်းမည်။'))return;stockPolicyBusy=true;stockPolicySave.disabled=true;status('Settings သိမ်းနေပါသည်…');try{await call({id:'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),type:'edit_stock_policy',expectedVersion:cfg.stock.version,minOrderAmount:n,stockOutMode:stockMode.value});if(e!==epoch||t!==token)return;await refreshStockPolicy();status('Stock Settings သိမ်းပြီး အတည်ပြုပါပြီ။');}catch{if(e===epoch&&t===token){status('Stock Settings သိမ်းဆည်းမှု အတည်မပြုနိုင်ပါ။');await refreshStockPolicy().catch(()=>{});}}finally{stockPolicyBusy=false;}};
 if(stockPresetAdd){stockPresetAdd.disabled=false;stockPresetAdd.removeAttribute('aria-disabled');stockPresetAdd.onclick=()=>{if(!adminReady||stockPolicyBusy)return;const s=presetInput.value.trim(),n=Number(s);if(!/^\d+$/.test(s)||!Number.isSafeInteger(n)||n<0||n>100000000){status('ခလုတ်ပမာဏ အမှန်ထည့်ပါ။');return;}const next=[...new Set([...stockPresets(),n])];if(next.length>30){status('Preset 30 ခုအထိ ထည့်နိုင်ပါသည်။');return;}try{localStorage.setItem(presetKey,JSON.stringify(next));drawPresets();presetInput.value='';stockMin.value=String(n);status('ဒီ Browser တွင် ခလုတ် သိမ်းပြီးပါပြီ။ အနည်းဆုံးငွေ ပြောင်းရန် Save နှိပ်ပါ။');}catch{status('Preset သိမ်းမရပါ။');}};}drawPresets();
}
// Member rules use the single authoritative VIP editor; do not show stale
// legacy form defaults as if they were saved values.
const oldVipRules=by('admVipRulesBody');if(oldVipRules){oldVipRules.hidden=true;oldVipRules.style.display='none';const p=document.createElement('div');oldVipRules.before(p);add(p,'p','VIP စည်းမျဉ်းများသည် Discounts & VIP တွင် Cloud အမှန်စာရင်းဖြင့် ပြင်နိုင်ပါသည်။');btn(p,'VIP စည်းမျဉ်းများ ပြင်မည်',()=>{if(adminReady){tab('discountsTab');refreshDiscounts().catch(()=>status('VIP Settings အတည်မပြုနိုင်သေးပါ။'));}},'btn-gold');}
const memberTab=by('membersTab');if(memberTab){const cardBtns=[...memberTab.querySelectorAll('button')].filter(b=>/ကတ် ၂၀|Aprinter|A4 Sticker Sheet|Card ထုတ်မည်/.test(b.textContent));for(const b of cardBtns){b.disabled=true;b.title='Member Card အသစ်ထုတ်ခြင်းနှင့် Wallet credit အတွက် သီးခြား လုံခြုံရေးစစ်ရန် ကျန်ပါသည်။';}const banner=document.createElement('p');banner.textContent='Member Card / Sticker အသစ်ထုတ်ခြင်းကို အတည်ပြုစစ်ဆေးပြီးမှ ဖွင့်ပါမည်။ ရှိပြီးသား Member အကောင့်ချိတ်နိုင်ပါသည်။';banner.style.cssText='color:#eacb83;padding:10px;border:1px solid #62516c;border-radius:10px';memberTab.prepend(banner);}
const oldTelegram=[...by('analyticsTab').querySelectorAll('button')].find(b=>b.textContent.includes('Telegram အစီရင်ခံစာ'));if(oldTelegram){oldTelegram.textContent='Telegram သို့ပို့ရန် Report (CSV)';oldTelegram.disabled=false;oldTelegram.removeAttribute('aria-disabled');oldTelegram.onclick=()=>{if(!adminReady)return;const report=[...by('analyticsTab').querySelectorAll('button')].find(b=>b.textContent.includes('Financial Report'));if(report&&!report.disabled)report.click();else status('အရောင်း Report ပြန်စစ်ပါ။');};}
const ownerCommunity=communityPanel({getToken:()=>token,owner:true});
const groupState=add(by('liveChatAdminTab'),'p','Group Chat · Live မဖွင့်ရသေးပါ။ သီးသန့် Admin Chat ကို ပုံမှန်သုံးနိုင်ပါသည်။');groupState.id='groupChatReleaseState';by('liveChatAdminTab').prepend(groupState);
// This separately armed schema-only owner action does not turn the community ON.
const groupInstallPanel=add(by('liveChatAdminTab'),'section');groupInstallPanel.id='communityInstallPanel';groupInstallPanel.hidden=true;
groupState.after(groupInstallPanel);const groupInstallText=add(groupInstallPanel,'p');
let groupInstallOffer=null,groupInstallBusy=false;
const groupInstallAck=add(add(groupInstallPanel,'label'),'input');groupInstallAck.type='checkbox';groupInstallAck.after(document.createTextNode(' သီးခြားဇယားများသာ ထည့်မည်။ Stock၊ Order၊ Checkout မပြောင်းရန် အတည်ပြုသည်။'));
const groupInstallAction=btn(groupInstallPanel,'Group Chat သီးခြားဇယား ပြင်ဆင်မည်',async()=>{
 if(!adminReady||groupInstallBusy||!groupInstallAck.checked||groupInstallOffer?.schemaReady!==false)return;
 const approval=groupInstallOffer.approvalDigest,e=epoch,t=token;groupInstallBusy=true;groupInstallAction.disabled=true;groupInstallAck.disabled=true;
 groupInstallText.textContent='သီးခြားဇယား အတည်ပြုနေပါသည်…';
 try{const r=await call({type:'community_schema_install',approvalDigest:approval,confirmInstall:true});
  if(e!==epoch||t!==token)return;if(r.community!=='OFF'||r.checkout!=='OFF')throw Error('unconfirmed');renderGroupInstall({schemaReady:true});
 }catch{if(e!==epoch||t!==token)return;
  // Lost response: a read-only exact manifest status check, never repeat a write.
  try{const v=await call({type:'community_schema_install_status'});if(e!==epoch||t!==token)return;if(v.schemaReady===true)renderGroupInstall({schemaReady:true});else throw Error('unconfirmed');}
  catch{if(e===epoch&&t===token){groupInstallOffer=null;groupInstallAction.disabled=true;groupInstallAck.disabled=true;groupInstallText.textContent='ပြင်ဆင်မှု အတည်မပြုနိုင်သေးပါ။ ပြန်မနှိပ်ဘဲ Ryan ကို ပြောပါ။';}}
 }finally{groupInstallBusy=false;}
});groupInstallAction.disabled=true;
groupInstallAck.onchange=()=>{groupInstallAction.disabled=groupInstallBusy||groupInstallOffer?.schemaReady!==false||!groupInstallAck.checked;};
function renderGroupInstall(offer){groupInstallOffer=offer??null;groupInstallAck.checked=false;groupInstallPanel.hidden=!(offer?.schemaReady===true||offer?.schemaReady===false&&typeof offer.approvalDigest==='string'&&/^[a-f0-9]{64}$/.test(offer.approvalDigest));groupInstallAck.disabled=offer?.schemaReady!==false;groupInstallAction.disabled=true;groupInstallAck.parentElement.hidden=offer?.schemaReady===true;groupInstallAction.hidden=offer?.schemaReady===true;groupInstallText.textContent=offer?.schemaReady===true?'သီးခြား Group Chat ဇယားများ အတည်ပြုပြီးပါပြီ။ Group Chat OFF၊ Checkout OFF ဖြစ်နေဆဲပါ။':'သီးခြား Group Chat ဇယားများ ပြင်ဆင်ရန်သာ ဖြစ်ပါသည်။ Group Chat နှင့် Checkout မဖွင့်ပါ။';}

if(profile.community===true&&!test){groupState.textContent='သီးသန့် Admin Chat နှင့် Group Chat ကို သီးခြားစီ စီမံပါ။';const b=add(groupState,'button','Group Chat စီမံရန်');b.type='button';const panel=add(groupState,'section');b.onclick=()=>{if(adminReady)ownerCommunity.open(panel);};}
const oldChatRefresh=[...by('liveChatAdminTab').querySelectorAll('button')].find(b=>b.textContent.includes('စာရင်းပြန်ဆွဲမည်'));if(oldChatRefresh){oldChatRefresh.disabled=false;oldChatRefresh.removeAttribute('aria-disabled');oldChatRefresh.onclick=()=>{if(adminReady)ownerChat.open();};}
const logisticsTab=by('logisticsTab'),logisticsRoot=document.createElement('section');logisticsRoot.id='verifiedLogisticsSettings';
if(logisticsTab){for(const child of logisticsTab.children){child.hidden=true;child.style.display='none';}logisticsTab.prepend(logisticsRoot);}
let logisticsLoading=0;
async function refreshLogistics(){
 const e=epoch,t=token,load=++logisticsLoading;logisticsRoot.replaceChildren();add(logisticsRoot,'p','Settings ဖတ်နေပါသည်။');
 const r=await call({type:'logistics_view'});if(e!==epoch||t!==token||load!==logisticsLoading)return;
 if(!r.stock||!r.delivery||!Array.isArray(r.delivery.carriers))throw Error('settings_unconfirmed');
 logisticsRoot.replaceChildren();add(logisticsRoot,'h4','စနစ်ဆိုင်ရာ ပြင်ဆင်ချက်များ & Delivery Settings');add(logisticsRoot,'p','အရင် Settings ကို ထိန်းသိမ်းထားပြီး အတည်ပြုထားသော အောက်ပါအပိုင်းများသာ ပြင်ဆင်နိုင်ပါသည်။');
 const min=add(add(logisticsRoot,'label','အနည်းဆုံးမှာယူငွေ (Ks) '),'input');min.type='number';min.min='0';min.value=String(r.stock.minOrderAmount);min.id='verifiedMinimum';
 const mode=add(add(logisticsRoot,'label','Stock မရှိသောပစ္စည်း '),'select');for(const [v,l] of [['hide','မပြပါ'],['bottom','အောက်တွင်ပြပါ']]){const o=add(mode,'option',l);o.value=v;}mode.value=r.stock.stockOutMode;
 const amount=x=>/^(0|[1-9][0-9]*)$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
 let busy=false;
 const save=async(b,command,message)=>{
  if(busy||!adminReady||e!==epoch||t!==token||!window.confirm(message))return;
  busy=true;b.disabled=true;
  try{const id='OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');await call({...command,id});if(e!==epoch||t!==token)return;await refreshLogistics();status('Settings သိမ်းပြီး အတည်ပြုပါပြီ။');}
  catch{if(e===epoch&&t===token){status('သိမ်းဆည်းမှု အတည်မပြုနိုင်ပါ။ နောက်ဆုံးစာရင်း ပြန်ဖတ်မည်။');await refreshLogistics().catch(()=>{});}}
  finally{busy=false;b.disabled=false;}
 };
 const b=btn(logisticsRoot,'အနည်းဆုံးမှာယူငွေ သိမ်းမည်',()=>{const n=amount(min.value);if(n===null){status('ငွေပမာဏ မှန်ကန်စွာထည့်ပါ။');return;}return save(b,{type:'edit_stock_policy',expectedVersion:r.stock.version,minOrderAmount:n,stockOutMode:mode.value},'အနည်းဆုံးမှာယူငွေ '+n.toLocaleString()+' Ks နှင့် Stock ပြသမှု ပြောင်းမည်။');});b.id='verifiedMinimumSave';
 add(logisticsRoot,'h4','မြို့နယ်အလိုက် ပို့ခနှင့် COD');
 const carrier=add(add(logisticsRoot,'label','ပို့ဆောင်ရေး '),'select'),town=add(add(logisticsRoot,'label','မြို့နယ် '),'select');
 for(const c of r.delivery.carriers){const o=add(carrier,'option',c.name);o.value=c.id;}
 const fee=add(add(logisticsRoot,'label','ပို့ခ (Ks) '),'input');fee.type='number';fee.min='0';fee.id='verifiedTownFee';
 const cod=add(add(logisticsRoot,'label','COD ခွင့်ပြု '),'input');cod.type='checkbox';
 const selected=()=>r.delivery.carriers.find(x=>x.id===carrier.value)?.towns.find(x=>x.name===town.value);
 const selectTown=()=>{const row=selected();fee.value=row?String(row.fee):'';cod.checked=row?.cod===true;fee.disabled=cod.disabled=deliverySave.disabled=!row;};
 const selectCarrier=()=>{town.replaceChildren();for(const x of r.delivery.carriers.find(c=>c.id===carrier.value)?.towns??[]){const o=add(town,'option',x.name);o.value=x.name;}selectTown();};
 const deliverySave=btn(logisticsRoot,'မြို့နယ်ပို့ခ သိမ်းမည်',()=>{const n=amount(fee.value),x=selected();if(n===null||!x){status('မြို့နယ်နှင့် ငွေပမာဏ စစ်ပါ။');return;}return save(deliverySave,{type:'edit_delivery_town',expectedVersion:r.delivery.version,carrierId:carrier.value,townName:x.name,fee:n,cod:cod.checked},x.name+' ပို့ခ '+n.toLocaleString()+' Ks · COD '+(cod.checked?'ခွင့်ပြု':'မပြု')+' အတည်ပြုပါ။');});deliverySave.id='verifiedTownSave';
 carrier.onchange=selectCarrier;town.onchange=selectTown;selectCarrier();
 // Show the full saved carrier/town roster, not just a single selected town.
 const directory=add(logisticsRoot,'section');directory.className='tlm-deli-card';directory.id='verifiedDeliveryDirectory';
 const townCount=r.delivery.carriers.reduce((n,c)=>n+c.towns.length,0);
 add(directory,'h5','ပို့ဆောင်ရေး '+r.delivery.carriers.length+' ခု · မြို့နယ် '+townCount+' ကြောင်း');
 add(directory,'p','မြို့နယ်တစ်ခုချင်း ပို့ခနှင့် COD ကို အပေါ်ရှိ အကွက်တွင် ပြင်နိုင်ပါသည်။');
 const carrierCards=add(directory,'div');carrierCards.className='tlm-deli-grid';
 const feeText=v=>Number.isSafeInteger(v)&&v>=0?v.toLocaleString('en-US')+' Ks':'မသတ်မှတ်ထားပါ';
 for(const [i,c] of r.delivery.carriers.entries()){const card=add(carrierCards,'div');card.className='tlm-deli-card';add(card,'h5',c.name).dataset.adminCardNumber=String(r.delivery.carriers.length-i);add(card,'p',c.towns.length+' မြို့ · ပုံမှန်ပို့ခ '+feeText(c.fee));if(c.days)add(card,'p','ကြာချိန်: '+c.days);if(c.notice)add(card,'p',c.notice);btn(card,'မြို့နယ်ကြည့်မည်',()=>{carrier.value=c.id;selectCarrier();search.value=c.name;renderTowns();});}
 const search=add(directory,'input');search.type='search';search.placeholder='ပို့ဆောင်ရေး / မြို့နယ် ရှာရန်';search.setAttribute('aria-label',search.placeholder);
 const townList=add(directory,'div');townList.className='tlm-deli-list';
 const renderTowns=()=>{
  townList.replaceChildren();const table=add(townList,'table');const head=add(table,'thead'),hr=add(head,'tr');for(const label of ['စဉ်','ပို့ဆောင်ရေး / မြို့နယ်','ပို့ခ','ကြာချိန်','COD','ပြင်ရန်'])add(hr,'th',label);const body=add(table,'tbody');
  const q=search.value.trim().toLowerCase(),visible=r.delivery.carriers.flatMap(c=>c.towns.map(row=>({c,row}))).filter(({c,row})=>!q||(c.name+' '+row.name).toLowerCase().includes(q));for(const [index,{c,row}] of visible.entries()){const tr=add(body,'tr');add(tr,'td',visible.length-index);add(tr,'td',c.name+' · '+row.name);add(tr,'td',feeText(row.fee));add(tr,'td',row.duration||'—');add(tr,'td',row.cod?'ခွင့်ပြု':'မပြု');btn(add(tr,'td'),'ပြင်မည်',()=>{carrier.value=c.id;selectCarrier();town.value=row.name;selectTown();fee.focus();fee.scrollIntoView({block:'center'});});}
  if(!body.children.length)add(add(body,'tr'),'td','ကိုက်ညီသော မြို့နယ်မရှိပါ။').colSpan=6;
 };search.oninput=renderTowns;renderTowns();
 if(r.stations&&Array.isArray(r.stations.rows)){
  const stations=add(logisticsRoot,'section');stations.id='verifiedStationDirectory';stations.className='tlm-deli-card';add(stations,'h5','ဂိတ် / Deli ရုံးခွဲ စာရင်း ('+r.stations.rows.length+')');
  add(stations,'p','မူလဂိတ်စာရင်းရှိ ပို့ခနှင့် မှတ်ချက်များ။ ဂိတ်ပို့ခသည် အချက်အလက်အတွက်သာဖြစ်ပြီး Checkout မြို့နယ်ပို့ခကို သီးခြား သတ်မှတ်ပါသည်။');
  const editor=add(stations,'div');editor.className='tlm-deli-grid';const stationSelect=add(add(editor,'label','ဂိတ် / ရုံးခွဲ'),'select');stationSelect.id='verifiedStationSelect';
  for(const row of r.stations.rows){const o=add(stationSelect,'option',row.name);o.value=row.key;}
  const stationFee=add(add(editor,'label','ဂိတ်ပို့ခ (Ks)'),'input');stationFee.type='number';stationFee.min='0';stationFee.id='verifiedStationFee';
  const stationDuration=add(add(editor,'label','ကြာချိန်'),'input');stationDuration.id='verifiedStationDuration';
  const stationNote=add(add(editor,'label','ပို့ခ မှတ်ချက်'),'textarea');stationNote.id='verifiedStationNote';stationNote.rows=2;
  const chosen=()=>r.stations.rows.find(x=>x.key===stationSelect.value);
  const publicEditor=add(stations,'section');publicEditor.className='tlm-deli-card';
  add(publicEditor,'h5','ဝယ်သူများကြည့်နိုင်မည့် ရုံးခွဲ / ကားဂိတ် လိပ်စာ');
  add(publicEditor,'p','အများပြည်သူသိနိုင်သည့် လုပ်ငန်းရုံးလိပ်စာသာ ထည့်ပါ။ ကိုယ်ရေးကိုယ်တာလိပ်စာ၊ ဖုန်း၊ မှတ်ချက် မထည့်ပါနှင့်။ မူလလိပ်စာကို အလိုအလျောက် မပြပါ။');
  const publicAddress=add(add(publicEditor,'label','အများသိ လိပ်စာ'),'textarea');publicAddress.id='verifiedStationPublicAddress';publicAddress.maxLength=300;publicAddress.rows=2;
  const published=add(publicEditor,'p');published.setAttribute('role','status');
  const consent=add(add(publicEditor,'label','ဝယ်သူများအား ပြသခွင့်ပြုသည် '),'input');consent.type='checkbox';consent.id='verifiedStationPublicAddressConsent';
  const publicSave=btn(publicEditor,'အများသိ လိပ်စာ အတည်ပြုသိမ်းမည်',()=>{const row=chosen(),address=publicAddress.value.trim();if(!row||!consent.checked||!address){status('အများသိ လုပ်ငန်းလိပ်စာနှင့် ခွင့်ပြုချက် စစ်ပါ။');return;}return save(publicSave,{type:'edit_delivery_public_address',stationKey:row.key,expectedVersion:r.stations.version,publicAddress:address,publish:true},row.name+' ၏ ဤလုပ်ငန်းလိပ်စာ '+address+' ကို မည်သူမဆို ကြည့်နိုင်အောင် ပြသမည်။ အတည်ပြုပါ။');});publicSave.id='verifiedStationPublicAddressSave';
  const publicHide=btn(publicEditor,'အများသိ လိပ်စာ ပြန်ဖျောက်မည်',()=>{const row=chosen();if(!row?.publicAddressApproved)return;return save(publicHide,{type:'edit_delivery_public_address',stationKey:row.key,expectedVersion:r.stations.version,publicAddress:'',publish:false},row.name+' ၏ အများသိ လိပ်စာ ပြန်ဖျောက်မည်။');});
  const fillStation=()=>{const row=chosen();stationFee.value=row?.fee??'';stationDuration.value=row?.duration??'';stationNote.value=row?.note??'';stationSave.disabled=!row;publicAddress.value=row?.publicAddress??'';consent.checked=false;publicSave.disabled=!row;publicHide.disabled=!row?.publicAddressApproved;published.textContent=row?.publicAddressApproved?'အများသိ ပြသထားသည်။':'အများသိ မပြရသေးပါ။';};
  const stationSave=btn(stations,'ဂိတ်ပို့ခ / မှတ်ချက် သိမ်းမည်',()=>{const row=chosen(),n=amount(stationFee.value);if(!row||n===null){status('ဂိတ်နှင့် ပို့ခ အမှန်ထည့်ပါ။');return;}return save(stationSave,{type:'edit_delivery_station',stationKey:row.key,expectedVersion:r.stations.version,fee:n,note:stationNote.value,duration:stationDuration.value},row.name+' · ဂိတ်ပို့ခ '+feeText(n)+' နှင့် မှတ်ချက် သိမ်းမည်။');});stationSave.id='verifiedStationSave';stationSelect.onchange=fillStation;fillStation();
  const stationSearch=add(stations,'input');stationSearch.type='search';stationSearch.placeholder='ဂိတ်အမည် / မြို့နယ် / ဖုန်း ရှာရန်';stationSearch.setAttribute('aria-label',stationSearch.placeholder);
  const stationList=add(stations,'div');stationList.className='tlm-deli-list';
  const renderStations=()=>{stationList.replaceChildren();const q=stationSearch.value.trim().toLowerCase(),visible=r.stations.rows.filter(row=>!q||[row.name,row.type,row.destinations,row.phone,row.address].join(' ').toLowerCase().includes(q));for(const [index,row] of visible.entries()){const card=add(stationList,'div');card.className='tlm-deli-card';add(card,'h5',String(visible.length-index)+'. '+row.name+(row.type?' · '+row.type:''));add(card,'p','ပို့ခ '+feeText(row.fee)+(row.duration?' · '+row.duration:''));for(const v of [row.destinations,row.phone,row.address,row.note])if(v)add(card,'p',v);btn(card,'ဂိတ်ပို့ခ ပြင်မည်',()=>{stationSelect.value=row.key;fillStation();stationFee.focus();stationFee.scrollIntoView({block:'center'});});}if(!stationList.children.length)add(stationList,'p','ကိုက်ညီသော ဂိတ်မရှိပါ။');};stationSearch.oninput=renderStations;renderStations();
 }else add(logisticsRoot,'p','ဂိတ် / ရုံးခွဲ စာရင်းကို အတည်မပြုနိုင်သေးပါ။');

 if(r.priceFilters){
  add(logisticsRoot,'h4','ဈေးနှုန်း Filter ခလုတ်များ');const cfg=r.priceFilters,enabled=add(add(logisticsRoot,'label','Filter ပြမည် '),'input'),showCod=add(add(logisticsRoot,'label','COD Filter ပြမည် '),'input');enabled.type=showCod.type='checkbox';enabled.id='verifiedPriceFilterEnabled';showCod.id='verifiedPriceFilterShowCod';enabled.checked=cfg.enabled;showCod.checked=cfg.showCod;
  const rows=add(logisticsRoot,'div'),values=[];
  const redraw=()=>{for(const [i,row] of values.entries()){row.up.disabled=i===0;row.down.disabled=i===values.length-1;rows.append(row.root);}};
  function createRow(item){
   const root=add(rows,'div'),label=add(root,'input'),lo=add(root,'input'),hi=add(root,'input');root.className='tlm-deli-filter-row';label.placeholder='အမည်';label.value=item.label;lo.type=hi.type='number';lo.min=hi.min='0';lo.placeholder='Min';hi.placeholder='Max (အလွတ် = အထက်)';lo.value=String(item.min);hi.value=item.max??'';
   const row={root,id:item.id,label,lo,hi};row.up=btn(root,'↑',()=>{const n=values.indexOf(row);if(n>0){[values[n-1],values[n]]=[values[n],values[n-1]];redraw();}});row.down=btn(root,'↓',()=>{const n=values.indexOf(row);if(n<values.length-1){[values[n],values[n+1]]=[values[n+1],values[n]];redraw();}});btn(root,'ဖယ်မည်',()=>{values.splice(values.indexOf(row),1);root.remove();redraw();});values.push(row);redraw();
  }
  for(const item of cfg.items)createRow(item);
  btn(logisticsRoot,'Filter အသစ် ထည့်မည်',()=>{if(values.length<100)createRow({id:'pf_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join(''),label:'',min:0,max:null});});
  const sf=btn(logisticsRoot,'Price Filter သိမ်းမည်',()=>{const items=values.map(r=>({id:r.id,label:r.label.value.trim(),min:amount(r.lo.value),max:r.hi.value===''?null:amount(r.hi.value)}));if(items.some((x,i)=>!x.label||x.min===null||(values[i].hi.value!==''&&x.max===null)||x.max!==null&&x.max<x.min)){status('Filter အမည်နှင့် ငွေပမာဏ ပြန်စစ်ပါ။');return;}return save(sf,{type:'edit_price_filters',expectedVersion:cfg.version,filters:{enabled:enabled.checked,showCod:showCod.checked,items}},'Price Filter စာရင်းကို သိမ်းမည်။ မူလ Backup သီးသန့်ကျန်ရှိပါမည်။');});sf.id='verifiedPriceFiltersSave';
 }
 add(logisticsRoot,'p','အခြား logistics နှင့် promotion ဆိုင်ရာ Settings များကို အတည်ပြုပြီးမှ ထပ်ဖွင့်ပါမည်။');
}
const discountsTab=by('discountsTab'),discountsRoot=document.createElement('section');discountsRoot.id='verifiedDiscountSettings';
if(discountsTab){for(const child of discountsTab.children){child.hidden=true;child.style.display='none';}discountsTab.prepend(discountsRoot);}
let discountsLoading=0;
async function refreshDiscounts(){
 const e=epoch,t=token,load=++discountsLoading;discountsRoot.replaceChildren();add(discountsRoot,'p','Discounts ဖတ်နေပါသည်။');
 let after='',coupons=[],vip;
 do{const r=await call({type:'discount_policy_view',after});if(e!==epoch||t!==token||load!==discountsLoading)return;if(!r.vip||!Array.isArray(r.coupons))throw Error('settings_unconfirmed');if(vip&&JSON.stringify(vip)!==JSON.stringify(r.vip))throw Error('settings_changed');vip=r.vip;coupons.push(...r.coupons);after=r.next;if(coupons.length>1000)throw Error('coupon_limit');}while(after);
 discountsRoot.replaceChildren();add(discountsRoot,'h4','ရှိပြီးသား ကူပွန်များနှင့် VIP Settings');const wheelState=add(discountsRoot,'p','Lucky Wheel · Live မဖွင့်ရသေးပါ။ ဆုတန်ဖိုး၊ အသုံးပြုနိုင်မှုနှင့် ဘတ်ဂျက် အတည်ပြုပြီးမှ ဖွင့်နိုင်ပါမည်။');wheelState.id='luckyWheelReleaseState';if(!test&&profile.promotionPreview===true&&adminReady&&verifiedOwner)mountPromotionPreview(discountsRoot,{isCurrent:()=>!test&&profile.promotionPreview===true&&adminReady&&verifiedOwner&&e===epoch&&t===token&&load===discountsLoading});add(discountsRoot,'p','ကူပွန် အသုံးပြုပြီး အရေအတွက်၊ Wallet နှင့် Points လက်ကျန်ကို ပြင်မည် မဟုတ်ပါ။');
 let busy=false;
 const save=async(b,command,message)=>{
  if(busy||!adminReady||e!==epoch||t!==token||!window.confirm(message))return;
  busy=true;b.disabled=true;try{const id='OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');await call({...command,id});if(e!==epoch||t!==token)return;await refreshDiscounts();status('Discounts သိမ်းပြီး အတည်ပြုပါပြီ။');}catch{if(e===epoch&&t===token){status('သိမ်းဆည်းမှု အတည်မပြုနိုင်ပါ။ နောက်ဆုံးစာရင်း ပြန်ဖတ်မည်။');await refreshDiscounts().catch(()=>{});}}finally{busy=false;b.disabled=false;}
 };
 const sel=(p,label,rows)=>{const el=add(add(p,'label',label+' '),'select');for(const [v,l] of rows){const o=add(el,'option',l);o.value=v;}return el;};
 const field=(p,label,type,value,id)=>{const el=add(add(p,'label',label+' '),'input');el.type=type;el.id=id;if(type==='checkbox')el.checked=value===true;else el.value=String(value??'');return el;};
 const integer=x=>/^(0|[1-9][0-9]*)$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
 const coupon=sel(discountsRoot,'Coupon',coupons.map(c=>[c.code,c.code]));coupon.id='verifiedCouponSelect';
 const info=add(discountsRoot,'p');info.id='verifiedCouponUsage';
 const category=sel(discountsRoot,'အမျိုးအစား',[['discount','လျှော့ဈေး'],['deli','ပို့ခ']]);
 const type=sel(discountsRoot,'တွက်နည်း',[['fixed','ငွေ (Ks)'],['percent','ရာခိုင်နှုန်း']]);
 const val=field(discountsRoot,'တန်ဖိုး','number','','verifiedCouponValue'),limit=field(discountsRoot,'အကြိမ်ရေ (0 = အကန့်အသတ်မရှိ)','number','','verifiedCouponLimit'),expiry=field(discountsRoot,'သက်တမ်းကုန်ရက်','date','','verifiedCouponExpiry'),paused=field(discountsRoot,'ခေတ္တပိတ်','checkbox',true,'verifiedCouponPaused');
 const selected=()=>coupons.find(c=>c.code===coupon.value);
 const fill=()=>{const c=selected();couponSave.disabled=!c||c.used===null;info.textContent=c?'အသုံးပြုပြီး '+(c.used??'ပြန်စစ်ရန်')+' ကြိမ်':'ကူပွန် မရှိပါ။';category.value=c?.category??'';type.value=c?.discountType??'';val.value=c?.value??'';limit.value=c?.limit??'';expiry.value=c?.expiry??'';paused.checked=c?.paused!==false;};
 const couponSave=btn(discountsRoot,'ကူပွန် ပြင်ဆင်ချက် သိမ်းမည်',()=>{const c=selected(),value=integer(val.value),n=integer(limit.value);if(!c||value===null||n===null){status('ကူပွန်တန်ဖိုးနှင့် အကြိမ်ရေ ပြန်စစ်ပါ။');return;}return save(couponSave,{type:'edit_coupon',code:c.code,expectedVersion:c.version,category:category.value,discountType:type.value,value,limit:n,expiry:expiry.value,paused:paused.checked},c.code+' ကူပွန် Settings ပြောင်းမည်။ အသုံးပြုပြီးအရေအတွက် မပြောင်းပါ။');});couponSave.id='verifiedCouponSave';coupon.onchange=fill;fill();
 add(discountsRoot,'h4','VIP စနစ်');
 const enabled=field(discountsRoot,'VIP ဖွင့်ထားမည်','checkbox',vip.enabled,'verifiedVipEnabled'),inputs={};
 const labels={silverPct:'Silver လျှော့ဈေး %',goldPct:'Gold လျှော့ဈေး %',platinumPct:'Platinum လျှော့ဈေး %',silverFreeDeli:'Silver ပို့ခအခမဲ့',goldFreeDeli:'Gold ပို့ခအခမဲ့',platinumFreeDeli:'Platinum ပို့ခအခမဲ့',goldTarget:'Gold ဝယ်ယူငွေ',goldOrders:'Gold အော်ဒါအရေအတွက်',platinumTarget:'Platinum ဝယ်ယူငွေ',platinumOrders:'Platinum အော်ဒါအရေအတွက်',pointRedeemKs:'Point တစ်မှတ်တန်ဖိုး (Ks)'};
 for(const k of Object.keys(labels)){const input=field(discountsRoot,labels[k],k.endsWith('FreeDeli')?'checkbox':'number',vip.fields[k],'verifiedVip_'+k);if(input.type==='number'){input.min='0';input.step=k.endsWith('Pct')?'any':'1';}inputs[k]=input;}
 const vipSave=btn(discountsRoot,'VIP Settings သိမ်းမည်',()=>{const fields=Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.type==='checkbox'?x.checked:k.endsWith('Pct')&&x.value.trim()?Number(x.value):integer(x.value)]));if(Object.values(fields).some(x=>x===null||typeof x==='number'&&!Number.isFinite(x))){status('VIP တန်ဖိုးများ ပြန်စစ်ပါ။');return;}return save(vipSave,{type:'edit_vip_policy',expectedVipVersion:vip.version,expectedMemberVersion:vip.memberVersion,enabled:enabled.checked,fields},'VIP စည်းမျဉ်းကို ပြောင်းမည်။ VIP ပိတ်လျှင် Wallet/Points အသုံးပြုခြင်းပါ ယာယီပိတ်ပါမည်။ လက်ကျန် မပျောက်ပါ။');});vipSave.id='verifiedVipSave';
 add(discountsRoot,'p','အခြား Promotion၊ Loyalty earn rate နှင့် ကူပွန်အသစ်ထည့်ခြင်းကို အတည်ပြုပြီးမှ ဖွင့်ပါမည်။');
}
const artTab=by('articleTab'),artRoot=document.createElement('section');artRoot.id='verifiedArticleSettings';
if(artTab){for(const child of artTab.children){child.hidden=true;child.style.display='none';}artTab.prepend(artRoot);}
let articleLoading=0;
async function refreshArticles(preferred=null){
 const e=epoch,t=token,load=++articleLoading;artRoot.replaceChildren();add(artRoot,'p','ဆောင်းပါးစာရင်း ဖတ်နေပါသည်။');const r=await call({type:'article_view'});if(e!==epoch||t!==token||load!==articleLoading)return;
 if(!Array.isArray(r.articles))throw Error('article_unconfirmed');artRoot.replaceChildren();add(artRoot,'h4','သတင်းနှင့် ဗဟုသုတ');
 const sel=add(add(artRoot,'label','ဆောင်းပါး ရွေးမည် '),'select');sel.id='verifiedArticleSelect';const first=add(sel,'option','ဆောင်းပါးအသစ် (မူကြမ်း)');first.value='';for(const a of r.articles){const o=add(sel,'option',a.title+' · '+a.status);o.value=a.id;}
 const labels={title:'ခေါင်းစဉ်',type:'အမျိုးအစား',category:'ကဏ္ဍ',relatedProduct:'ဆိုင်ရာ SKU',coverImage:'Cover URL',directVideo:'Video URL',summary:'အနှစ်ချုပ်',content:'အကြောင်းအရာ'};
 const fields={};for(const [key,label] of Object.entries(labels)){const input=add(add(artRoot,'label',label+' '),key==='content'?'textarea':'input');input.id='verifiedArticle_'+key;if(key==='content')input.rows=8;fields[key]=input;}
 const publication=add(add(artRoot,'label','အခြေအနေ '),'select');publication.id='verifiedArticleStatus';for(const v of ['draft','published']){const o=add(publication,'option',v);o.value=v;}
 const pinned=add(add(artRoot,'label','ထိပ်တွင် ထားမည် '),'input');pinned.type='checkbox';
 const linksRoot=add(artRoot,'div');let links=[];function addLink(l={platform:'telegram',url:'',label:''}){const root=add(linksRoot,'div'),platform=add(root,'input'),url=add(root,'input'),label=add(root,'input');platform.value=l.platform;url.value=l.url;label.value=l.label;platform.placeholder='Platform';url.placeholder='https://...';label.placeholder='အမည်';const x={root,platform,url,label};links.push(x);btn(root,'ဖယ်မည်',()=>{links=links.filter(v=>v!==x);root.remove();});}
 btn(artRoot,'Link ထည့်မည်',()=>{if(links.length<20)addLink();});
 const selected=()=>r.articles.find(a=>a.id===sel.value);const fill=()=>{const a=selected();for(const [k,input] of Object.entries(fields))input.value=a?.[k]??'';publication.value=a?.status??'draft';pinned.checked=a?.isPinned===true;linksRoot.replaceChildren();links=[];for(const l of a?.socialLinks??[])addLink(l);};sel.onchange=fill;if(preferred&&r.articles.some(a=>a.id===preferred))sel.value=preferred;else if(preferred!=='new'&&r.articles.length)sel.value=r.articles[0].id;fill();
 let busy=false;const save=btn(artRoot,'ဆောင်းပါး သိမ်းဆည်းမည်',async()=>{
 if(busy||!adminReady||e!==epoch||t!==token)return;
 const a=selected(),body={...Object.fromEntries(Object.entries(fields).map(([k,input])=>[k,input.value])),status:publication.value,isPinned:pinned.checked,socialLinks:links.map(x=>({platform:x.platform.value,url:x.url.value,label:x.label.value}))};if(!body.title.trim()){status('ခေါင်းစဉ် ထည့်ပါ။');return;}
 if(!window.confirm(body.status==='published'?'ဆောင်းပါးကို ဝယ်သူမြင်နိုင်အောင် ထုတ်ဝေမည်။ အတည်ပြုပါ။':'မူကြမ်းအဖြစ် သီးသန့်သိမ်းမည်။'))return;
 busy=true;save.disabled=true;try{const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');const saved=await call({id:'OP-'+random(),type:'save_article',articleId:a?.id??'art_'+random(),expectedVersion:r.version,create:!a,fields:body});if(e!==epoch||t!==token)return;await refreshArticles(saved.articleId);status('ဆောင်းပါး သိမ်းပြီး အတည်ပြုပါပြီ။');}catch{if(e===epoch&&t===token){status('ဆောင်းပါး သိမ်းဆည်းမှု အတည်မပြုနိုင်ပါ။');await refreshArticles().catch(()=>{});}}finally{busy=false;save.disabled=false;}
 });save.id='verifiedArticleSave';
 add(artRoot,'p','Published ဆောင်းပါးသာ ဝယ်သူမြင်ရမည်။ မူလ Backup သီးသန့်ရှိနေပါမည်။ HTML script မသုံးနိုင်ပါ။ Cover နှင့် Video အတွက် HTTPS link သုံးပါ။');
}
const newsTab=by('newsTab'),bannerRoot=document.createElement('section');bannerRoot.id='verifiedBannerSettings';
if(newsTab){for(const child of newsTab.children){child.hidden=true;child.style.display='none';}newsTab.prepend(bannerRoot);}
let bannersLoading=0;
async function refreshBanners(){
 const e=epoch,t=token,load=++bannersLoading;bannerRoot.replaceChildren();add(bannerRoot,'p','သတင်းစာတန်း ဖတ်နေပါသည်။');
 const r=await call({type:'banner_view'});if(e!==epoch||t!==token||load!==bannersLoading)return;if(!r.fields)throw Error('banner_unconfirmed');
 bannerRoot.replaceChildren();add(bannerRoot,'h4','သတင်း၊ Promotion နှင့် ယုံကြည်မှုကတ်');
 const fields={},labels={newsTitle:'သတင်းခေါင်းစဉ်',newsBody:'အသိပေးစာ',newsEnable:'သတင်းပြမည်',promoText:'Promotion စာတန်း',promoEnable:'Promotion ပြမည်',trustEnable:'ယုံကြည်မှုကတ် ပြမည်',trustItems:'ယုံကြည်မှုကတ် (တစ်ကြောင်းစီ)'};
 for(const k of Object.keys(labels)){const el=add(add(bannerRoot,'label',labels[k]+' '),['newsBody','trustItems'].includes(k)?'textarea':'input');el.id='verifiedBanner_'+k;if(k.endsWith('Enable')){el.type='checkbox';el.checked=r.fields[k]===true;}else{el.value=k==='trustItems'?r.fields[k].join('\n'):r.fields[k];}fields[k]=el;}
 let busy=false;const save=btn(bannerRoot,'သတင်းစာတန်း သိမ်းမည်',async()=>{
 if(busy||!adminReady||e!==epoch||t!==token)return;const body=Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.type==='checkbox'?x.checked:k==='trustItems'?x.value.split(/\n/).map(s=>s.trim()).filter(Boolean):x.value]));
 if(!window.confirm('ဝက်ဘ်ဆိုက် သတင်းနှင့် Promotion စာတန်း ပြောင်းမည်ကို အတည်ပြုပါ။'))return;
 busy=true;save.disabled=true;try{const id='OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');await call({id,type:'edit_banners',expectedVersion:r.version,fields:body});if(e!==epoch||t!==token)return;await refreshBanners();status('သတင်းစာတန်း သိမ်းပြီး အတည်ပြုပါပြီ။');}catch{if(e===epoch&&t===token){status('သတင်းစာတန်း သိမ်းဆည်းမှု အတည်မပြုနိုင်ပါ။');await refreshBanners().catch(()=>{});}}finally{busy=false;save.disabled=false;}
 });save.id='verifiedBannerSave';
 const cloudNews=add(bannerRoot,'section');cloudNews.id='verifiedCloudNews';cloudNews.className='tlm-news-card';add(cloudNews,'h5','Cloud တွင် သိမ်းထားသော သတင်းနှင့် ဆောင်းပါး');
 const existing=await call({type:'article_view'});if(e!==epoch||t!==token||load!==bannersLoading)return;
 if(!Array.isArray(existing.articles))throw Error('article_unconfirmed');
 add(cloudNews,'p','သတင်း / ဆောင်းပါး '+existing.articles.length+' ခု · မူကြမ်းနှင့် ထုတ်ဝေပြီး သီးခြားပြသည်။');
 const safeHttps=value=>{try{const u=new URL(value);return typeof value==='string'&&value.length<=2000&&u.protocol==='https:'&&!u.username&&!u.password&&!/[<>"'\s]/.test(value)?u.href:'';}catch{return '';}};
 const articleEditor=id=>{tab('articleTab');refreshArticles(id).catch(()=>status('ဆောင်းပါး အတည်မပြုနိုင်သေးပါ။'));};
 for(const [i,article] of existing.articles.entries()){const card=add(cloudNews,'div');card.className='tlm-news-card';add(card,'h5',article.title).dataset.adminCardNumber=String(existing.articles.length-i);add(card,'p',article.status==='published'?'ထုတ်ဝေပြီး':'မူကြမ်း');if(article.summary)add(card,'p',article.summary);btn(card,'သတင်း / ဆောင်းပါး ပြင်မည်',()=>articleEditor(article.id));}
 btn(cloudNews,'ဆောင်းပါးအသစ် ရေးမည်',()=>articleEditor('new'));
 const recover=add(bannerRoot,'section');recover.id='verifiedLegacyNewsRecovery';recover.className='tlm-news-card';add(recover,'h5','ဒီ Browser ထဲရှိ သတင်းလွှာ အဟောင်း');bannerRoot.prepend(recover);bannerRoot.prepend(cloudNews);
 add(recover,'p','Website အဟောင်း၏ သတင်းလွှာကို ဖုန်း/Browser ထဲမှာသာ သိမ်းထားခဲ့ပါသည်။ မှန်ကန်သောသတင်းကို ရွေးပြီး Cloud ထဲ မူကြမ်းအဖြစ် ပြန်သိမ်းပါ။ မူလသတင်း မဖျက်ပါ။');
 let local=null;try{const raw=localStorage.getItem('tm_news_articles');if(raw&&raw.length<=500000)local=JSON.parse(raw);}catch{}
 if(!Array.isArray(local)||!local.length){add(recover,'p','ဒီ Browser မှာ သိမ်းထားသော သတင်းဟောင်း မတွေ့ပါ။ အရင်သတင်းထည့်ခဲ့သော ဖုန်းနှင့် Browser တူတူ ပြန်ဖွင့်ပါ။');return;}
 const valid=local.slice(0,100).filter(x=>x&&typeof x==='object'&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=300&&typeof (x.desc??'')==='string'&&(x.desc??'').length<=20000&&(x.image==null||typeof x.image==='string')&&(x.link==null||typeof x.link==='string'));
 add(recover,'p','ဖတ်တွေ့သော သတင်း '+valid.length+' ခု'+(valid.length!==local.length?' · အချို့ အချက်အလက် ပြန်စစ်ရန်လိုပါသည်။':''));
 for(const [i,item] of valid.entries()){
  const card=add(recover,'div');card.className='tlm-news-card';add(card,'h5',item.title).dataset.adminCardNumber=String(valid.length-i);if(item.desc)add(card,'p',item.desc);
  const img=safeHttps(item.image??''),link=safeHttps(item.link??'');
  if(img){const im=add(card,'img');im.src=img;im.alt='သတင်းပုံ';im.loading='lazy';im.referrerPolicy='no-referrer';}
  if(link)add(card,'p','သတင်း Link: '+link);
  const malformed=(item.image&&!img)||(item.link&&!link)||((String(item.desc??'').match(/<[^>]*>/g)??[]).some(tag=>!/^<\/?(?:b|strong|i|em|h3|ul|ol|li|p)>$|^<br\s*\/?>$/i.test(tag)));
  if(malformed){add(card,'p','ပုံ/Link သို့မဟုတ် စာသားကို အတည်ပြုရန်လိုသဖြင့် အလိုအလျောက် မသိမ်းပါ။');continue;}
  const source=JSON.stringify([item.title,item.desc??'',item.image??'',item.link??'']);const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),v=>v.toString(16).padStart(2,'0')).join('');
  if(e!==epoch||t!==token||load!==bannersLoading)return;
  const restoredId='legacy_news_'+digest.slice(0,40);
  if(existing.articles.some(a=>a.id===restoredId)){btn(card,'Cloud တွင် ပြန်ကြည့်မည်',()=>articleEditor(restoredId));continue;}
  const restore=btn(card,'သတင်းဟောင်း Cloud ထဲ ပြန်သိမ်းမည် (မူကြမ်း)',async()=>{
   if(busy||!adminReady||e!==epoch||t!==token||load!==bannersLoading)return;
   if(!window.confirm('ဤ Browser သတင်းကို Cloud ထဲ မူကြမ်းအဖြစ် သိမ်းမည်။ မူလသတင်း မဖျက်ပါ။ ထုတ်ဝေမှုကို နောက်မှ အတည်ပြုနိုင်ပါသည်။'))return;
   busy=true;restore.disabled=true;
   try{const current=await call({type:'article_view'});if(e!==epoch||t!==token||load!==bannersLoading)return;if(!current.articles.some(a=>a.id===restoredId))await call({id:'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),type:'save_article',articleId:restoredId,expectedVersion:current.version,create:true,fields:{title:item.title,type:'အမျိုးနွယ်သတင်း (News)',category:'Announcement',relatedProduct:'',summary:'',content:item.desc??'',coverImage:img,directVideo:'',socialLinks:link?[{platform:'website',url:link,label:'သတင်း Link'}]:[],status:'draft',isPinned:false}});if(e!==epoch||t!==token)return;status('သတင်းဟောင်း Cloud ထဲ မူကြမ်းအဖြစ် သိမ်းပြီးပါပြီ။');articleEditor(restoredId);}
   catch{if(e===epoch&&t===token){status('သတင်း ပြန်သိမ်းမှု အတည်မပြုနိုင်ပါ။ မူလသတင်း မဖျက်ပါ။');await refreshBanners().catch(()=>{});}}
   finally{busy=false;restore.disabled=false;}
  });restore.id='restoreLegacyNews_'+digest.slice(0,16);
 }

}
async function refreshLedger(){
 const e=epoch,t=token,r=await call({type:'ledger_view'});if(e!==epoch||t!==token)return;
 if(r.scope!=='new_system_only'||!Array.isArray(r.movements)||!Array.isArray(r.audit)||!Array.isArray(r.cod))throw Error('ledger_unconfirmed');
 const table=(id,note,headers,rows)=>{const root=by(id);if(!root)return;root.replaceChildren();add(root,'p',note);const body=add(add(root,'table'),'tbody'),h=add(body,'tr');for(const x of headers)add(h,'th',x);for(const row of rows){const tr=add(body,'tr');for(const x of row)add(tr,'td',String(x??'—'));}};
 const money=n=>Number.isSafeInteger(n)?n.toLocaleString('en-US')+' Ks':'—',date=n=>Number.isSafeInteger(n)?new Date(n).toLocaleString('en-GB',{timeZone:'Asia/Yangon'}):'—';
 table('codReconciliationBox','စနစ်သစ် COD သာ · သမိုင်းဟောင်း သီးခြား အရောင်းစာရင်းတွင်ကြည့်ပါ။',['Delivery','မပို့ရသေး','ပို့ဆောင်ရေးမှ ရရန်','ရရှိပြီး','Return ပြန်စစ်ရန်'],r.cod.map(x=>[x.carrier,money(x.notDispatched),money(x.awaitingCarrier),money(x.collected),money(x.review)]));
 table('stockLedgerBox','နောက်ဆုံး '+r.movements.length+' / '+r.movementCount+' မှတ်တမ်း',['နေ့စွဲ','မှတ်တမ်း','ပစ္စည်း','အရောင်','အရင်','အခု','အကြောင်းရင်း'],r.movements.map(x=>[date(x.at),x.ref,x.product,x.variant,x.before,x.after,x.reason]));
 table('adminAuditTrailBox','နောက်ဆုံး '+r.audit.length+' / '+r.auditCount+' မှတ်တမ်း',['နေ့စွဲ','လုပ်ဆောင်မှု','Owner ID','အော်ဒါ','မှတ်တမ်း'],r.audit.map(x=>[date(x.at),x.action,x.uid,x.orderId,x.id]));
}
const ledgerRefresh=by('proOpsTab')?.querySelector('button');
if(ledgerRefresh){ledgerRefresh.disabled=false;ledgerRefresh.removeAttribute('aria-disabled');ledgerRefresh.onclick=()=>{if(adminReady)refreshLedger().catch(()=>logout());};}
function refresh(options={}){return queueOwnerRefresh(()=>refreshFull(options).catch(err=>{activate.disabled=true;throw err;}));}
async function refreshFull({initialRecount}={}){
 const e=epoch,t=token;activate.disabled=true;applyScopedStock=null;
 const historyTask=history.load();const recountTask=refreshRecount(initialRecount).then(()=>true).catch(()=>false);
 const [orders,inventory,dashboard]=await Promise.all([call({type:'order_view'}),call({type:'inventory_view'}),call({type:'dashboard_summary'})]);if(e!==epoch||t!==token)return;
 const v=dashboard.summary;const summary=(id,n,suffix)=>{if(!Number.isSafeInteger(n))throw Error('summary_unconfirmed');by(id).textContent=n.toLocaleString('en-US')+' '+suffix;};
 for(const [id,n] of Object.entries({summaryCodPending:v.codPending,summaryCodSettled:v.codCollected,summaryCodReturned:v.codCancelled}))summary(id,n,'Ks');
 for(const [id,n] of Object.entries({summaryStockIn:v.stockIn,summaryStockSold:v.stockIssued,summaryStockDamaged:v.stockDamaged,summaryStockLeft:v.stockLeft}))summary(id,n,'ခု');summary('summaryStockLow',v.stockLow,'မျိုး');
 for(const id of ['summaryExpiryGood','summaryExpiryWarning','summaryExpiryExpired'])by(id).textContent='—';
 let breakdown=by('originalFinanceScope');if(!breakdown){breakdown=add(by('ordersTab'),'div');breakdown.id='originalFinanceScope';by('ordersTab').prepend(breakdown);}breakdown.textContent='စနစ်သစ်စာရင်းသာ · မပို့ရသေး '+v.codNotDispatched.toLocaleString()+' Ks · ပို့ဆောင်ရေးမှ ရရန် '+v.codAwaitingCarrier.toLocaleString()+' Ks · Return ငွေစာရင်းပြန်စစ်ရန် '+v.codReview.toLocaleString()+' Ks · စာရင်းဟောင်း '+v.historicalCount+' ခု သီးခြား';
 let movement=by('originalMovementScope');if(!movement){movement=add(by('stockTab'),'div');movement.id='originalMovementScope';by('stockTab').prepend(movement);}movement.textContent='စနစ်သစ်မှတ်တမ်း · အော်ဒါအတွက် ထုတ် '+v.stockIssued+' ခု · ပြန်ရောက်ပစ္စည်းအကောင်း '+v.inspectedReturns+' ခု · ပယ်ဖျက်၍ ပြန်ဖြည့် '+v.cancelledReservations+' ခု';
 mainOrderRoot.replaceChildren();add(mainOrderRoot,'h4',message('အော်ဒါအသစ် ('+orders.rows.length+')'));
 for(const row of orders.rows){const line=add(mainOrderRoot,'div',shownOrderId(row)+' · '+row.status+' ');btn(line,'အသေးစိတ်',()=>admin.showDetail(row.orderId));}
 const validExpiry=v=>{if(!v)return null;const s=String(v).trim(),iso=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s),dmy=/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(s);if(!iso&&!dmy)return null;const y=iso?+iso[1]:+dmy[3],m=iso?+iso[2]:+dmy[2],d=iso?+iso[3]:+dmy[1],t=new Date(Date.UTC(y,m-1,d));return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):null;};
 const now=new Date(Date.now()+23400000),today=now.toISOString().slice(0,10);now.setUTCMonth(now.getUTCMonth()+6);const sixMonth=now.toISOString().slice(0,10);
 const expClass=r=>{const d=validExpiry(r.expiryDate);return !d?'unknown':d<today?'expired':d<=sixMonth?'expiring_6m':'good';};
 const unique=new Map(inventory.rows.filter(x=>!x.archived).map(x=>[x.productId,x]));for(const [id,k] of [['summaryExpiryGood','good'],['summaryExpiryWarning','expiring_6m'],['summaryExpiryExpired','expired']])by(id).textContent=[...unique.values()].filter(x=>expClass(x)===k).length+' မျိုး';
 const root=by('adminStockTableContainer'),search=by('adminStockSearchInput'),filter=by('adminStockExpiryFilterSelect'),custom=by('adminStockCustomExpiryDate');
 stockStaleProducts.clear();stockSnapshotPartial=false;stockFreshnessNotice('');const rows=inventory.rows.filter(x=>!x.archived),recountActive=rows.some(x=>x.openingCountConfirmed===0||x.openingCountConfirmed===1);
 let recountFilter=by('stockOpeningFilter');if(!recountFilter){const wrap=document.createElement('label');wrap.id='stockOpeningFilterWrap';wrap.className='form-group';wrap.textContent='အမှန်ရေတွက်မှု အခြေအနေ';recountFilter=add(wrap,'select');recountFilter.id='stockOpeningFilter';recountFilter.setAttribute('aria-label','အမှန်ရေတွက်မှု အခြေအနေ');for(const [v,label] of [['all','အားလုံး'],['uncounted','မရေတွက်ရသေး'],['counted','ရေတွက်ပြီး']]){const o=add(recountFilter,'option',label);o.value=v;}root.before(wrap);}
 by('stockOpeningFilterWrap').hidden=!recountActive;if(!recountActive)recountFilter.value='all';
 function stockRows(){if(e!==epoch||t!==token)return;const q=(search.value??'').trim().toLocaleLowerCase();const f=filter.value||'all',limit=custom.value;const visible=rows.filter(r=>(stockSupplier==='ALL'||(stockSupplier==='UNASSIGNED'?!r.suppliers?.length:r.suppliers?.includes(stockSupplier)))&&[r.sku,r.name,r.variantKey,...(r.suppliers??[])].some(x=>String(x??'').toLocaleLowerCase().includes(q))&&(f==='all'||expClass(r)===f)&&(!recountActive||recountFilter.value==='all'||(recountFilter.value==='uncounted'&&r.openingCountConfirmed===0)||(recountFilter.value==='counted'&&r.openingCountConfirmed===1))&&(!limit||(validExpiry(r.expiryDate)??'9999-99-99')<=limit));root.replaceChildren();add(root,'p','ပစ္စည်း/အရောင်ခွဲ '+visible.length+' ကြောင်း');const table=add(root,'table');table.style.cssText='width:100%;min-width:700px;border-collapse:collapse;font-size:.78rem';const heading=add(table,'tr');for(const x of ['စဉ်','ပုံ','SKU','ပစ္စည်း','အရောင်','လက်ကျန်','သက်တမ်းကုန်ရက်',...(recountActive?['ရေတွက်မှု']:[]),'လုပ်ဆောင်ရန်']){const th=add(heading,'th',x);th.style.cssText='color:#fde047;padding:8px;border-bottom:1px solid #475569';}
 for(const [index,row] of visible.entries()){const tr=add(table,'tr');tr.style.borderBottom='1px solid #334155';add(tr,'td',visible.length-index);const image=add(add(tr,'td'),'img');image.alt='ပစ္စည်းပုံ';image.loading='lazy';image.referrerPolicy='no-referrer';image.style.cssText='width:38px;height:38px;border-radius:5px;object-fit:cover';let url='/original/logo.webp';try{const u=new URL(row.image);if(u.protocol==='https:'&&!u.username&&!u.password)url=u.href;}catch{}image.src=url;image.onerror=()=>{image.onerror=null;image.src='/original/logo.webp';};for(const [x,color] of [[row.sku,'#38bdf8'],[row.name,'#fff'],[row.variantKey||'—','#e2e8f0'],[(stockStaleProducts.has('*')||stockStaleProducts.has(row.productId))?'—':String(row.available),row.available===0?'#ef4444':'#34d399'],[validExpiry(row.expiryDate)??'—',expClass(row)==='expired'?'#f87171':'#e2e8f0']]){const td=add(tr,'td',x);td.style.cssText='padding:7px;color:'+color;}if(recountActive){const td=add(tr,'td',(stockStaleProducts.has('*')||stockStaleProducts.has(row.productId))?'Refresh လိုသည်':row.openingCountConfirmed===1?'✓ ရေတွက်ပြီး':row.openingCountConfirmed===0?'မရေတွက်ရသေး':'မသိရသေး');td.style.cssText='padding:7px;color:'+(row.openingCountConfirmed===1?'#34d399':'#f0d29b');}
 const actions=add(tr,'td');const b=btn(actions,recountActive?'အမှန်ရေတွက်မည်':'Stock ချိန်ညှိမည်',()=>window.openStockAdjustmentModal(row.productId,row.variantKey));b.style.cssText='background:#059669;color:#fff;border-radius:7px;white-space:nowrap';if(recountActive&&row.variantKey===''){btn(actions,'အရောင်ထည့်မည်',()=>{if(adminReady&&e===epoch&&t===token){tab('productsTab');products.open(row.productId);}});}else if(recountActive&&row.openingCountConfirmed===0&&rows.filter(x=>x.productId===row.productId&&x.variantKey&&x.openingCountConfirmed===0).length>1){btn(actions,'အရောင်အားလုံးရေတွက်မည်',()=>window.openStockAdjustmentModal(row.productId,undefined,{batch:true}));}}}
 const stockCtl=by('stockTab'),stockButton=name=>[...stockCtl.querySelectorAll('button')].find(b=>b.textContent.trim()===name),bindStock=(name,fn)=>{const b=stockButton(name);if(b){b.disabled=false;b.removeAttribute('aria-disabled');b.onclick=()=>{if(adminReady&&e===epoch&&t===token)fn(b);};}return b;};
 const stockCsvCell=v=>{let x=String(v??'');if(/^[=+@\-\t\r\n]/.test(x.trimStart())||/^[\t\r\n]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';};
 const stockExport=bindStock('Stock Excel',()=>{if(stockSnapshotPartial||stockStaleProducts.size){status('Stock အမှန်စာရင်းကို Refresh လုပ်ပြီးမှ Export ထုတ်ပါ။');return;}const content=[['SKU','Name','Variant','Available','Expiry','Supplier',...(recountActive?['Opening count confirmed']:[])],...rows.map(x=>[x.sku,x.name,x.variantKey,x.available,x.expiryDate,(x.suppliers??[]).join(' | '),...(recountActive?[x.openingCountConfirmed===1?'Confirmed':x.openingCountConfirmed===0?'Not counted':'Unknown']:[])])].map(r=>r.map(stockCsvCell).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob(['\ufeff'+content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Tolimoli-Stock.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});if(stockExport)stockExport.textContent='Stock Excel';
 bindStock('ရှင်းမည်',()=>{search.value='';filter.value='all';custom.value='';recountFilter.value='all';stockSupplier='ALL';products.resetStockSupplier?.();stockRows();});
 bindStock('Stock PDF',()=>{if(stockSnapshotPartial||stockStaleProducts.size){status('Stock အမှန်စာရင်းကို Refresh လုပ်ပြီးမှ PDF ထုတ်ပါ။');return;}document.body.classList.add('tlm-print-stock-only');window.print();document.body.classList.remove('tlm-print-stock-only');});
 for(const [el,event] of [[search,'oninput'],[filter,'onchange'],[custom,'onchange'],[recountFilter,'onchange']]){el.disabled=false;el[event]=stockRows;}renderStockCurrent=stockRows;stockRows();
 products.render(inventory.rows,inventory.categories??[],inventory.categoryVersion,inventory.generalInstallOffer??null);
 applyScopedStock=(productId,result)=>{
  if(e!==epoch||t!==token||result?.ok!==true||result.productId!==productId||!Array.isArray(result.rows)||!result.rows.length)return false;
  const fresh=result.rows,old=inventory.rows.filter(x=>x.productId===productId),seen=new Set();
  if(!old.length||fresh.some(x=>x.productId!==productId||typeof x.variantKey!=='string'||seen.has(x.variantKey)||(seen.add(x.variantKey),false)||!Number.isSafeInteger(x.available)||x.available<0||!Number.isSafeInteger(x.version)||x.version<0||!Number.isSafeInteger(x.metadataVersion)||x.metadataVersion<0||typeof x.archived!=='boolean'||(recountActive?![0,1].includes(x.openingCountConfirmed):x.openingCountConfirmed!==null)))return false;
  for(const x of fresh){const prior=old.find(p=>p.variantKey===x.variantKey);if(prior&&(x.version<prior.version||x.metadataVersion<prior.metadataVersion))return false;}
  const start=inventory.rows.findIndex(x=>x.productId===productId),remaining=inventory.rows.filter(x=>x.productId!==productId);remaining.splice(start,0,...fresh);inventory.rows=remaining;rows.splice(0,rows.length,...remaining.filter(x=>!x.archived));
  stockStaleProducts.delete(productId);stockSnapshotPartial=true;stockRows();products.refreshStockRows(inventory.rows,stockStaleProducts.size>0);
  activate.disabled=true;
  if(stockStaleProducts.size){invalidateStockDisplay(null);return true;}
  const totals=new Map();for(const x of rows)totals.set(x.productId,(totals.get(x.productId)??0)+x.available);
  by('summaryStockLeft').textContent=[...totals.values()].reduce((n,x)=>n+x,0).toLocaleString('en-US')+' ခု';
  by('summaryStockLow').textContent=[...totals.values()].filter(x=>x<=5).length.toLocaleString('en-US')+' မျိုး';
  for(const id of ['summaryStockIn','summaryStockSold','summaryStockDamaged'])by(id).textContent='—';
  if(recountActive&&!recountBox.hidden)recountText.textContent='ဖတ်ထားသော Stock စာရင်း: အမှန်ရေတွက်ပြီး '+rows.filter(x=>x.openingCountConfirmed===1).length+' / '+rows.length+' · Checkout မဖွင့်မီ Refresh ဖြင့် အမှန်ပြန်စစ်ပါ။';
  stockFreshnessNotice('ပြင်ထားသော SKU ကိုသာ ပြန်ဖတ်ပြီးပါပြီ။ ကျန်စာရင်းများနှင့် စုစုပေါင်းလှုပ်ရှားမှုများကို အမှန်ပြန်စစ်ရန် Refresh နှိပ်ပါ။');
  return true;
 };
 renderGroupInstall(inventory.communityInstallOffer??null);const [historyOk,recountOk]=await Promise.all([historyTask,recountTask]);if(e!==epoch||t!==token)return;mainOrderRoot.hidden=historyOk;return {historyOk,recountOk};
}
function logout(){orderPresentationInstaller.clear();orderPresentationDetails.open=false;notifications.clear();emergencySection.hidden=true;emergencyUi.clear();workbookCounts?.clear();renderGroupInstall(null);ownerCommunity.clear();++epoch;++stockPolicyLoading;stockSupplier='ALL';renderStockCurrent=()=>{};applyScopedStock=null;refreshQueue=Promise.resolve();stockStaleProducts.clear();stockSnapshotPartial=false;stockFreshnessNotice('');if(stockPolicySave)stockPolicySave.disabled=true;if(stockMin)stockMin.value='';if(stockMode)stockMode.value='';if(presetRoot)presetRoot.replaceChildren();++logisticsLoading;++discountsLoading;++articleLoading;++bannersLoading;bannerRoot.replaceChildren();logisticsRoot.replaceChildren();discountsRoot.replaceChildren();artRoot.replaceChildren();token=null;adminReady=false;verifiedOwner=false;initialLoadBusy=false;pass.value='';hidePassword();if(dedicated){email.value='';phase('login');}recountBox.hidden=true;recountText.textContent='';activate.disabled=true;history.clear();for(const id of ['codReconciliationBox','stockLedgerBox','adminAuditTrailBox'])by(id)?.replaceChildren();admin?.clear();products.clear();ownerChat.clear();mainOrderRoot.replaceChildren();by('adminStockTableContainer').replaceChildren();if(by('stockOpeningFilterWrap'))by('stockOpeningFilterWrap').hidden=true;if(by('stockOpeningFilter'))by('stockOpeningFilter').value='all';for(const id of ['originalFinanceScope','originalMovementScope','summaryCodPending','summaryCodSettled','summaryCodReturned','summaryStockIn','summaryStockSold','summaryStockDamaged','summaryStockLeft','summaryStockLow']){const e=by(id);if(e)e.textContent='—';}for(const id of ['adminModal','adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])close(id);by('adjProductInfo').textContent='';login.hidden=false;ownerActions.hidden=true;status(message('Owner logged out'));}
async function loadVerifiedDashboard(initialRecount){
 if(initialLoadBusy||!verifiedOwner||!token)return;const e=epoch,t=token;initialLoadBusy=true;
 if(dedicated&&!adminReady){phase('loading');ownerActions.hidden=true;}
 status('အကောင့် အတည်ပြုပြီးပါပြီ။ Dashboard စာရင်းများ ဖတ်နေပါသည်…');
 try{const result=await refresh({initialRecount});if(e!==epoch||t!==token||!result)return;
  const first=!adminReady;adminReady=true;login.hidden=true;ownerActions.hidden=dedicated;
  if(first){tab('ordersTab');phase('ready');open('adminModal');}else if(by('ordersTab').classList.contains('active'))void notifications.refresh();
  status(result.historyOk&&result.recountOk?message('Owner verified'):'စာရင်းအချို့ ဖတ်မရသေးပါ။ Refresh ဖြင့် ပြန်စစ်နိုင်ပါသည်။');
 }catch(err){if(e!==epoch||t!==token)return;if(['identity_required','owner_required'].includes(err?.message)){logout();status('ပိုင်ရှင်အကောင့် ပြန်ဝင်ပေးပါ။');}else{if(dedicated&&!adminReady){phase('retry');ownerActions.hidden=false;}status('အကောင့် အတည်ပြုပြီးပါပြီ။ စာရင်းဖတ်မရသေးပါ။ Refresh နှိပ်ပြီး ပြန်စစ်ပါ။');}}
 finally{if(e===epoch)initialLoadBusy=false;}
}
const loginButton=btn(login,test?'Test owner login':'Owner login',()=>{});
loginButton.type='submit';loginButton.onclick=null;
if(dedicated){const clear=btn(login,'ဖြည့်ထားတာ ရှင်းမည်',()=>{email.value='';pass.value='';hidePassword();email.focus();});clear.className='tlm-entry-clear';}
login.onsubmit=async event=>{
 event.preventDefault();if(loginBusy||token)return;
 const account=email.value.trim(),password=pass.value;if(!account||!password){status('Email နှင့် Password ထည့်ပေးပါ။');return;}
 loginBusy=true;email.disabled=pass.disabled=loginButton.disabled=true;loginButton.textContent='ဝင်ရောက်နေပါသည်…';login.setAttribute('aria-busy','true');status('ပိုင်ရှင်အကောင့် စစ်ဆေးနေပါသည်…');const e=++epoch;pass.value='';hidePassword();
 try{
  if(test&&account!==profile.ownerEmail)throw Error('identity_required');
  let r;
  for(let attempt=0;attempt<2;attempt++){
   if(e!==epoch)return;
   try{r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(profile.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account,password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});}
   catch(err){if(attempt===0){await new Promise(resolve=>setTimeout(resolve,250));continue;}throw err;}
   if(attempt===0&&[502,503,504].includes(r.status)){await new Promise(resolve=>setTimeout(resolve,250));continue;}break;
  }
  const j=await r.json();if(e!==epoch)return;if(!r.ok||(test&&j.localId!==profile.ownerUid)||!j.idToken)throw Error(r.status>=500?'connection_unconfirmed':'identity_required');
  token=j.idToken;
  // A provider token alone is not proof of owner privileges. Authenticate
  // through the existing owner-only endpoint before showing owner controls.
  const opening=await call({type:'stock_recount_status'});if(e!==epoch||!token)return;
  verifiedOwner=true;login.hidden=true;ownerActions.hidden=dedicated;
  await loadVerifiedDashboard(opening);
 }catch(err){if(e===epoch){logout();status(['identity_required','owner_required'].includes(err?.message)?'ပိုင်ရှင်အကောင့် အတည်မပြုနိုင်ပါ။ Email နှင့် Password ပြန်စစ်ပါ။':'ချိတ်ဆက်မှု အတည်မပြုနိုင်သေးပါ။ ပြန်ဝင်ကြည့်ပါ။');}}
 finally{loginBusy=false;email.disabled=pass.disabled=loginButton.disabled=false;loginButton.textContent=test?'Test owner login':'Owner login';login.removeAttribute('aria-busy');}
};
if(!dedicated)btn(ownerActions,test?'Admin Test Dashboard':'Admin Dashboard',()=>{if(adminReady){tab('ordersTab');open('adminModal');}else loadVerifiedDashboard();});
btn(ownerActions,'Refresh',()=>loadVerifiedDashboard());btn(ownerActions,'ထွက်မည်',logout);
if(workspaceActions){const refreshDashboard=btn(workspaceActions,'↻ Refresh',async()=>{if(initialLoadBusy)return;refreshDashboard.disabled=true;try{await loadVerifiedDashboard();}finally{refreshDashboard.disabled=false;}});refreshDashboard.id='ownerWorkspaceRefresh';const exit=btn(workspaceActions,'ထွက်မည်',logout);exit.id='ownerWorkspaceLogout';}
function enable(selector,fn){const e=document.querySelector(selector);if(e){e.disabled=false;e.removeAttribute('aria-disabled');e.onclick=()=>{if(adminReady)return fn();};}}
enable('[data-tlm-action="owner-stock-confirm"]',()=>window.confirmStockAdjustment());enable('#btnSaveDetailVoucher',()=>admin.submit());enable('[data-tlm-action="owner-order-edit"]',()=>window.openOrderEditModal(by('invOrderId').textContent));enable('[data-tlm-action="owner-save-edit"]',()=>window.saveOrderEdits());
by('dtlOrderStatusSelect').onchange=()=>{if(adminReady)admin.preview(by('dtlOrderStatusSelect').value);};
for(const id of ['adminOrderDetailModal','orderEditModal','stockAdjustmentModal'])enable('#'+id+' .modal-close',()=>{close(id);if(id!=='stockAdjustmentModal')admin.clear();open('adminModal');});
window.addEventListener('pagehide',logout);
