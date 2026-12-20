'use strict';
var orders=[];
var currentActiveOrderForDetail=null;
const email=document.getElementById('email');
const password=document.getElementById('password');
const login=document.getElementById('testLogin');
const loginButton=document.getElementById('signIn');
const logout=document.getElementById('signOut');
const orderButtons=[...document.querySelectorAll('[data-order]')];
const detail=document.getElementById('adminOrderDetailModal');
const help=document.getElementById('help');
let key, session, loginVersion=0, requestVersion=0, selected;
window.getAdminToken=()=>session && session.expires>Date.now()?session.marker:'';
function handleOrderStatusChangePreview(){}
function populateStationSelectOptions(){}
function formatExactDateTime(date){return date;}
function openModal(id){document.getElementById(id).classList.add('active');}
    function openOrderDetailModal(orderId) {
      const o = orders.find(x => x.id === orderId);
      if (!o) return;
      currentActiveOrderForDetail = o;

      document.getElementById('dtlOrderStatusSelect').value = o.status || 'အော်ဒါလက်ခံရရှိ (Pending)';
      handleOrderStatusChangePreview(o.status || 'အော်ဒါလက်ခံရရှိ (Pending)');

      document.getElementById('dtlBusLine').value = o.busLineName || '';
      if (document.getElementById('dtlStationPhone')) document.getElementById('dtlStationPhone').value = o.stationPhone || '';
      if (document.getElementById('dtlStationAddress')) document.getElementById('dtlStationAddress').value = o.stationAddress || '';
      document.getElementById('dtlVoucherNo').value = o.voucherNo || '';
      document.getElementById('dtlVoucherFile').value = '';
      populateStationSelectOptions();

      const rBox = document.getElementById('cancelRemarkBox');
      const rInp = document.getElementById('dtlCancelRemark');
      if (rBox && rInp) {
        if (String(o.status).includes('Returned') || String(o.status).includes('Cancel')) {
          rBox.style.display = 'block';
          rInp.value = o.cancelRemark || '';
        } else {
          rBox.style.display = 'none';
          rInp.value = '';
        }
      }

      const prevBox = document.getElementById('dtlVoucherPreviewArea');
      if (prevBox) {
        const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
        prevBox.innerHTML = o.voucherImgUrl ? `
          <div style="font-size:10.5px; color:#38bdf8; margin-bottom:3px;">လက်ရှိ ဘောင်ချာပုံ:</div>
          <a href="${esc(o.voucherImgUrl)}" target="_blank"><img src="${esc(o.voucherImgUrl)}" style="max-height:100px; border-radius:4px; border:1px solid #475569;"></a>
        ` : '<span style="font-size:10.5px; color:#94a3b8;">ဘောင်ချာပုံ မတင်ရသေးပါ</span>';
      }

      document.getElementById('invOrderId').innerText = o.id;
      document.getElementById('invDateTime').innerText = formatExactDateTime(o.date);
      document.getElementById('invCustName').innerText = o.customer;
      document.getElementById('invCustPhone').innerText = o.phone;
      document.getElementById('invCustAddress').innerText = o.address;
      document.getElementById('invPaymentMethod').innerText = o.payment;
      document.getElementById('invDeliName').innerText = o.deliveryService || 'Deli';
      document.getElementById('invDeliFee').innerText = (o.deliveryFee || 0).toLocaleString();
      document.getElementById('invDiscount').innerText = (o.discountAmount || 0).toLocaleString();
      document.getElementById('invSubTotal').innerText = (o.subTotal || o.total).toLocaleString();
      document.getElementById('invGrandTotal').innerText = Number(o.total).toLocaleString();

      const noteRow = document.getElementById('invSpecialNoteRow');
      if (noteRow) noteRow.innerHTML = o.specialNote ? `အထူးမှာကြားချက်: ${(typeof window.escapeHtml==='function'?window.escapeHtml(o.specialNote):String(o.specialNote).replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>'))}` : '';

      const tbody = document.getElementById('invItemsBody');
      tbody.innerHTML = (o.items || []).map(i => {
          const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
          return `
        <tr style="border-bottom:1px solid #ddd;">
          <td style="padding:2px 0;">${esc(i.name)} ${i.sku ? '('+esc(i.sku)+')' : ''}</td>
          <td style="text-align:center;">${i.qty}</td>
          <td style="text-align:right;">${(i.price * i.qty).toLocaleString()} Ks</td>
        </tr>
      `;
      }).join('');

      // Keep adminModal open underneath so Back/X returns step-by-step to Orders list

    openModal('adminOrderDetailModal');
    const dtlM = document.getElementById('adminOrderDetailModal');
    if (dtlM) {
      dtlM.classList.add('active');
      dtlM.style.setProperty('display', 'flex', 'important');
      dtlM.style.setProperty('z-index', '2147483647', 'important');
    }
  }


const exportPanel=document.getElementById('qaExportPanel');
const exportImage=document.getElementById('qaExportImage');
const exportButton=document.getElementById('qaExport');
const shareButton=document.getElementById('qaShare');
const download=document.getElementById('qaDownload');
const actionStatus=document.getElementById('qaWaybillStatus');
let exportUrl, exportFile, exporting=false;
function sayWaybill(message) {
    actionStatus.textContent=message;
    actionStatus.hidden=!message;
}
function clearExport() {
    exportPanel.hidden=true;
    shareButton.hidden=true;
    exportImage.removeAttribute('src');
    download.removeAttribute('href');
    if(exportUrl)URL.revokeObjectURL(exportUrl);
    exportUrl=undefined;
    exportFile=undefined;
    sayWaybill('');
}
document.getElementById('qaPrint').addEventListener('click',event=>{
    if(!event.isTrusted || !window.getAdminToken() || !currentActiveOrderForDetail ||
       !detail.classList.contains('active')) return;
    if(document.documentElement.dataset.m810Native!=='preview-v3') {
        sayWaybill('M810 ဖြင့်ထုတ်ရန် Tolimoli Android Preview app မှာ ဖွင့်ပါ။ ပုံသိမ်းရန် Share / Save ကို သုံးပါ။');
        return;
    }
    location.assign('/online-qa/native-print');
});
exportButton.addEventListener('click',async event=>{
    if(!event.isTrusted || exporting || !window.getAdminToken() || !currentActiveOrderForDetail) return;
    clearExport();
    exporting=true;
    exportButton.disabled=true;
    let expected=-1;
    try {
        const id=selected;
        const ok=await window.refreshSelectedQaOrder();
        if(!ok || selected!==id || !currentActiveOrderForDetail) return;
        expected=requestVersion;
        const order=currentActiveOrderForDetail;
        const {renderWaybillRaster}=await import('/js/m810-waybill-raster.mjs');
        const canvas=await renderWaybillRaster(order,{widthDots:512,maxHeightDots:672});
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!blob)throw Error('PNG unavailable');
        if(expected!==requestVersion || order!==currentActiveOrderForDetail || !window.getAdminToken()) return;
        exportFile=new File([blob],id+'-TEST-waybill.png',{type:'image/png'});
        exportUrl=URL.createObjectURL(exportFile);
        exportImage.src=exportUrl;
        download.href=exportUrl;
        download.download=exportFile.name;
        exportPanel.hidden=false;
        shareButton.hidden=!(navigator.canShare?.({files:[exportFile]}));
    } catch {
        if(expected===requestVersion) sayWaybill('ပုံမသိမ်းနိုင်ပါ။ အော်ဒါကို ပြန်ဖွင့်ပြီး ထပ်စမ်းပါ။');
    } finally {
        exporting=false;
        exportButton.disabled=false;
    }
});
shareButton.addEventListener('click',async event=>{
    if(!event.isTrusted || !exportFile || !window.getAdminToken() || !navigator.canShare?.({files:[exportFile]}))return;
    try { await navigator.share({files:[exportFile]}); }
    catch(error) { if(error?.name!=='AbortError')sayWaybill('Share မရပါ။ ပုံသိမ်းမည် ကို သုံးပါ။'); }
});
function closeOrder() {
    requestVersion++;
    clearExport();
    selected=undefined;
    orders=[];
    currentActiveOrderForDetail=null;
    detail.classList.remove('active');
    detail.style.setProperty('display','none','important');
    for(const button of orderButtons)button.setAttribute('aria-pressed','false');
}
function syncControls(){
    login.hidden=Boolean(session);
    logout.hidden=!session;
    for(const button of orderButtons)button.disabled=!session;
}
function signOut(message='Test Login ဝင်ပါ။'){
    session=undefined;
    loginVersion++;
    closeOrder();
    password.value='';
    loginButton.disabled=!key;
    syncControls();
    help.textContent=message;
}
async function loadOrder(id) {
    if (!/^QA-DEMO-0[12]$/u.test(id||'') || !window.getAdminToken()) return false;
    closeOrder();
    selected=id;
    const version=requestVersion;
    const activeSession=session;
    help.textContent='Test Firebase ကနေ အော်ဒါဖတ်နေပါတယ်…';
    try {
        const response=await fetch('/online-qa/order/'+id,{method:'GET',cache:'no-store',redirect:'error',
            headers:{Authorization:'Bearer '+activeSession.token}});
        if (requestVersion!==version || session!==activeSession || !window.getAdminToken()) return false;
        if(!response.ok){
            if(response.status===401 || response.status===403) signOut('Test အော်ဒါဖတ်ခွင့်မရှိပါ။ Test account နဲ့ ပြန်ဝင်ပါ။');
            else help.textContent='Test Firebase က အော်ဒါမဖတ်နိုင်ပါ။ Printer ဆီ မပို့ပါ။';
            return false;
        }
        const body=await response.json();
        if(requestVersion!==version || session!==activeSession || !window.getAdminToken())return false;
        const order=body?.orders?.[0];
        if(body.source!=='test-firebase'||body.orders.length!==1||order?.id!==id)throw Error('Bad test record');
        orders=[order];
        openOrderDetailModal(id);
        for(const button of orderButtons)button.setAttribute('aria-pressed',String(button.dataset.order===id));
        help.textContent='Test Firebase မှ ဖတ်ပြီးပါပြီ။ အောက်က Waybill ခလုတ်ကို နှိပ်ပါ။';
        return true;
    }catch{
        if(requestVersion===version)help.textContent='Test Firebase က အော်ဒါမဖတ်နိုင်ပါ။ Printer ဆီ မပို့ပါ။';
        return false;
    }
}
window.refreshSelectedQaOrder=()=>{
    if(!selected||!currentActiveOrderForDetail||!detail.classList.contains('active')) return Promise.resolve(false);
    return loadOrder(selected);
};
document.getElementById('clearOrder').addEventListener('click',()=>{
    closeOrder();
    help.textContent='စမ်းသပ်အော်ဒါ ရွေးပါ။';
});
for(const button of orderButtons)button.addEventListener('click',()=>void loadOrder(button.dataset.order));
logout.addEventListener('click',()=>signOut());
login.addEventListener('submit',async event=>{
    event.preventDefault();
    if (!key || loginButton.disabled || !email.checkValidity() || !password.checkValidity()) return;
    const version=++loginVersion;
    loginButton.disabled=true;
    const payload={email:email.value.trim(),password:password.value,returnSecureToken:true};
    password.value='';
    try{
        const target='https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key);
        const response=await fetch(target,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
            headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        if(!response.ok)throw Error('Test sign-in refused');
        const data=await response.json();
        if(version!==loginVersion)return;
        const token=data.idToken;
        if(typeof token!=='string'||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/u.test(token))throw Error('Bad session');
        const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
        if (claims.aud!=='tolimoli-myanmar-test'||claims.iss!=='https://securetoken.google.com/tolimoli-myanmar-test'||
           !Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000) throw Error('Wrong project');
        // Keep only the short-lived ID token in memory; Rules enforce the actual read.
        session={token,expires:claims.exp*1000,marker:'test-session-'+version};
        closeOrder();
        syncControls();
        help.textContent='စမ်းသပ်အော်ဒါတစ်ခု ရွေးပါ။';
    }catch{
        if(version===loginVersion)signOut('Test Login မဝင်နိုင်ပါ။ Test account ကို စစ်ပါ။');
    }finally {
        if(version===loginVersion)loginButton.disabled=false;
    }
});
loginButton.disabled=true;
syncControls();
help.textContent='Test Login ကို စစ်နေပါတယ်…';
void fetch('/online-qa/config',{cache:'no-store',redirect:'error'}).then(async response=>{
    if(!response.ok)throw Error('No test configuration');
    const config=await response.json();
    if(config.projectId!=='tolimoli-myanmar-test'||!/^AIza[\w-]{35}$/u.test(config.apiKey))throw Error('Invalid test configuration');
    key=config.apiKey;
    loginButton.disabled=false;
    help.textContent='Test Firebase account နဲ့ ဝင်ပါ။ Live login မသုံးပါနဲ့။';
}).catch(()=>{
    help.textContent='Test Firebase Login ပြင်ဆင်နေဆဲပါ။ Live login မသုံးပါနဲ့။';
});
