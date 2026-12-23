import './admin-runtime.mjs';
import {installStorefrontCatalog} from '../client/existing-storefront-ui.mjs';
import {createCheckoutClient} from '../client/checkout-client.mjs';
import {installCheckoutButton,captureCheckout} from '../client/existing-checkout-ui.mjs';
import {installReceiptUi} from '../client/existing-receipt-ui.mjs';
// Original storefront guest entrypoint, synthetic QA contact and policy only.
// All cashier/client mutations use the exact new checkout journal, not old JS.
const by=x=>document.getElementById(x),txt=(id,v)=>{const e=by(id);if(e)e.textContent=String(v);},fmt=x=>Number(x).toLocaleString('en-US')+' Ks';
let cart=[],policy=null,carrier=null,town=null,payment='cod',confirmed=null,quote=null,step=1,generation=0,busy=false;
const note=s=>{const e=by('originalStatus');e.hidden=false;e.textContent=s;};
const open=id=>by(id)?.classList.add('active'),close=id=>by(id)?.classList.remove('active');
const add=(root,tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;root.append(e);return e;};
const button=(root,label,fn)=>{const b=add(root,'button',label,'btn-secondary');b.type='button';b.onclick=fn;return b;};
const client=createCheckoutClient(),receipt=installReceiptUi({target:window,doc:document,client,onNotice:note});
const send=async(path,body)=>{const r=await fetch('/api/business/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.code||'unconfirmed');return j;};
function invalid(){quote=null;generation++;txt('cartTotalPrice','—');txt('stickyCartTotalPrice','—');}
function showCart(){
 const root=by('cartItemsList');root.replaceChildren();
 for(const item of cart){const line=add(root,'div',undefined,'cart-item');add(line,'span',item.product.name+' × '+item.qty+' · '+fmt(item.product.price*item.qty));button(line,'−',()=>change(item,-1));button(line,'+',()=>change(item,1));}
 txt('tlmCartBadge',cart.reduce((n,x)=>n+x.qty,0));txt('cartSubTotal',fmt(cart.reduce((n,x)=>n+x.qty*x.product.price,0)));open('cartModal');renderStep(1);
}
function change(item,d){const next=item.qty+d;if(next>Math.min(item.product.stock,2)){note('TEST လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်');return;}item.qty=next;cart=cart.filter(x=>x.qty>0);invalid();showCart();}
function addLine(line,product){if(confirmed){note('ပြေစာကို အရင်စစ်ပြီး TEST အော်ဒါအသစ်ကို ရွေးပါ။');return;}if(product.id!=='QA-P1')return;const item=cart.find(x=>x.id===line.id&&x.color===line.color);if(item)change(item,1);else{cart.push({...line,product});invalid();showCart();}}
function details(p){txt('detailTitle',p.name);txt('detailSku',p.sku);txt('detailPrice',fmt(p.price));txt('detailStock',p.stock+' ခု');txt('detailDescription',p.description||'TEST ONLY');const root=by('detailMediaContainer');root.replaceChildren();const im=add(root,'img');im.src='/original/logo.webp';im.alt=p.name;by('detailAddToCartBtn').disabled=!p.stock;by('detailAddToCartBtn').onclick=()=>{close('productDetailModal');addLine({id:p.id,color:p.colorVariants.find(x=>x.qty>0)?.color||'',qty:1},p);};open('productDetailModal');}
function renderDelivery(){const tabs=by('tlmDeliCompanyTabs');tabs.replaceChildren();for(const c of policy?.companies||[]){button(tabs,c.name,()=>{carrier=c;town=null;by('custTownshipInput').value='';by('tlmTownshipSearch').value='';invalid();renderTowns();});}renderTowns();}
function renderTowns(){const root=by('tlmTownshipResults');root.replaceChildren();const query=by('tlmTownshipSearch').value.toLowerCase();for(const t of carrier?.townDetails||[])if(t.name.toLowerCase().includes(query)){button(root,t.name+' · '+fmt(t.fee),()=>{town=t;by('custTownshipInput').value=t.name;by('tlmTownshipSearch').value=t.name;by('tlmTownshipSearchClear').hidden=false;invalid();txt('cartDeliveryFeeText',fmt(t.fee));});}}
by('tlmTownshipSearch').oninput=()=>{town=null;by('custTownshipInput').value='';invalid();renderTowns();};
by('tlmTownshipSearchClear').onclick=()=>{town=null;by('custTownshipInput').value='';by('tlmTownshipSearch').value='';by('tlmTownshipSearchClear').hidden=true;invalid();renderTowns();};
function renderStep(n){step=n;by('cartModal').classList.toggle('tlm-checkout-step-2',n===2);by('checkoutStep1').style.display=n===1?'block':'none';by('checkoutStep2').style.display=n===2?'block':'none';by('tlmCheckoutBackBtn').hidden=n===1;by('btnSubmitOrder').textContent=n===1?'ငွေပေးချေမှု ဆက်လုပ်မည်':'TEST အော်ဒါ တင်လိုက်မည်';for(const e of document.querySelectorAll('#checkoutStepIndicator .tlm-step'))e.classList.toggle('is-current',Number(e.dataset.step)===n);}
const state=()=>({cart:cart.map(({product,...line})=>line),display:{grandTotal:quote?.total??0},deliveryConfig:policy,deliveryName:carrier?.name,member:null,couponCode:null,pointsUsed:0,gift:null,selectedPayment:payment,taxi:false});
async function review(){if(!cart.length||!town||!carrier){note('TEST ပစ္စည်းနှင့် မြို့နယ်ကို ရွေးပါ။');return false;}const seq=++generation,base=cart.reduce((n,x)=>n+x.qty*x.product.price,0)+town.fee;
 const input={cart:cart.map(({product,...line})=>line),contact:{customer:'TEST receiver',phone:'09000000000',address:'TEST ONLY',specialNote:''},pricing:{shipping:{carrierId:carrier.id,township:town.name},payment:payment==='cod'?'COD':'Banking',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},expectedTotal:base};
 await send('guest',{});const id='ORD-'+new Date(Date.now()+6.5*3600000).toISOString().slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().replaceAll('-','');
 const r=await send('quote',{id,...input});if(seq!==generation||!Number.isSafeInteger(r.total))return false;
 quote=r;for(const [id,v] of Object.entries({cartSubTotal:r.subtotal,cartDiscountText:r.discount,cartDeliveryFeeText:r.deliveryFee,cartTotalPrice:r.total,stickyCartTotalPrice:r.total,tlmRecapFee:r.deliveryFee,tlmRecapSub:r.subtotal,tlmRecapGrand:r.total}))txt(id,fmt(v));txt('tlmRecapCompany',carrier.name);txt('tlmRecapTown',town.name);return true;}
function choosePay(p){if(!['cod','banking'].includes(p)){note('TEST တွင် COD/Banking သာ စမ်းပါ။ ငွေမလွှဲပါနှင့်။');return;}payment=p;invalid();for(const e of document.querySelectorAll('.payment-card'))e.classList.toggle('selected',e.id==='payMethod_'+p);by('slipUploadSection').style.display=p==='cod'?'none':'block';if(p==='cod'){by('slipFileInput').value='';by('slipTrxIdInput').value='';}else by('slipTrxIdInput').value='QA-PREPAID-20261223';}
const catalog=installStorefrontCatalog({target:window,doc:document,onAdd:addLine,onProduct:details,onPolicy:p=>{policy=p;renderDelivery();},onNotice:note});
const bridge=installCheckoutButton({target:window,doc:document,client,getState:state,onNotice:note,onReceipt:async({orderId})=>{confirmed=orderId;close('cartModal');await receipt.show(orderId);await catalog.load();}});
async function submit(){if(busy)return;busy=true;try{if(confirmed){await receipt.show(confirmed);return;}if(step===1){if(await review())renderStep(2);return;}const old=quote?.total;if(!await review())return;if(old!==quote.total){note('ကျသင့်ငွေ ပြောင်းလဲပါသည်။ ထပ်မံအတည်ပြုပါ။');return;}await bridge.submit();}catch{note('အော်ဒါအတည်ပြုချက် မရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{busy=false;}}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tlm-action]');if(!el)return;e.preventDefault();const a=el.dataset.tlmAction;
 if(a==='cart')showCart();else if(a==='submit')await submit();else if(a==='step-back')renderStep(1);else if(a.startsWith('payment:')){choosePay(a.split(':')[1]);try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}}else if(a.startsWith('close:'))close(a.slice(6));else if(a==='receipt-close')by('tlmReceiptModal').classList.remove('open');else if(a==='voucher')await window.tlmSaveReceiptNow();else if(a==='copy')await window.tlmCopyOrderId();else if(a==='search'||a==='close-search'){for(const id of ['tlmSearchOverlay','tlmSearchBackdrop'])by(id).classList.toggle('open',a==='search');if(a==='search')by('tlmOverlaySearchInput').focus();else by('tlmOverlaySearchInput').blur();}else if(a==='menu'||a==='close-menu')for(const id of ['tlmDrawerBackdrop','tlmMenuDrawer'])by(id).classList.toggle('open',a==='menu');else if(a==='privacy')document.body.classList.toggle('tlm-privacy-blur');else if(a==='home')window.scrollTo({top:0,behavior:'smooth'});else if(a==='exit'){document.body.replaceChildren();location.replace('/');}
});
by('originalNextOrder').onclick=async()=>{if(!confirmed)return;await client.nextOrder(confirmed);confirmed=null;cart=[];invalid();txt('tlmCartBadge','0');by('tlmReceiptModal').classList.remove('open');note('TEST အော်ဒါအသစ် ရွေးနိုင်ပါပြီ။');};
choosePay('cod');renderStep(1);
await catalog.load();
try{const r=await client.recover();if(r?.ok){confirmed=r.orderId;await receipt.show(confirmed);note('TEST အော်ဒါဟောင်း ပြန်တွေ့ပါပြီ။');}}catch{note('အရင်အော်ဒါ ပြန်စစ်ပါ။');}
