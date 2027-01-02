import {categoryContains,categoryImage,productImage as shareProductImage,shareControls,parseLanding,resolveCategory} from '../client/catalog-share.mjs';
import {profile} from './profile.mjs';
import {communityPanel} from '../client/community-ui.mjs';
import {installPrivateChatUi} from '../client/existing-chat-ui.mjs';
import {installStorefrontCatalog,setStorefrontImage,storefrontImagePlaceholder} from '../client/existing-storefront-ui.mjs';
import {codBadge,codState,prepaidOnly,renderCodWarnings} from '../client/buyer-cod-notice.mjs';
import {stockStatus,variantQty,availableToAdd,initialVariant,quantityControls} from '../client/buyer-stock.mjs';
import {createCheckoutClient,validTrackedOrderId} from '../client/checkout-client.mjs';
import {displayOrderId,verifiedTrackingNumber} from '../client/waybill-artwork.mjs';
import {installCheckoutButton,captureCheckout,captureCheckoutContact} from '../client/existing-checkout-ui.mjs';
import {installCheckoutPhoneValidation,checkoutPhoneMessage} from '../client/myanmar-phone.mjs';
import {installReceiptUi,paymentStateLabel} from '../client/existing-receipt-ui.mjs';
import {availablePayment,firstMobilePayment,renderPaymentDetails} from '../client/payment-details-ui.mjs';
import {mountDeliveryDirectory} from '../client/delivery-directory.mjs';
import {mountCheckoutDelivery,resolveConfiguredDelivery,renderCheckoutEstimate,renderConfirmedDeliveryQuote} from '../client/checkout-delivery-ui.mjs';
// Quick exit is privacy navigation, not the owner's Checkout control.
// Install before any async configuration/network work so the header works
// even on a slow connection. Hide sensitive content before navigation.
function installQuickExit(doc,loc){
 let exiting=false;
 doc.addEventListener('click',event=>{
  const target=event.target?.closest?.('[data-tlm-action="exit"]');
  if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(exiting)return;exiting=true;
  doc.body.style.setProperty('visibility','hidden','important');
  for(const media of doc.querySelectorAll('video,audio')){try{media.pause();}catch{}}
  for(const frame of doc.querySelectorAll('iframe'))frame.remove();
  doc.title='Page closed';
  doc.body.replaceChildren();
  // Fixed neutral destination; never include SKU, current URL, or user data.
  // Replaces this history entry, not other browser history or saved orders.
  loc.replace('https://www.google.com/');
 },true);
}
installQuickExit(document,location);
// Original storefront guest entrypoint, synthetic QA contact and policy only.
// All cashier/client mutations use the exact new checkout journal, not old JS.
const test=profile.rehearsal;const message=s=>test?'TEST '+s:s;
// The independent Google shopper authority is disabled by default. A client
// cannot select projects or keys; only the same-origin deployment gate can
// return the operator-pinned, public web-app configuration.
async function approvedGoogleConfig(){
 if(test||profile.googleAuth?.enabled!==true||location.origin!=='https://www.tolimolimyanmar.com')return null;
 try{
  const r=await fetch('/api/business/google-config',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(2500)});
  if(!r.ok)return null;const result=await r.json(),c=result?.config;
  if(result?.ok!==true||!c||Object.keys(c).length!==5||![c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey].every(v=>typeof v==='string')||
     !/^tolimoli-shopper-auth-[a-z0-9]{3,8}$/.test(c.projectId)||!(/^[1-9][0-9]{5,19}$/).test(c.projectNumber)||['735927568202','335018722434','863659181413'].includes(c.projectNumber)||c.projectId==='tolimoli-shopper-auth-qa24'||
     c.authDomain!==c.projectId+'.firebaseapp.com'||!/^1:[0-9]+:web:[a-f0-9]{12,64}$/.test(c.appId)||!c.appId.startsWith('1:'+c.projectNumber+':web:')||
     !/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey)||c.apiKey===profile.apiKey)return null;
  const keyBytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c.apiKey)));
  const keyHash=Array.from(keyBytes,v=>v.toString(16).padStart(2,'0')).join('');
  if(['1e81be18f59a7f2b33ff86a6e4a3f12d08af4931a65fa24ed583f4cdc53b4890','3e97309d5c6c797927666237c5981968bb273b70f1268824bf3d4c1f37c6db59'].includes(keyHash))return null;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey]))));
  const fingerprint=Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
  if(result.fingerprint!==fingerprint)return null;
  return Object.freeze({apiKey:c.apiKey,projectId:c.projectId,authDomain:c.authDomain,appId:c.appId});
 }catch{return null;}
}
let googleConfig=null;
// Optional account configuration never blocks the public catalog.
const googleConfigLoading=approvedGoogleConfig().then(config=>{googleConfig=config;return config;});
const GOOGLE_SDK='https://www.gstatic.com/firebasejs/13.5.1/';
let googleReady=null, googleLoading=null;
function prepareGoogleBuyer(){
 if(!googleConfig)return Promise.reject(Error('google_disabled'));
 if(googleReady)return Promise.resolve(googleReady);
 if(!googleLoading)googleLoading=Promise.all([import(GOOGLE_SDK+'firebase-app.js'),import(GOOGLE_SDK+'firebase-auth.js')]).then(async([appSdk,authSdk])=>{
  const app=appSdk.initializeApp(googleConfig,'tlm-customer-google');
  try{
   const auth=authSdk.initializeAuth(app,{persistence:authSdk.inMemoryPersistence,popupRedirectResolver:authSdk.browserPopupRedirectResolver});
   await auth.authStateReady();
   // Do not inherit a previously signed-in Firebase user.
   if(auth.currentUser)await authSdk.signOut(auth);
   googleReady={app,auth,appSdk,authSdk};return googleReady;
  }catch(e){await appSdk.deleteApp(app);throw e;}
 }).finally(()=>{googleLoading=null;});
 return googleLoading;
}

// Production owner UI is only initialized on the dedicated admin entry.
if(test||(['/admin/','/admin/index.html'].includes(location.pathname)&&document.getElementById('qa-original-marker')))await import('./admin-runtime.mjs');
const by=x=>document.getElementById(x),txt=(id,v)=>{const e=by(id);if(e)e.textContent=String(v);},fmt=x=>Number(x).toLocaleString('en-US')+' Ks';
let cart=[],policy=null,carrier=null,town=null,payment='cod',confirmed=null,quote=null,step=1,generation=0,busy=false,memberToken=null,memberProvider=null,member=null,memberEpoch=0,couponCode=null,pointsUsed=0,serverCodBlocked=false;
// Storefront-only layout: retain the existing controls and their IDs.
document.body.classList.add('tlm-shop-lux');
const cartModal=by('cartModal'),cartContent=cartModal.querySelector('.modal-content'),footer=by('checkoutStickyFooterBar'),status=by('originalStatus'),statusHome=document.createElement('div');
statusHome.id='shopStatusHome';statusHome.style.display='contents';by('productGrid').before(statusHome);statusHome.append(status);
const cartHead=document.createElement('div'),cartScroll=document.createElement('div');
cartHead.className='tlm-shop-cart-head';cartScroll.className='tlm-shop-cart-scroll';
const cartTitle=cartContent.querySelector('h3'),cartClose=cartContent.querySelector('.modal-close');
cartHead.append(by('tlmCheckoutBackBtn'),cartTitle,by('checkoutStepIndicator'),cartClose);
footer.remove();cartScroll.append(...cartContent.childNodes);cartContent.append(cartHead,cartScroll,footer);
function placeNotice(){
 const active=Array.from(document.querySelectorAll('.modal-overlay.active:not(#adminModal),#tlmReceiptModal.open')).filter(e=>!e.id.startsWith('admin')&&e.id!=='stockAdjustmentModal'&&e.id!=='orderEditModal').at(-1);
 const destination=active===cartModal?(cartModal.classList.contains('shop-cart-empty')?cartScroll:footer):active?.querySelector('.modal-content,.tlm-rcpt-card')||statusHome;
 if(status.parentElement!==destination)destination.append(status);
}
const note=s=>{placeNotice();status.hidden=false;status.textContent=s;status.classList.toggle('shop-home-recount',s.startsWith('ပစ္စည်းများ ကြည့်ရှုနိုင်ပါသည်'));};
const navIcons={home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',search:'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0', 'private-chat':'M21 11a8 8 0 0 1-8 8H4l2.5-4A8 8 0 1 1 21 11Z',cart:'M3 4h2l3 12h10l3-9H6M9 21h.01M18 21h.01',privacy:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',exit:'M11 4H4v16h7M10 12h11m-5-5 5 5-5 5'};
for(const el of document.querySelectorAll('.tlm-bottom-pill [data-tlm-action],.tlm-header-actions [data-tlm-action]')){const path=navIcons[el.dataset.tlmAction];if(!path)continue;const target=el.querySelector('.ico')||el,svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),line=document.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');line.setAttribute('d',path);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','1.7');line.setAttribute('stroke-linejoin','round');line.setAttribute('stroke-linecap','round');svg.append(line);target.replaceChildren(svg);}
const cartObserver=new MutationObserver(placeNotice);for(const modal of document.querySelectorAll('.modal-overlay,#tlmReceiptModal'))cartObserver.observe(modal,{attributes:true,attributeFilter:['class']});
const open=id=>by(id)?.classList.add('active'),close=id=>by(id)?.classList.remove('active');
const add=(root,tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;root.append(e);return e;};
const button=(root,label,fn)=>{const b=add(root,'button',label,'btn-secondary');b.type='button';b.onclick=fn;return b;};
const cartCodNotice=document.createElement('p');cartCodNotice.id='cartCodNotice';cartCodNotice.className='shop-cod-warning';cartCodNotice.hidden=true;cartCodNotice.setAttribute('role','status');by('cartItemsList').before(cartCodNotice);
const paymentCodNotice=document.createElement('p');paymentCodNotice.id='paymentCodNotice';paymentCodNotice.className='shop-cod-warning';paymentCodNotice.hidden=true;paymentCodNotice.setAttribute('role','status');by('payMethod_cod').parentElement.before(paymentCodNotice);
function renderCodPresentation(){return renderCodWarnings({cart,town,step,locale:shopLocale,serverBlocked:serverCodBlocked,cartNotice:cartCodNotice,paymentNotice:paymentCodNotice,codCard:test?null:by('payMethod_cod')});}
// Move only the public storefront DOM. Keep search and legacy controls' IDs.
const container=by('productGrid').parentElement,grid=by('productGrid'),toolbar=by('tlmBootToolbar')??document.createElement('div');
toolbar.className='shop-toolbar';container.prepend(toolbar);
// Search is a separate non-authentication form, not part of any login.
const previousSearch=by('tlmOverlaySearchInput').parentElement,searchWrap=previousSearch.tagName==='FORM'?previousSearch:document.createElement('form');
if(searchWrap!==previousSearch){searchWrap.className='tlm-search-input-wrap';searchWrap.append(...previousSearch.childNodes);previousSearch.remove();}
searchWrap.id='tlmProductSearchForm';searchWrap.setAttribute('role','search');searchWrap.autocomplete='off';searchWrap.addEventListener('submit',e=>e.preventDefault());toolbar.insertBefore(searchWrap,by('tlmBootFilter'));
const searchField=by('tlmOverlaySearchInput');searchField.type='search';searchField.name='tlm_catalog_query';searchField.autocomplete='off';searchField.inputMode='search';searchField.autocapitalize='off';searchField.spellcheck=false;searchField.placeholder='ပစ္စည်းအမည်၊ SKU ရှာရန်…';searchField.setAttribute('aria-label','ပစ္စည်းအမည် သို့မဟုတ် SKU ရှာရန်');
for(const id of ['tlmSearchBackdrop','tlmSearchOverlay'])by(id)?.remove();
const filterButton=by('tlmBootFilter')??button(toolbar,'☷ Filter',()=>{});filterButton.onclick=()=>{filterPanel.hidden=!filterPanel.hidden;filterButton.setAttribute('aria-expanded',String(!filterPanel.hidden));};filterButton.disabled=false;filterButton.className='shop-filter-button';filterButton.setAttribute('aria-expanded','false');filterButton.setAttribute('aria-controls','tlmSmartFilters');
const filterPanel=add(container,'section',undefined,'shop-filter-panel');filterPanel.id='tlmSmartFilters';filterPanel.hidden=true;by('storyCategorySection').after(filterPanel);
const filterTitle=add(filterPanel,'h3','Smart Filter'),stockLabel=add(filterPanel,'label'),stockInput=add(stockLabel,'input');stockInput.type='checkbox';stockInput.id='tlmStockOnly';stockLabel.append(' လက်ကျန်ရှိသော ပစ္စည်း');
const codLabel=add(filterPanel,'label'),codInput=add(codLabel,'input');codInput.type='checkbox';codInput.id='tlmCodOnly';codLabel.append(' COD ရသော ပစ္စည်း');
const rangeMin=add(filterPanel,'label','အနည်းဆုံး (Ks) '),minInput=add(rangeMin,'input');minInput.type='number';minInput.min='0';minInput.step='1';minInput.placeholder='0';minInput.id='tlmPriceMin';
const rangeMax=add(filterPanel,'label','အများဆုံး (Ks) '),maxInput=add(rangeMax,'input');maxInput.type='number';maxInput.min='0';maxInput.step='1';maxInput.placeholder='အကန့်အသတ်မရှိ';maxInput.id='tlmPriceMax';
const sortLabel=add(filterPanel,'label','အစီအစဉ် '),sortInput=add(sortLabel,'select');sortInput.id='sortFilterSelect';for(const [v,t] of [['','ပုံမှန်'],['price_low','ဈေးနိမ့်မှမြင့်'],['price_high','ဈေးမြင့်မှနိမ့်'],['stock','Stock အများဆုံး']]){const opt=add(sortInput,'option',t);opt.value=v;}
const filterReset=button(filterPanel,'Filter ရှင်းမည်',()=>{});filterReset.id='tlmFilterReset';
const catalogHeading=by('tlmBootCatalogHeading')??document.createElement('div');catalogHeading.className='shop-catalog-heading';grid.before(catalogHeading);if(!by('tlmCatalogCount')){add(catalogHeading,'h2','ပစ္စည်းများ');add(catalogHeading,'span','').id='tlmCatalogCount';}
container.append(by('tlmTrustBar'),container.querySelector('.tlm-hero'));container.querySelector('.tlm-hero').hidden=true;

const client=createCheckoutClient({getIdToken:async()=>memberToken}),receipt=installReceiptUi({target:window,doc:document,client,onNotice:note});
const send=async(path,body)=>{const t=memberToken;const r=await fetch('/api/business/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(t&&path!=='guest'?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});const j=await r.json();if(t!==memberToken||!r.ok||!j.ok)throw Error(j.code||'unconfirmed');return j;};
function renderLocalEstimate(){renderCheckoutEstimate({doc:document,cart,town,carrier,discountUnconfirmed:!!member||!!couponCode||pointsUsed>0||by('chkUseMemberWallet')?.checked===true,step,payment});}
function renderCurrentQuote(){return renderConfirmedDeliveryQuote({doc:document,quote,carrier,town,step,payment});}
function invalid(){quote=null;generation++;if(!test){const qr=by('paymentQrContainer');if(qr){qr.replaceChildren();qr.style.display='none';}}renderLocalEstimate();renderCodPresentation();}
function productImage(x){if(test)return '/original/logo.webp';try{const u=new URL(x,location.origin);if(x&&u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}return storefrontImagePlaceholder;}
function showCart(){
 const root=by('cartItemsList');root.replaceChildren();
 for(const item of cart){const line=add(root,'div',undefined,'cart-item shop-cart-line');const thumb=add(line,'img',undefined,'shop-cart-thumb');setStorefrontImage(thumb,productImage(item.product.images?.[0]));const copy=add(line,'div',undefined,'shop-cart-copy');add(copy,'span',item.product.sku||'SKU —','shop-sku');add(copy,'strong',item.product.name);if(prepaidOnly(item.product))add(copy,'span',codBadge(shopLocale),'shop-cod-badge');if(item.color)add(copy,'span',item.color,'shop-cart-color');const row=add(copy,'div',undefined,'shop-cart-qty');const minus=button(row,'−',()=>change(item,-1));minus.setAttribute('aria-label','အရေအတွက် လျှော့မည်');add(row,'span',String(item.qty));const plus=button(row,'+',()=>change(item,1));plus.setAttribute('aria-label','အရေအတွက် တိုးမည်');plus.disabled=!policy||!!confirmed||availableToAdd(item.product,item.color,{cart,test})<=0;add(row,'strong',fmt(item.product.price*item.qty),'shop-cart-line-price');const remove=button(line,'×',()=>{item.qty=0;cart=cart.filter(x=>x.qty>0);serverCodBlocked=false;invalid();showCart();});remove.setAttribute('aria-label','ပစ္စည်း ဖယ်မည်');}
 cartModal.classList.toggle('shop-cart-empty',!cart.length);
 if(!cart.length)add(root,'div','ခြင်းတောင်းထဲတွင် ပစ္စည်း မရှိသေးပါ။','tlm-cart-empty');
 by('btnSubmitOrder').disabled=!cart.length||!policy;
 txt('tlmCartBadge',cart.reduce((n,x)=>n+x.qty,0));txt('cartSubTotal',fmt(cart.reduce((n,x)=>n+x.qty*x.product.price,0)));open('cartModal');renderStep(test?1:0);cartScroll.scrollTop=0;
}
function change(item,d){if(d>0&&(!policy||confirmed)){note('အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။');return;}const next=item.qty+d;const max=item.product.colorVariants.length?item.product.colorVariants.find(v=>v.color===item.color)?.qty??0:item.product.stock;if(next>Math.min(max,test?2:1000000)){note(message('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်'));return;}item.qty=next;cart=cart.filter(x=>x.qty>0);serverCodBlocked=false;invalid();showCart();}
function addLine(line,product){if(!policy||confirmed){note(confirmed?'ပြေစာကို အရင်စစ်ပြီး အော်ဒါအသစ်ကို ရွေးပါ။':'အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။');return;}if(test&&product.id!=='QA-P1')return;const max=product.colorVariants.length?product.colorVariants.find(v=>v.color===line.color)?.qty??0:product.stock;const item=cart.find(x=>x.id===line.id&&x.color===line.color);if(!Number.isSafeInteger(line.qty)||line.qty<1||line.qty+(item?.qty??0)>Math.min(max,test?2:1000000)){note('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်');return;}if(item)item.qty+=line.qty;else cart.push({...line,product});serverCodBlocked=false;invalid();showCart();}

const newsNotice=document.createElement('button');newsNotice.id='verifiedNewsNotice';newsNotice.type='button';newsNotice.className='btn-secondary';newsNotice.hidden=true;container.append(newsNotice);
function renderBanners(b){
 const promo=by('promoBannerBar'),trust=by('tlmTrustBar');promo.hidden=!b?.promoEnable;promo.style.display=b?.promoEnable?'block':'none';txt('promoBannerText',b?.promoText??'');promo.title=b?.promoText??'';
 trust.replaceChildren();trust.hidden=!b?.trustEnable;if(b?.trustEnable)for(const item of b.trustItems??[])add(trust,'span',item,'tlm-trust-card tlm-trust-item');
 newsNotice.hidden=!b?.newsEnable;newsNotice.textContent=b?.newsTitle??'';newsNotice.onclick=()=>{if(!b?.newsEnable)return;txt('newsModalTitle',b.newsTitle);txt('newsModalBody',b.newsBody);open('newsModal');};
}
let publicArticles=[];
const articleHome=document.createElement('section');articleHome.id='tlmKnowledgeHome';articleHome.className='tlm-knowledge-home';articleHome.hidden=true;const articleHomeList=add(articleHome,'div');articleHomeList.id='tlmKnowledgeHomeList';container.append(articleHome);
function safeArticleLink(root,url,label){try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return;const a=add(root,'a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';}catch{}}
function renderArticleText(root,content){
 const stack=[root];for(const part of String(content??'').split(/(<\/?(?:b|strong|i|em|h3|ul|ol|li|p)>|<br\s*\/?>)/gi)){
  const m=part.match(/^<(\/?)(b|strong|i|em|h3|ul|ol|li|p|br)\s*\/?>$/i);
  if(!m){stack.at(-1).append(document.createTextNode(part));continue;}const tag=m[2].toLowerCase();
  if(m[1]){if(stack.length>1&&stack.at(-1).tagName.toLowerCase()===tag)stack.pop();continue;}
  const el=add(stack.at(-1),tag);if(tag!=='br')stack.push(el);
 }
}
function articleDetail(a){
 if(a.status!=='published'||!publicArticles.some(x=>x.id===a.id))return;close('knowledgeListModal');const root=by('articleModalBody');root.replaceChildren();button(root,'ပိတ်မည်',()=>close('articleDetailModal'));add(root,'h3',a.title);add(root,'p',a.category||a.type);if(a.summary)add(root,'p',a.summary);
 if(a.coverImage&&!test){try{const u=new URL(a.coverImage);if(u.protocol==='https:'&&!u.username&&!u.password){const im=add(root,'img');im.src=u.href;im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer';im.style.cssText='max-width:100%;border-radius:8px';}}catch{}}
 const text=add(root,'div');text.style.whiteSpace='pre-wrap';renderArticleText(text,a.content);
 if(a.directVideo)safeArticleLink(root,a.directVideo,'ဗီဒီယို ကြည့်မည်');
 for(const l of a.socialLinks??[]){const row=add(root,'p');safeArticleLink(row,l.url,l.label||l.platform);}
 if(a.relatedProduct){const product=catalog.snapshot().products.find(p=>p.id===a.relatedProduct||p.sku===a.relatedProduct);if(product)button(root,'ဆိုင်ရာပစ္စည်း ကြည့်မည်',()=>{close('articleDetailModal');details(product);});}
 open('articleDetailModal');
}
function articleCard(root,a){const b=button(root,a.title,()=>articleDetail(a));b.classList.add('tlm-article-card');return b;}
function renderArticleList(){const root=by('storefrontArticleContainer'),q=by('articleSearchInput').value.trim().toLowerCase();root.replaceChildren();for(const a of publicArticles.filter(a=>[a.title,a.category,a.summary,a.content].some(s=>String(s).toLowerCase().includes(q))))articleCard(root,a);if(!root.children.length)add(root,'p','ထုတ်ဝေထားသော ဆောင်းပါး မတွေ့ပါ။');}
function openArticles(){renderArticleList();open('knowledgeListModal');}
function renderArticles(rows){publicArticles=Array.isArray(rows)?rows.filter(a=>a.status==='published'):[];articleHomeList.replaceChildren();articleHome.hidden=!publicArticles.length;if(publicArticles.length){add(articleHomeList,'h4','သတင်းနှင့် ဗဟုသုတ');for(const a of publicArticles.slice(0,3))articleCard(articleHomeList,a);button(articleHomeList,'ဆောင်းပါးအားလုံး',openArticles);}
 const drawerArticle=by('shopMenuArticles');if(drawerArticle){drawerArticle.hidden=false;drawerArticle.dataset.articleCount=String(publicArticles.length);}

}
by('articleSearchInput').oninput=renderArticleList;const listClose=by('knowledgeListModal').querySelector('.tlm-knowledge-close');listClose.disabled=false;listClose.removeAttribute('aria-disabled');listClose.onclick=()=>close('knowledgeListModal');
// Rebuild only the public detail modal; keep stable IDs used by existing tests.
const detailModal=by('productDetailModal'),detailContent=detailModal.querySelector('.modal-content'),detailClose=detailContent.querySelector('.modal-close');
detailContent.replaceChildren();detailContent.classList.add('shop-product-detail');
const detailHead=add(detailContent,'header',undefined,'shop-detail-head');add(detailHead,'span','Tolimoli Myanmar · Product Detail');detailHead.append(detailClose);
const detailScroll=add(detailContent,'div',undefined,'shop-detail-scroll'),detailGrid=add(detailScroll,'div',undefined,'shop-detail-grid');
const gallery=add(detailGrid,'section',undefined,'shop-detail-gallery'),media=add(gallery,'div',undefined,'shop-detail-media');media.id='detailMediaContainer';media.tabIndex=0;media.setAttribute('role','group');media.setAttribute('aria-label','ပစ္စည်းပုံနှင့် Video');
const mediaNav=add(gallery,'div',undefined,'shop-media-nav');mediaNav.setAttribute('role','group');mediaNav.setAttribute('aria-label','ပုံနှင့် Video ပြောင်းကြည့်ရန်');mediaNav.tabIndex=0;
let galleryStep=()=>{};
const previousMedia=button(mediaNav,'‹',()=>galleryStep(-1));previousMedia.className='shop-media-arrow';previousMedia.setAttribute('aria-label','Previous image or video');
const mediaCount=add(mediaNav,'span','','shop-media-count');mediaCount.setAttribute('role','status');mediaCount.setAttribute('aria-live','polite');
const nextMedia=button(mediaNav,'›',()=>galleryStep(1));nextMedia.className='shop-media-arrow';nextMedia.setAttribute('aria-label','Next image or video');
// A horizontal gesture selects, but does not silently consent to playing a third-party video.
// Keep a persistent swipe/navigation strip available when a cross-origin frame owns its input.
for(const surface of [media,mediaNav]){
 let gesture=null;
 surface.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){gesture=null;return;}if(e.button!==0||e.target.closest('button,a,video,iframe,input,[contenteditable]'))return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY};try{surface.setPointerCapture?.(e.pointerId);}catch{}
 });
 surface.addEventListener('pointercancel',()=>{gesture=null;});
 surface.addEventListener('lostpointercapture',()=>{gesture=null;});
 surface.addEventListener('pointerup',e=>{
  const start=gesture;gesture=null;if(!start||start.id!==e.pointerId)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.abs(dx)>=44&&Math.abs(dx)>Math.abs(dy)*1.5)galleryStep(dx<0?1:-1);
 });
 surface.addEventListener('keydown',e=>{if(e.target!==surface||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();galleryStep(e.key==='ArrowRight'?1:-1);}});
}
const videoActions=add(gallery,'div',undefined,'shop-video-actions');videoActions.hidden=true;
const youtubeNotice=add(gallery,'p','','shop-youtube-consent');youtubeNotice.id='shopYouTubeConsent';youtubeNotice.hidden=true;
const thumbs=add(gallery,'div',undefined,'shop-detail-thumbs');thumbs.id='detailGalleryThumbs';
const detailInfo=add(detailGrid,'section',undefined,'shop-detail-info');
const meta=add(detailInfo,'div',undefined,'shop-detail-meta'),sku=add(meta,'span','','shop-sku');sku.id='detailSku';
const stock=add(meta,'span','','shop-stock');stock.id='detailStock';
const favorites=new Set(),favBtn=button(meta,'♡ သိမ်းမည်',()=>{});favBtn.id='shopDetailFavorite';
const detailShare=add(detailInfo,'div',undefined,'shop-detail-share');
const title=add(detailInfo,'h2','');title.id='detailTitle';const priceRow=add(detailInfo,'div',undefined,'shop-detail-price-row'),price=add(priceRow,'strong','');price.id='detailPrice';const detailCod=add(detailInfo,'p','','shop-cod-warning shop-detail-cod');detailCod.hidden=true;
const options=add(detailInfo,'section',undefined,'shop-detail-box');add(options,'h3','အရောင်ရွေးချယ်ပါ');const colorRoot=add(options,'div',undefined,'shop-detail-colors');colorRoot.id='detailColorContainer';
const qtyRoot=add(options,'div',undefined,'shop-detail-qty');qtyRoot.id='tlmDetailQty';
const privacy=add(detailInfo,'div','🔒 ၁၀၀% လျှို့ဝှက် ထုပ်ပိုးပို့ဆောင်မှု','shop-detail-trust');
const desc=add(detailInfo,'details',undefined,'shop-detail-box');desc.open=true;add(desc,'summary','ပစ္စည်းအကြောင်း');const descr=add(desc,'p','');descr.id='detailDescription';const specs=add(desc,'div',undefined,'shop-detail-specs');
const linked=add(detailInfo,'div',undefined,'shop-detail-links');linked.id='detailLinkedArticles';const related=add(detailInfo,'section',undefined,'shop-detail-box shop-related');
const detailFoot=add(detailContent,'div',undefined,'shop-detail-foot'),footPrice=add(detailFoot,'strong',''),chatBtn=button(detailFoot,'💬 Chat မေးမည်',()=>{});chatBtn.id='detailChatBtn';const buy=button(detailFoot,'🛒 ခြင်းထဲထည့်မည်',()=>{});buy.id='detailAddToCartBtn';buy.className='btn-gold';
let detailProduct=null;
let shopVideoMuted=false,shopLocale='my';
try{shopVideoMuted=localStorage.getItem('tlm-shop-video-muted')==='1';shopLocale=localStorage.getItem('tlm-shop-locale')==='en'?'en':'my';}catch{}
const tr=(my,en)=>shopLocale==='en'?en:my;
const displayProductName=p=>shopLocale==='en'&&typeof p.name_en==='string'&&p.name_en.trim()?p.name_en:p.name;
function refreshVideoSoundLabel(){const b=by('shopMenuSound');if(b){b.textContent=shopVideoMuted?tr('🔇 Video အသံ · ပိတ်ထားသည်','🔇 Video sound · Muted'):tr('🔊 Video အသံ · ဖွင့်ထားသည်','🔊 Video sound · On');b.setAttribute('aria-pressed',String(shopVideoMuted));}}
function setVideoMuted(value){shopVideoMuted=!!value;try{localStorage.setItem('tlm-shop-video-muted',shopVideoMuted?'1':'0');}catch{}for(const v of media.querySelectorAll('video'))v.muted=shopVideoMuted;if(shopVideoMuted)for(const f of media.querySelectorAll('iframe'))f.remove();for(const a of [...videoActions.querySelectorAll('.shop-video-fallback'),...media.querySelectorAll('.shop-video-link')])a.hidden=shopVideoMuted;refreshVideoSoundLabel();}

let cancelVideoAttempt=()=>{};
function stopDetailMedia(){cancelVideoAttempt();cancelVideoAttempt=()=>{};for(const e of media.querySelectorAll('video'))e.pause();for(const e of media.querySelectorAll('iframe'))e.remove();}
new MutationObserver(()=>{if(!detailModal.classList.contains('active'))stopDetailMedia();}).observe(detailModal,{attributes:true,attributeFilter:['class']});
function publicVideo(x){try{const u=new URL(x);if(u.protocol!=='https:'||u.username||u.password||u.hash||/[<>"'\s]/u.test(x)||[...u.searchParams.keys()].some(k=>!['v','t','start','autoplay','muted','loop','preload','responsive','rel','controls'].includes(k)))return null;return u;}catch{return null;}}
function mediaPlayer(u){const host=u.hostname.toLowerCase(),path=u.pathname;
 const bunny=path.match(/^\/(?:embed|play)\/(\d+)\/([a-f0-9-]{36})\/?$/i);
 if(host==='iframe.mediadelivery.net'&&bunny)return {embed:'https://iframe.mediadelivery.net/embed/'+bunny[1]+'/'+bunny[2]+'?autoplay=false'};
 let y;if(['www.youtube.com','youtube.com','m.youtube.com'].includes(host)){y=path==='/watch'?u.searchParams.get('v'):path.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];}else if(host==='youtu.be')y=path.slice(1);
 if(/^[A-Za-z0-9_-]{11}$/.test(y||'')){
  // Standard official player is used only for an identified canonical shop.
  // Its URL is not assigned to an iframe until explicit consent/play gesture.
  const shopOrigin=location.origin;
  const identify=['https://www.tolimolimyanmar.com','https://tolimolimyanmar.com'].includes(shopOrigin);
  const embed=new URL((identify?'https://www.youtube.com':'https://www.youtube-nocookie.com')+'/embed/'+y);embed.searchParams.set('autoplay',identify?'1':'0');
  // YouTube needs the host identity (Error 153). Never send a shop path,
  // query, account ID or an origin supplied by a product video URL.
  if(identify){embed.searchParams.set('playsinline','1');embed.searchParams.set('origin',shopOrigin);}
  return {embed:embed.href,referrerPolicy:identify?'strict-origin-when-cross-origin':'no-referrer',standardYoutube:identify};
 }
 const vimeo=path.match(/^\/(?:video\/)?(\d{5,15})\/?$/);if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)&&vimeo)return {embed:'https://player.vimeo.com/video/'+vimeo[1]+'?autoplay=0'};
 if(host.endsWith('.b-cdn.net')&&/\.(mp4|webm)$/i.test(path))return {direct:u.href};return {};
}
function details(p){
 detailProduct=p;stopDetailMedia();media.replaceChildren();thumbs.replaceChildren();detailScroll.scrollTop=0;linked.replaceChildren();for(const a of publicArticles.filter(x=>x.relatedProduct&&(x.relatedProduct===p.id||x.relatedProduct===p.sku)))articleCard(linked,a);linked.hidden=!linked.children.length;
 detailShare.replaceChildren();shareControls({doc:document,target:window,root:detailShare,kind:'product',key:p.id,title:displayProductName(p),image:shareProductImage(p),notice:note});
 title.textContent=displayProductName(p);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));favBtn.onclick=()=>{if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));};sku.textContent='SKU: '+(p.sku||'—');sku.tabIndex=0;sku.title='SKU ကူးရန်';sku.setAttribute('role','button');const copy=()=>{if(p.sku)navigator.clipboard?.writeText(p.sku).then(()=>note('SKU ကူးပြီးပါပြီ')).catch(()=>note(p.sku));};sku.onclick=copy;sku.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();copy();}};
 detailCod.hidden=!prepaidOnly(p);detailCod.textContent=prepaidOnly(p)?codBadge(shopLocale):'';price.textContent=fmt(p.price);for(const e of priceRow.querySelectorAll('del,span'))e.remove();
 if(Number.isSafeInteger(p.originalPrice)&&p.originalPrice>p.price){add(priceRow,'del',fmt(p.originalPrice));add(priceRow,'span',fmt(p.originalPrice-p.price)+' သက်သာ','shop-detail-save');}
 descr.textContent=p.description||'';specs.replaceChildren();for(const [k,l] of [['length','အရှည်'],['width','အကျယ်'],['girth','လုံးပတ်'],['weight','အလေးချိန်']]){const v=p.specs?.[k];if(typeof v==='string'&&v.trim()&&v!=='-'){const row=add(specs,'div');add(row,'span',l);add(row,'strong',v);}}
 related.replaceChildren();const matches=catalog.snapshot().products.filter(x=>x.id!==p.id&&p.category&&(x.category===p.category||x.categories?.includes(p.category))).slice(0,4);related.hidden=!matches.length;if(matches.length){add(related,'h3','ဆက်စပ်ပစ္စည်းများ');const row=add(related,'div',undefined,'shop-related-row');for(const x of matches){const b=button(row,'',()=>details(x));const im=add(b,'img');setStorefrontImage(im,productImage(x.images?.[0]));add(b,'span',displayProductName(x));add(b,'strong',fmt(x.price));}}
 if(p.category){const row=add(specs,'div');add(row,'span','အမျိုးအစား');add(row,'strong',p.category);}desc.hidden=!descr.textContent&&!specs.children.length;
 const images=p.images?.length?p.images:[null],videos=(Array.isArray(p.videos)?p.videos:[]).map(publicVideo).filter(Boolean),items=[...images.map(src=>({src})),...videos.map(video=>({video}))];
 youtubeNotice.hidden=!items.some(item=>item.video&&mediaPlayer(item.video).standardYoutube);
 youtubeNotice.textContent=tr('YouTube Video ကို နှိပ်ပါက YouTube သည် ကြည့်ရှုမှုအချက်အလက်ကို အကောင့်၊ အကြံပြုချက်နှင့် ကြော်ငြာများအတွက် အသုံးပြုနိုင်ပါသည်။ နှိပ်ခြင်းဖြင့် သဘောတူပါသည်။','Tapping a YouTube video consents to the standard player. YouTube may use viewing activity for account personalization, recommendations and ads.');
 let selectedMedia=0;
 galleryStep=d=>{const next=selectedMedia+d;if(next>=0&&next<items.length&&detailModal.classList.contains('active'))selectMedia(next);};
 function selectMedia(i,playRequested=false,gesture=null){if(!Number.isSafeInteger(i)||!items[i])return;selectedMedia=i;stopDetailMedia();media.replaceChildren();videoActions.replaceChildren();videoActions.hidden=true;media.classList.remove('shop-video-portrait','shop-video-active','shop-video-embed','shop-detail-zoom');const item=items[i];for(const [j,e] of [...thumbs.children].entries())e.setAttribute('aria-pressed',String(i===j));
 previousMedia.disabled=i===0;nextMedia.disabled=i===items.length-1;mediaNav.hidden=items.length<=1;previousMedia.setAttribute('aria-label',tr('ယခင်ပုံ သို့မဟုတ် Video','Previous image or video'));nextMedia.setAttribute('aria-label',tr('နောက်ပုံ သို့မဟုတ် Video','Next image or video'));mediaCount.textContent=(i+1)+' / '+items.length+' · '+(item.video?'Video':tr('ပုံ','Photo'));
 const activeThumb=thumbs.children[i];if(activeThumb){const a=activeThumb.getBoundingClientRect(),b=thumbs.getBoundingClientRect();if(a.left<b.left)thumbs.scrollLeft+=a.left-b.left;else if(a.right>b.right)thumbs.scrollLeft+=a.right-b.right;}
 const im=add(media,'img');setStorefrontImage(im,productImage(item.src??images[0]),displayProductName(p),tr('ပုံမရနိုင်ပါ','Photo unavailable'));
 if(item.video&&mediaPlayer(item.video).direct){
  const player=mediaPlayer(item.video);let v=null,timer=0,active=true,mode='ready',attempt=0;
  videoActions.hidden=false;
  const status=add(videoActions,'p',tr('Video ကို ဖွင့်ကြည့်နိုင်ပါသည်။','Video is ready to play.'),'shop-video-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const control=button(videoActions,tr('▶ Video ဖွင့်မည်','▶ Play video'),()=>{if(v&&mode==='playing'&&!v.paused&&!v.ended){v.pause();return;}start();});control.className='shop-video-control';
  const fallback=add(videoActions,'a',tr('↗ Video Link သီးခြားဖွင့်မည်','↗ Open video directly'),'shop-video-fallback');fallback.href=player.direct;fallback.hidden=shopVideoMuted;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.onclick=e=>{if(document.body.classList.contains('tlm-privacy-blur')||shopVideoMuted){e.preventDefault();note('Video Link ဖွင့်ရန် Privacy Blur နှင့် အသံပိတ်ခြင်းကို စစ်ဆေးပါ။');}};
  const play=button(media,tr('▶ Video ဖွင့်မည်','▶ Play video'),()=>start());play.className='shop-video-play';
  const clear=()=>{clearTimeout(timer);timer=0;};
  const update=(my,en,labelMy='▶ Video ပြန်ဖွင့်မည်',labelEn='▶ Retry video',nextMode='retry')=>{if(!active)return;mode=nextMode;status.textContent=tr(my,en);control.textContent=tr(labelMy,labelEn);control.disabled=false;};
  function start(){
   if(document.body.classList.contains('tlm-privacy-blur')){note('Video ကြည့်ရန် Privacy Blur ကို ပိတ်ပါ။');return;}
   active=true;const request=++attempt;cancelVideoAttempt=()=>{active=false;attempt++;clear();};clear();if(!v){
    media.replaceChildren();media.classList.add('shop-video-active');if(p.videoOrientation==='9:16')media.classList.add('shop-video-portrait');
    v=add(media,'video');v.controls=true;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.preload='metadata';v.poster=productImage(images[0]);v.muted=shopVideoMuted;v.referrerPolicy='no-referrer';v.setAttribute('aria-label',tr('ပစ္စည်း Video','Product video'));
    v.addEventListener('volumechange',()=>{if(shopVideoMuted&&!v.muted)v.muted=true;});
    if(shopVideoMuted){const unmute=button(media,tr('Video အသံ ပြန်ဖွင့်မည်','Enable video sound'),()=>{if(document.body.classList.contains('tlm-privacy-blur'))return;setVideoMuted(false);unmute.remove();});unmute.className='shop-video-unmute';}
    v.addEventListener('playing',()=>{clear();update('Video ဖွင့်နေပါသည်။','Video playing.','⏸ ခဏရပ်မည်','⏸ Pause video','playing');});
    v.addEventListener('ended',()=>{clear();update('Video ပြီးဆုံးပါပြီ။','Video finished.','▶ ထပ်ကြည့်မည်','▶ Replay video','ended');});
    v.addEventListener('pause',()=>{if(!v.ended){clear();update('Video ခဏရပ်ထားသည်။','Video paused.','▶ ဆက်ကြည့်မည်','▶ Resume video','paused');}});
    v.addEventListener('error',()=>{clear();update('Video မဖွင့်နိုင်ပါ။ ပြန်ကြိုးစားပါ သို့မဟုတ် Video Link ကို ဖွင့်ပါ။','Video could not load. Retry or open the video link.');});
    v.src=player.direct;
   }else if(v.error){v.load();}else if(v.ended){v.currentTime=0;}
   update('Video ဖွင့်နေပါသည်…','Loading video…');mode='loading';control.disabled=true;
   timer=setTimeout(()=>{if(active&&request===attempt&&mode==='loading')update('Video ဖွင့်ရန် ကြာနေပါသည်။ ပြန်ကြိုးစားပါ သို့မဟုတ် Video Link ကို ဖွင့်ပါ။','Video loading slowly. Retry or open the video link.');},7000);
   // This call stays inside the original trusted thumbnail/button gesture, never autoplay.
   try{const result=v.play();Promise.resolve(result).catch(()=>{if(!active||request!==attempt)return;clear();update('Video မစတင်သေးပါ။ ပြန်ဖွင့်ပါ သို့မဟုတ် Video Link ကို ဖွင့်ပါ။','Video did not start. Retry or open the video link.');});}catch{clear();update('Video မဖွင့်နိုင်ပါ။ ပြန်ကြိုးစားပါ။','Video could not start. Please retry.');}
  }
  cancelVideoAttempt=()=>{active=false;clear();};
  if(playRequested)start();
 }
 else if(item.video){const player=mediaPlayer(item.video);const startEmbed=event=>{
 if(player.standardYoutube&&(!event?.isTrusted||youtubeNotice.hidden))return;
 if(document.body.classList.contains('tlm-privacy-blur')){note('Video ကြည့်ရန် Privacy Blur ကို ပိတ်ပါ။');return;}if(shopVideoMuted){if(!media.querySelector('.shop-video-unmute')){const why=add(media,'p',tr('ပြင်ပ Video အသံကို ဆိုင်မှ မထိန်းနိုင်ပါ။','External video audio cannot be controlled here.'),'shop-video-muted-note');why.setAttribute('role','status');const unmute=button(media,tr('Video အသံ ပြန်ဖွင့်မည်','Enable video sound'),()=>{setVideoMuted(false);unmute.remove();why.remove();});unmute.className='shop-video-unmute';}return;}if(!player.embed){const link=add(media,'a','Video Link ဖွင့်မည်','shop-video-link');link.href=item.video.href;link.target='_blank';link.rel='noopener noreferrer';link.onclick=e=>{if(shopVideoMuted||document.body.classList.contains('tlm-privacy-blur'))e.preventDefault();};play.remove();return;}media.replaceChildren();media.classList.add('shop-video-active');if(p.videoOrientation==='9:16')media.classList.add('shop-video-portrait');
 if(player.embed){media.classList.add('shop-video-embed');const f=document.createElement('iframe');f.title='Product video';f.allowFullscreen=true;f.referrerPolicy=player.referrerPolicy||'no-referrer';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');f.setAttribute('allow',player.standardYoutube?'fullscreen; encrypted-media; autoplay':'fullscreen; encrypted-media');f.src=player.embed;media.append(f);}
 if(!shopVideoMuted){const fallback=add(media,'a',player.standardYoutube?tr('↗ YouTube တွင် Video / Sign in ဖွင့်မည်','↗ Open video / sign in on YouTube'):tr('↗ Video Link သီးခြားဖွင့်မည်','↗ Open video directly'),'shop-video-link');fallback.href=item.video.href;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.onclick=e=>{if(shopVideoMuted||document.body.classList.contains('tlm-privacy-blur'))e.preventDefault();};}};
 const play=button(media,'▶ Video ကြည့်မည်',startEmbed);play.className='shop-video-play';if(player.standardYoutube){play.setAttribute('aria-describedby',youtubeNotice.id);if(playRequested)startEmbed(gesture);}
 }
 else {const zoom=button(media,'⌕',()=>media.classList.toggle('shop-detail-zoom'));zoom.className='shop-detail-zoom-button';zoom.setAttribute('aria-label','ပုံချဲ့ကြည့်ရန်');media.classList.remove('shop-detail-zoom');}
 }
 for(const [i,item] of items.entries()){const player=item.video?mediaPlayer(item.video):{};const b=button(thumbs,'',event=>selectMedia(i,Boolean(player.direct||player.standardYoutube),event));b.className='shop-detail-thumb';b.setAttribute('aria-label',item.video?'Video '+(i-images.length+1)+(player.direct?' · '+tr('ဖွင့်မည်','Play'):''):'ပုံ '+(i+1));if(player.standardYoutube)b.setAttribute('aria-describedby',youtubeNotice.id);const t=add(b,'img');setStorefrontImage(t,productImage(item.src??images[0]));if(item.video)add(b,'span','▶','shop-thumb-play');}
 selectMedia(0);colorRoot.replaceChildren();options.querySelector('h3').hidden=!p.colorVariants.length;
 // A product with exactly one available color is already unambiguous. For
 // multiple available colors, choose explicitly before enabling cart controls.
 let selected=initialVariant(p),qty=1;
 qtyRoot.replaceChildren();add(qtyRoot,'span','အရေအတွက်');
 const limit=()=>availableToAdd(p,selected,{cart,test});
 const controls=()=>quantityControls(qty,limit(),!!policy&&!confirmed);
 const minus=button(qtyRoot,'−',()=>{if(controls().minus)qty--;refresh();});minus.setAttribute('aria-label','အရေအတွက် လျှော့မည်');
 const num=add(qtyRoot,'span','1');num.setAttribute('aria-live','polite');
 const plus=button(qtyRoot,'+',()=>{if(controls().plus)qty++;refresh();});plus.setAttribute('aria-label','အရေအတွက် တိုးမည်');
 options.querySelector('.shop-quantity-hint')?.remove();const hint=add(options,'p','','shop-quantity-hint');hint.setAttribute('role','status');
 function refresh(){
  const c=controls(),availability=stockStatus(selected?variantQty(p,selected):p.stock,{locale:shopLocale,browseOnly:!policy});
  stock.className='shop-stock '+availability.kind;stock.textContent='● '+availability.label;
  buy.disabled=!c.add;buy.textContent='🛒 ခြင်းထဲထည့်မည်';hint.hidden=c.add;
  hint.textContent=!policy?'အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။':confirmed?'ပြေစာကို အရင်စစ်ပြီး အော်ဒါအသစ်ကို ရွေးပါ။':!p.stock?'ပစ္စည်းကုန်နေပါသည်':p.colorVariants.length&&!selected?'အရောင်ကို အရင်ရွေးချယ်ပါ။':!variantQty(p,selected)?'ပစ္စည်းကုန်နေပါသည်':!limit()?'ခြင်းတောင်းထဲတွင် လက်ကျန်အများဆုံး ရွေးထားပြီးပါပြီ။':'လက်ကျန်/အရေအတွက် စစ်ပါ။';buy.title=hint.hidden?'':hint.textContent;
  footPrice.textContent=fmt(p.price*qty);num.textContent=String(qty);minus.disabled=!c.minus;plus.disabled=!c.plus;
 }
 for(const v of p.colorVariants){
  const a=stockStatus(v.qty,{locale:shopLocale,browseOnly:!policy}),b=button(colorRoot,v.color+' · '+a.label,()=>{selected=v.color;qty=1;for(const e of colorRoot.querySelectorAll('button'))e.setAttribute('aria-pressed',String(e===b));refresh();});
  b.classList.add('shop-variant-'+a.kind);b.disabled=!!policy&&!v.qty;b.setAttribute('aria-pressed',String(selected===v.color));
 }
 refresh();chatBtn.onclick=()=>{stopDetailMedia();close('productDetailModal');openShopChat(p,selected);};buy.onclick=()=>{if(!controls().add)return;close('productDetailModal');addLine({id:p.id,color:selected,qty},p);};open('productDetailModal');
}

function renderGate({preserve=false}={}){
 const box=by('customerBusGateSection'),select=by('checkoutBusGateSelect'),custom=by('customGateInputWrapper'),customNote=by('customGateNoteInput');
 const oldGate=preserve?select.value:'',oldNote=preserve?customNote.value:'';
 box.style.display=town&&(carrier?.id==='bus'||carrier?.name.includes('ကားဂိတ်'))?'block':'none';select.replaceChildren();
 const opt=(value,title)=>{const o=add(select,'option',title);o.value=value;};
 const townKey=value=>String(value??'').normalize('NFC').toLowerCase().replace(/(မြို့နယ်|မြို့)/g,'').trim();
 opt('','-- ကားဂိတ် ရွေးချယ်ပါ --');
 if(box.style.display==='block'){
  opt('AUTO_SHOP_DELI','ဆိုင်မှ သင့်တော်သောဂိတ် ရွေးမည်');
  for(const st of policy?.stations??[]){if(st.destinations?.some(x=>townKey(x)===townKey(town.name)))opt(st.id,st.name);}
  opt('CUSTOM_OTHER_GATE','အခြားကားဂိတ်');
 }
 select.value=[...select.options].some(o=>o.value===oldGate)?oldGate:'';
 if(town?.fallback&&!select.value)select.value='AUTO_SHOP_DELI';
 custom.style.display=select.value==='CUSTOM_OTHER_GATE'?'block':'none';customNote.value=select.value==='CUSTOM_OTHER_GATE'?oldNote:'';
 select.onchange=()=>{custom.style.display=select.value==='CUSTOM_OTHER_GATE'?'block':'none';if(select.value!=='CUSTOM_OTHER_GATE')customNote.value='';invalid();};
 if(oldGate&&select.value!==oldGate)invalid();
}
function clearDeliveryChoice(){serverCodBlocked=false;carrier=null;town=null;by('custTownshipInput').value='';renderGate();invalid();}
function selectDeliveryChoice(choice){
 const same=carrier?.id===choice.carrier.id&&carrier?.name===choice.carrier.name&&town?.name===choice.town.name&&town?.fee===choice.town.fee&&town?.cod===choice.town.cod&&!!town?.fallback===!!choice.town.fallback;
 carrier=choice.carrier;town=choice.town;by('custTownshipInput').value=town.name;
 renderGate({preserve:same});if(!same){serverCodBlocked=false;invalid();}
}
const deliveryPicker=mountCheckoutDelivery({doc:document,getCompanies:()=>policy?.companies??[],getSelection:()=>carrier&&town?{carrier,town}:null,onSelect:selectDeliveryChoice,onClear:clearDeliveryChoice});
function renderDelivery(){
 if(!by('custTownshipInput'))return;
 // Policy may refresh while browsing or after checkout. Keep an unchanged
 // exact route/gate; invalidate on any fee, eligibility or route change.
 if(carrier&&town){
  const fresh=resolveConfiguredDelivery(policy?.companies,carrier.id,town.name);
  if(!fresh){clearDeliveryChoice();}
  else{selectDeliveryChoice(fresh);}
 }else renderGate();
 deliveryPicker.render();
}
const isBank=p=>['cbpay','ayapay','uabpay'].includes(p);
function paymentAvailable(p){return p==='cod'||Boolean(availablePayment(policy?.payments,p));}
function codAllowed(){return codState(cart,town,shopLocale,serverCodBlocked).allowed;}
function displayPayment(){
 if(test)return;
 const qr=by('paymentQrContainer');
 renderPaymentDetails({root:qr,doc:document,selected:payment,payments:policy?.payments,quote,clipboard:navigator.clipboard,onNotice:note,onSelect:async id=>{if(busy)return;if(choosePay(id))try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}}});
}
function renderPaymentPolicy(){if(test)return;for(const [id,key] of [['kpay','kpay'],['wave','wave'],['banking','banking']]){const e=by('payMethod_'+id),enabled=key==='banking'?!!firstMobilePayment(policy?.payments):paymentAvailable(key);e.setAttribute('aria-disabled',String(!enabled));e.style.opacity=enabled?'1':'0.35';}for(const [id,key,field] of [['dispKpayPhone','kpay','account'],['dispKpayName','kpay','name'],['dispWavePhone','wave','account'],['dispWaveName','wave','name']])txt(id,availablePayment(policy?.payments,key)?.[field]??'အတည်ပြုရန်');}
function renderStep(n){step=n;renderCodPresentation();cartTitle.textContent=n===0?'သင်၏ ခြင်းတောင်း':n===1?'ပို့ဆောင်ရေး အချက်အလက်':'ငွေပေးချေမှု';if(!quote||!renderCurrentQuote())renderLocalEstimate();cartModal.classList.toggle('shop-cart-review',n===0);cartScroll.scrollTop=0;by('cartModal').classList.toggle('tlm-checkout-step-2',n===2);by('checkoutStep1').style.display=n===1?'block':'none';by('checkoutStep2').style.display=n===2?'block':'none';by('tlmCheckoutBackBtn').hidden=n===0||(test&&n===1);by('btnSubmitOrder').textContent=n===0?'ပို့ဆောင်ရေး ဆက်လုပ်မည်':n===1?'ငွေပေးချေမှု ဆက်လုပ်မည်':message('အော်ဒါ တင်လိုက်မည်');for(const e of document.querySelectorAll('#checkoutStepIndicator .tlm-step'))e.classList.toggle('is-current',Number(e.dataset.step)===n);}
const state=()=>({cart:cart.map(({product,...line})=>line),display:{grandTotal:quote?.total??0},deliveryConfig:policy,deliveryName:carrier?.name,member,couponCode,pointsUsed,gift:null,selectedPayment:payment,taxi:carrier?.id==='yangon_taxi_express'});
async function review(){if(!cart.length||!town||!carrier){note(message('ပစ္စည်းနှင့် မြို့နယ်ကို ရွေးပါ။'));return false;}if(!test&&payment==='cod'&&!codAllowed()){const first=['kpay','wave',firstMobilePayment(policy?.payments)].find(p=>paymentAvailable(p));if(!first||!choosePay(first)){const why=renderCodPresentation();note(why.cardReason+' '+tr('ငွေကြိုလွှဲအကောင့် အတည်မပြုရသေးပါ။ ဆိုင်နှင့်ဆက်သွယ်ပါ။','No verified prepaid account. Contact the shop.'));return false;}}if(!test&&!paymentAvailable(payment)){note('ငွေလွှဲလက်ခံမည့် အကောင့် မအတည်ပြုရသေးပါ။');return false;}const seq=++generation,base=cart.reduce((n,x)=>n+x.qty*x.product.price,0)+town.fee;
 const capturedContact=captureCheckoutContact(document);if(!capturedContact.ok){if(checkoutPhoneMessage(capturedContact.reason)){if(step===2)renderStep(1);phoneValidation?.sync({force:true,focus:true,normalize:true});}note(checkoutPhoneMessage(capturedContact.reason)||'အမည်၊ ဖုန်းနှင့် လိပ်စာ အပြည့်အစုံဖြည့်ပါ။');return false;}const {contact}=capturedContact;
 const gate=carrier.id==='bus'||carrier.name.includes('ကားဂိတ်')?by('checkoutBusGateSelect').value:null;let gateInput;if(gate==='AUTO_SHOP_DELI')gateInput={kind:'auto'};else if(['CUSTOM_OTHER','CUSTOM_OTHER_GATE'].includes(gate)){const noteText=by('customGateNoteInput').value.trim();if(!noteText){note('ကားဂိတ် အချက်အလက် ဖြည့်ပါ။');return false;}gateInput={kind:'custom',note:noteText};}else if(gate)gateInput={kind:'station',id:gate};else if(gate===''){note('ကားဂိတ် ရွေးပါ။');return false;}
 const input={cart:cart.map(({product,...line})=>line),contact,pricing:{shipping:{carrierId:carrier.id,township:town.name,...(gateInput?{gate:gateInput}:{})},payment:({cod:'COD',kpay:'KBZPay',wave:'WavePay',cbpay:'CB Pay',ayapay:'AYA Pay',uabpay:'UAB Pay',banking:'Banking'})[payment],memberCode:member?.code??null,useWallet:by('chkUseMemberWallet').checked===true,pointsUsed,couponCode,giftId:null},expectedTotal:base};
 if(!memberToken)await send('guest',{});if(seq!==generation)return false;const id='ORD-'+new Date(Date.now()+6.5*3600000).toISOString().slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().replaceAll('-','');
 let r;try{r=await send('quote',{id,...input});}catch(e){if(seq===generation&&e?.message==='prepaid_required'){serverCodBlocked=true;const why=renderCodPresentation();note(why.cardReason+' '+why.instruction);return false;}throw e;}if(seq!==generation||!['subtotal','discount','deliveryFee','total'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0))return false;
 quote=r;if(!renderCurrentQuote()){invalid();return false;}displayPayment();return true;}
// Only this synthetic rehearsal identity may sign in here. Password and ID
// token remain memory-only; the owner and shopper sessions are independent.
const memberPanel=by('tlmCheckoutMemberPanel'),memberLogin=add(memberPanel,'form',undefined,'shop-member-form');memberLogin.id='tlmMemberSignInForm';memberLogin.autocomplete='off';memberLogin.addEventListener('submit',e=>{e.preventDefault();memberActions.firstElementChild?.click();});memberPanel.style.display='block';
by('checkoutFormSection').before(memberPanel);
const memberToggle=button(memberPanel,'Member အကောင့် / Invite Code',()=>{memberExpanded=!memberExpanded;syncMemberPanel();});
memberToggle.className='shop-member-toggle';memberPanel.prepend(memberToggle);
let memberExpanded=test;
const memberHeading=memberPanel.querySelector('div'),memberCodeRow=by('tlmMemberCodeInput').parentElement;
memberHeading.hidden=true;
const memberActions=add(memberLogin,'div',undefined,'shop-member-actions');
function syncMemberPanel(){memberToggle.hidden=!!memberToken;memberToggle.setAttribute('aria-expanded',String(memberExpanded||!!memberToken));memberLogin.hidden=!(memberExpanded||memberToken);memberCodeRow.hidden=memberProvider==='google.com'||(!memberToken&&!test);memberLogin.querySelectorAll('input').forEach(x=>x.hidden=!!memberToken);const [login,logout,clear]=memberActions.children;if(login)login.hidden=!!memberToken;if(logout)logout.hidden=!memberToken;if(clear)clear.hidden=!!memberToken;for(const b of [...memberActions.children].slice(3))b.hidden=!!memberToken;}
const memberEmail=add(memberLogin,'input');memberEmail.type='email';memberEmail.setAttribute('aria-label',test?'Test buyer email':'Member email');memberEmail.placeholder=test?'Test buyer email':'Member email';
const memberPass=add(memberLogin,'input');memberPass.type='password';memberPass.setAttribute('aria-label',test?'Test buyer password':'Member password');memberPass.placeholder=test?'Test buyer password':'Member password';
memberEmail.name='username';memberEmail.autocomplete='section-tlmmember username';memberPass.name='password';memberPass.autocomplete='section-tlmmember current-password';
memberLogin.insertBefore(memberEmail,memberActions);memberLogin.insertBefore(memberPass,memberActions);
const memberStatus=s=>txt('tlmCheckoutMemberStatus',s);
function renderMember(){by('tlmCheckoutWalletRow').style.display=member?'block':'none';by('custPointsBox').style.display=member?'block':'none';by('tlmCouponRow').style.display=member?'flex':'none';by('tlmMemberCodeInput').value='';txt('tlmAvailWalletText',member?.walletCredit??0);txt('availPointsCount',member?.points??0);txt('pointsDiscountLabel','Point လျှော့ငွေကို ဆာဗာမှ အတည်ပြုမည်။');memberStatus(member?member.name+' · '+member.code:memberToken?(memberProvider==='google.com'?'Google အကောင့် · VIP မချိတ်ထားပါ။':'အတည်ပြုကုဒ် ထည့်ပါ။'):message('Member ရှိပါက အကောင့်ဝင်နိုင်ပါသည်။'));syncMemberPanel();}
function clearBenefits(){by('chkUseMemberWallet').checked=false;by('chkUsePoints').checked=false;by('couponCodeInput').value='';pointsUsed=0;couponCode=null;txt('couponNotice','');invalid();}
async function loadMember(){const r=await send('member',{type:'self'});member=r.member;clearBenefits();renderMember();return r;}
const chatModal=by('liveChatModal'),chatContent=chatModal.querySelector('.modal-content'),oldChatInput=by('liveChatUserInput'),chatInput=document.createElement('textarea');chatInput.id=oldChatInput.id;chatInput.placeholder=oldChatInput.placeholder;chatInput.rows=5;chatInput.maxLength=2000;chatInput.setAttribute('aria-label','Chat message');oldChatInput.replaceWith(chatInput);
const chatPreview=by('chatProductInquiryPreview'),chatArea=by('liveChatMessagesArea'),chatSend=by('btnSendChatMsg');chatSend.textContent='Send ပို့မည်';chatSend.setAttribute('aria-label','Send chat');chatArea.replaceChildren();txt('liveChatHeaderTitle','သီးသန့် Chat မေးမြန်းရန်');const chatSub=by('liveChatHeaderTitle').nextElementSibling;if(chatSub)chatSub.textContent='Private product inquiry';
const chatLogin=add(chatContent,'details',undefined,'shop-chat-login');chatPreview.after(chatLogin);add(chatLogin,'summary','စာပို့ရန် ဝယ်သူအကောင့်ဝင်ပါ');add(chatLogin,'p','မပို့မီ စာပြင်နိုင်ပါသည်။');
const composer=chatInput.parentElement;composer.classList.add('shop-chat-compose');const controls=add(composer,'div',undefined,'shop-chat-controls');const attach=composer.querySelector('label');if(attach){attach.insertBefore(document.createTextNode('＋'),attach.firstChild);controls.append(attach);}controls.append(chatSend);
const oldHeaderAction=chatContent.querySelector('button[title="စကားဝိုင်းအသစ် စတင်မည်"]');if(oldHeaderAction)oldHeaderAction.hidden=true;
const chatSignIn=add(chatLogin,'form',undefined,'shop-chat-signin');chatSignIn.id='tlmChatSignInForm';chatSignIn.autocomplete='off';chatSignIn.addEventListener('submit',e=>{e.preventDefault();chatLoginBtn.click();});const chatEmail=add(chatSignIn,'input');chatEmail.type='email';chatEmail.placeholder='Member email';chatEmail.name='username';chatEmail.autocomplete='section-tlmchat username';chatEmail.setAttribute('aria-label','Chat member email');
const chatPass=add(chatSignIn,'input');chatPass.type='password';chatPass.placeholder='Password';chatPass.name='password';chatPass.autocomplete='section-tlmchat current-password';chatPass.setAttribute('aria-label','Chat member password');
const chatLoginBtn=button(chatSignIn,'အကောင့်ဝင်မည်',async()=>{const draft=chatInput.value,pass=chatPass.value;chatPass.value='';if(await signInBuyer(chatEmail.value,pass)){chatLogin.hidden=true;verifyChat.hidden=memberProvider==='google.com'||!!member||test;if(chatRefresh)chatRefresh.hidden=false;chatInput.readOnly=true;try{await buyerChat.open();if(!chatSend.disabled)verifyChat.hidden=true;chatInput.value=draft;chatInput.focus();}finally{chatInput.readOnly=false;}}else if(!memberToken)note('အကောင့် အတည်မပြုရသေးပါ။');});
const chatAccountLinks=add(chatLogin,'div',undefined,'shop-account-links');googleConfigLoading.then(config=>{if(config&&chatAccountLinks.isConnected)button(chatAccountLinks,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount('login',true));});button(chatAccountLinks,'အကောင့်အသစ်ဖွင့်မည်',()=>openAccount('signup',true));button(chatAccountLinks,'Password မေ့နေပါသလား?',()=>openAccount('reset',true));
const verifyChat=button(chatContent,'Email အတည်ပြုစာ ပို့မည်',async()=>{if(!memberToken)return;verifyChat.disabled=true;try{await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:memberToken});note('အီးမေးလ် Inbox/Spam တွင် အတည်ပြု Link နှိပ်ပြီး ပြန်ဝင်ပါ။');}catch{note('အတည်ပြုစာ ပို့မရသေးပါ။ ခဏစောင့်ပါ။');}finally{verifyChat.disabled=false;}});verifyChat.hidden=true;chatPreview.after(verifyChat);
chatLogin.hidden=true;
const buyerChat=installPrivateChatUi({target:window,doc:document,role:'shopper',getIdToken:async()=>memberToken,storage:localStorage,locks:navigator.locks,onNotice:note});const chatRefresh=[...chatContent.children].find(e=>e.tagName==='BUTTON'&&e.textContent==='Chat ပြန်စစ်မည်');if(chatRefresh){chatRefresh.classList.add('shop-chat-refresh');chatPreview.before(chatRefresh);chatRefresh.hidden=true;const refresh=chatRefresh.onclick;chatRefresh.onclick=async()=>{const draft=chatInput.value;await refresh();chatInput.value=draft;};}
function logoutMember(){if(busy)return;shopCommunity.clear();memberEpoch++;memberToken=null;memberProvider=null;member=null;buyerChat.clear();chatPreview.replaceChildren();chatLogin.hidden=true;verifyChat.hidden=true;chatEmail.value='';chatPass.value='';confirmed=null;cart=[];serverCodBlocked=false;receipt.clear();clearBenefits();memberPass.value='';memberEmail.value='';if(by('custPhone2'))by('custPhone2').value='';phoneValidation?.sync();renderMember();txt('tlmCartBadge','0');close('cartModal');note(message('ဝယ်သူ အကောင့်ထွက်ပြီးပါပြီ။'));}
async function firebaseAuth(action,payload){const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+encodeURIComponent(profile.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error'});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'authentication_unconfirmed');return j;}
async function signInBuyer(email,pass){if(busy||memberToken)return !!memberToken;busy=true;const seq=++memberEpoch;try{if(test&&email!==profile.buyerEmail)throw Error('test_buyer_only');const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(profile.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pass,returnSecureToken:true})});const j=await r.json();if(seq!==memberEpoch||!r.ok||(test&&j.localId!==profile.buyerUid)||!j.idToken)throw Error('identity_unconfirmed');receipt.clear();confirmed=null;memberToken=j.idToken;memberProvider='password';await loadMember();const recovered=await client.recover();if(recovered?.ok){confirmed=recovered.orderId;close('cartModal');close('liveChatModal');await receipt.show(confirmed);return false;}return true;}catch{memberToken=null;memberProvider=null;member=null;receipt.clear();clearBenefits();renderMember();memberStatus(message('အကောင့် အတည်မပြုရသေးပါ။'));return false;}finally{busy=false;}}
// Google returns a Firebase ID token, never an OAuth access token or an email
// trusted as membership. Use the same server-side shopper UID/member boundary.
async function signInGoogleBuyer(remainsOpen){
 if(!googleConfig||!googleReady||busy||memberToken||!remainsOpen())return {ok:false,reason:'unavailable'};
 busy=true;const seq=++memberEpoch;
 const ready=googleReady;let token=null;
 try{
  const provider=new ready.authSdk.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  try{
   // Call while handling a genuine click, using a preloaded SDK: avoids
   // delayed popup initiation and redirect query strings on the exact origin.
   const result=await ready.authSdk.signInWithPopup(ready.auth,provider);
   if(result.providerId!=='google.com'||!result.user?.uid||result.user.emailVerified!==true)throw Error('google_identity_unconfirmed');
   token=await result.user.getIdToken();
   if(typeof token!=='string'||!token||token.length>12000)throw Error('google_identity_unconfirmed');
  }finally{
   try{await ready.authSdk.signOut(ready.auth);}
   catch(e){googleReady=null;try{await ready.appSdk.deleteApp(ready.app);}catch{}throw e;}
  }
  if(seq!==memberEpoch||!remainsOpen())throw Error('google_cancelled');
  // Explicitly verify shopper identity with the candidate token BEFORE
  // adopting it into any application session. The existing server validates
  // the Firebase UID and denies owners/non-shoppers; no guest downgrade.
  const verification=await fetch('/api/business/identity',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}',cache:'no-store',credentials:'same-origin',redirect:'error'});
  const identity=await verification.json();
  if(!verification.ok||!identity?.ok||!(/^[a-f0-9]{64}$/).test(identity.binding||''))throw Error('google_identity_unconfirmed');
  if(seq!==memberEpoch||!remainsOpen())throw Error('google_cancelled');
  receipt.clear();confirmed=null;memberToken=token;memberProvider='google.com';token=null;await loadMember();
  if(seq!==memberEpoch||!memberToken||!remainsOpen())throw Error('google_cancelled');
  const recovered=await client.recover();
  if(seq!==memberEpoch||!memberToken||!remainsOpen())throw Error('google_cancelled');
  if(recovered?.ok){confirmed=recovered.orderId;close('cartModal');close('liveChatModal');await receipt.show(confirmed);return {ok:true,recovered:true};}
  return {ok:true,recovered:false};
 }catch(e){
  if(seq===memberEpoch){memberToken=null;memberProvider=null;member=null;receipt.clear();clearBenefits();renderMember();}
  const code=e?.code||e?.message;
  const reason=['auth/popup-closed-by-user','auth/cancelled-popup-request','google_cancelled'].includes(code)?'cancelled':code==='auth/popup-blocked'?'blocked':code==='auth/account-exists-with-different-credential'?'existing':(['auth/operation-not-allowed','auth/unauthorized-domain'].includes(code)?'configuration':'failed');
  return {ok:false,reason};
 }finally{token=null;busy=false;}
}
button(memberActions,test?'Test buyer login':'Member login',async()=>{const pass=memberPass.value;memberPass.value='';await signInBuyer(memberEmail.value,pass);});
async function openShopChat(p=null,color=''){
 const draft=p?['ပစ္စည်းအမည်: '+p.name,'SKU: '+(p.sku||'—'),'ဈေးနှုန်း: '+fmt(p.price),...(color?['အရောင်: '+color]:[]),'','ဒီပစ္စည်းအကြောင်း မေးချင်ပါတယ်။'].join('\n'):chatInput.value;
 chatPreview.replaceChildren();if(p){const card=add(chatPreview,'div',undefined,'shop-chat-product'),im=add(card,'img');setStorefrontImage(im,productImage(p.images?.[0]));const info=add(card,'div');add(info,'strong',p.name);add(info,'span','SKU: '+(p.sku||'—'),'shop-sku');add(info,'b',fmt(p.price));}
 chatLogin.hidden=!!memberToken;verifyChat.hidden=!memberToken||memberProvider==='google.com'||!!member||test;if(chatRefresh)chatRefresh.hidden=!memberToken;chatLogin.open=false;chatSend.disabled=true;chatInput.value=draft;open('liveChatModal');
 if(memberToken){chatInput.readOnly=true;try{await buyerChat.open();if(!chatSend.disabled)verifyChat.hidden=true;chatInput.value=draft;}finally{chatInput.readOnly=false;}}else{chatArea.replaceChildren();add(chatArea,'p','မေးမြန်းလိုသောစာကို အရင်ပြင်ဆင်နိုင်ပါတယ်။ အကောင့်ဝင်ပြီး Send နှိပ်မှသာ ပို့ပါမယ်။');}
}

// The public account dialog is shown instead of the higher-z-index old chat.
// Returning to the same chat preserves the existing product card and draft.
async function resumeBuyerChat(draft){
 open('liveChatModal');chatLogin.hidden=true;verifyChat.hidden=memberProvider==='google.com'||!!member||test;if(chatRefresh)chatRefresh.hidden=false;chatInput.readOnly=true;
 try{await buyerChat.open();if(!chatSend.disabled)verifyChat.hidden=true;}catch{note('Chat ပြန်ဖွင့်၍ စမ်းပါ။');}
 finally{chatInput.value=draft;chatInput.readOnly=false;}
}
button(memberActions,test?'Test buyer logout':'Member logout',logoutMember);
button(memberActions,'အကွက်ရှင်းမည်',()=>{memberEmail.value='';memberPass.value='';memberEmail.focus();});
memberPass.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();memberActions.firstElementChild.click();}});
let auxReturnToChat=false;
const aux=add(document.body,'div',undefined,'modal-overlay shop-aux-modal');aux.id='shopAuxModal';
const auxContent=add(aux,'div',undefined,'modal-content'),auxHead=add(auxContent,'header',undefined,'shop-aux-head'),auxTitle=add(auxHead,'h3',''),auxClose=button(auxHead,'×',()=>{closeAccountView();auxBody.replaceChildren();});auxClose.className='shop-aux-close';auxClose.setAttribute('aria-label','ပိတ်မည်');const auxBody=add(auxContent,'div',undefined,'shop-aux-body');cartObserver.observe(aux,{attributes:true,attributeFilter:['class']});
let menuOpener=null;
function setDrawer(opened,opener=null){
 const d=by('tlmMenuDrawer'),back=by('tlmDrawerBackdrop');if(!d)return;
 if(opened){menuOpener=opener||document.activeElement;d.inert=false;d.setAttribute('aria-hidden','false');d.classList.add('open');back.classList.add('open');document.body.classList.add('shop-menu-open');d.scrollTop=0;d.querySelector('[data-tlm-action="close-menu"]').focus();}
 else {const wasOpen=d.classList.contains('open');if(wasOpen&&menuOpener?.isConnected)menuOpener.focus({preventScroll:true});d.classList.remove('open');back.classList.remove('open');d.inert=true;d.setAttribute('aria-hidden','true');document.body.classList.remove('shop-menu-open');}
 for(const b of document.querySelectorAll('[data-tlm-action="menu"]'))b.setAttribute('aria-expanded',String(opened));
}
function closeDrawer(){setDrawer(false);}
document.addEventListener('keydown',e=>{const d=by('tlmMenuDrawer');if(!d?.classList.contains('open'))return;if(e.key==='Escape'){e.preventDefault();closeDrawer();return;}if(e.key!=='Tab')return;const available=[...d.querySelectorAll('button:not(:disabled),a[href]')].filter(el=>!el.hidden&&el.getClientRects().length);const first=available[0],last=available.at(-1);if(!first)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
const shopCommunity=communityPanel({getToken:()=>memberToken});
function openCommunity(){if(!memberToken){openAccount();note('Group Chat အတွက် အကောင့်ဝင်ပါ။');return;}const r=auxOpen('Group Chat');shopCommunity.open(add(r,'section'));}
function auxOpen(title){shopCommunity.clear();auxReturnToChat=false;closeDrawer();auxTitle.textContent=title;auxBody.replaceChildren();open('shopAuxModal');return auxBody;}
function closeAccountView(resume=true){shopCommunity.clear();const restore=auxReturnToChat&&resume;auxReturnToChat=false;close('shopAuxModal');if(restore)open('liveChatModal');}
function openAccount(mode='login',fromChat=false){const root=auxOpen('ဝယ်သူအကောင့်');if(fromChat){auxReturnToChat=true;close('liveChatModal');}add(root,'p','ဝယ်သူအကောင့်သည် VIP/member card နှင့် မတူပါ။ Member အကျိုးခံစားခွင့်အတွက် ဆိုင်မှ အတည်ပြုကုဒ် လိုပါသည်။');
 if(memberToken){add(root,'p','အကောင့်ဝင်ပြီးပါပြီ။');if(memberProvider==='google.com')add(root,'p','Google ဖြင့် ဝင်ခြင်းသည် သီးခြား ဝယ်သူအကောင့် ဖြစ်ပါသည်။ အဟောင်း Email/Password မှတ်တမ်း၊ VIP နှင့် Wallet မချိတ်ပါ။');else if(member)add(root,'p',member.name+' · '+member.code+' · Wallet '+fmt(member.walletCredit));else{const code=add(root,'input');code.placeholder='တစ်ကြိမ်သုံး Member Invite Code';code.autocomplete='off';button(root,'Member ချိတ်မည်',async()=>{if(!/^[a-f0-9]{64}$/.test(code.value.trim()))return note('တစ်ကြိမ်သုံး ကုဒ် မှန်ကန်စွာထည့်ပါ။');try{await send('member',{type:'claim',code:code.value.trim()});await loadMember();openAccount('login',fromChat);}catch{note('Member ကို အတည်မပြုရသေးပါ။');}});}
 if(memberProvider!=='google.com')button(root,'Email အတည်ပြုစာ ပို့မည်',async()=>{try{await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:memberToken});note('အတည်ပြုစာ ပို့ပြီးပါပြီ။');}catch{note('အတည်ပြုစာ ပို့မရသေးပါ။');}});
 button(root,'အကောင့်ထွက်မည်',()=>{logoutMember();closeAccountView(false);});return;}
 const tabs=add(root,'div',undefined,'shop-account-links');for(const [m,t] of [['login','အကောင့်ဝင်ရန်'],['signup','အသစ်ဖွင့်ရန်'],['reset','Password ပြန်ယူရန်']]){const b=button(tabs,t,()=>openAccount(m,fromChat));b.setAttribute('aria-pressed',String(mode===m));}
 const authForm=add(root,'form',undefined,'shop-account-form');authForm.id='tlmAccountAuthForm';authForm.autocomplete='off';authForm.addEventListener('submit',e=>{e.preventDefault();action.click();});const emailLabel=add(authForm,'label','Email');const email=add(authForm,'input');email.type='email';email.name='username';email.autocomplete='section-tlmaccount username';email.required=true;email.placeholder='example@gmail.com';email.setAttribute('aria-label','Account email');if(fromChat)email.value=chatEmail.value;
 let pass,confirmation;if(mode!=='reset'){add(authForm,'label','Password');pass=add(authForm,'input');pass.type='password';pass.name='password';pass.autocomplete=mode==='signup'?'section-tlmaccount new-password':'section-tlmaccount current-password';pass.setAttribute('aria-label','Account password');if(mode==='signup'){pass.placeholder='အနည်းဆုံး ၈ လုံး';add(authForm,'label','Password ပြန်ရိုက်ပါ');confirmation=add(authForm,'input');confirmation.type='password';confirmation.name='password_confirmation';confirmation.autocomplete='section-tlmaccount new-password';confirmation.setAttribute('aria-label','Confirm password');}}
 const feedback=add(authForm,'p','','shop-account-feedback');feedback.setAttribute('role','status');
 const action=button(authForm,mode==='signup'?'အကောင့်ဖွင့်ပြီး Email အတည်ပြုစာပို့မည်':mode==='reset'?'Password ပြန်ယူရန် Email ပို့မည်':'အကောင့်ဝင်မည်',async()=>{
 if(busy||action.disabled)return;const address=email.value.trim(),pw=pass?.value||'';if(!address||!email.checkValidity()){feedback.textContent='Email မှန်ကန်စွာ ထည့်ပါ။';return;}if(mode==='signup'&&(pw.length<8||pw!==confirmation.value)){feedback.textContent='Password အနည်းဆုံး ၈ လုံးနှင့် နှစ်ခုတူညီရပါမည်။';return;}action.disabled=true;
 try{if(mode==='signup'){if(test)throw Error('test_signup_disabled');const created=await firebaseAuth('signUp',{email:address,password:pw,returnSecureToken:true});if(!created.idToken)throw Error('signup_unconfirmed');pass.value='';confirmation.value='';try{await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:created.idToken});feedback.textContent='အကောင့်ဖွင့်ပြီးပါပြီ။ Inbox/Spam ထဲက အတည်ပြု Link နှိပ်၍ အကောင့်ဝင်ပါ။';}catch{feedback.textContent='အကောင့်ဖွင့်ပြီးပါပြီ။ အတည်ပြုစာ မပို့နိုင်သေးပါ။ အကောင့်ဝင်ပြီး Email အတည်ပြုစာ ပြန်ပို့နိုင်ပါတယ်။';}}
 else if(mode==='reset'){if(test)throw Error('test_reset_disabled');try{await firebaseAuth('sendOobCode',{requestType:'PASSWORD_RESET',email:address});}catch(e){if(!['EMAIL_NOT_FOUND','USER_NOT_FOUND'].includes(e.message))throw e;}feedback.textContent='အကောင့်ရှိပါက Password ပြန်ယူရန် စာကို Inbox/Spam တွင် စစ်ပါ။';}
 else{const draft=chatInput.value;pass.value='';if(await signInBuyer(address,pw)){closeAccountView(false);if(fromChat){await resumeBuyerChat(draft);}else openAccount();}else if(!memberToken)feedback.textContent='အကောင့်ဝင်မရသေးပါ။ Email/Password စစ်ပါ။';}
 }catch(e){feedback.textContent=e.message==='EMAIL_EXISTS'?'ဒီ Email နဲ့ အကောင့်ရှိပြီးသား ဖြစ်နိုင်ပါသည်။ အကောင့်ဝင်ရန် သို့မဟုတ် Password ပြန်ယူရန် ရွေးပါ။':'လုပ်ဆောင်မှု အတည်မပြုနိုင်သေးပါ။ နောက်တစ်ကြိမ် ပြန်စမ်းပါ။';}finally{action.disabled=false;}
 });action.classList.add('shop-account-primary');
 const mountGoogle=()=>{
 if(googleConfig&&mode!=='reset'){
  add(root,'p','ဒီ Google Login သည် Tolimoli ဝယ်သူအကောင့်အတွက်သာ ဖြစ်ပါသည်။ YouTube Video Sign in နှင့် မတူပါ။','shop-account-feedback');
  const googleStatus=add(root,'p','','shop-account-feedback');googleStatus.setAttribute('role','status');googleStatus.setAttribute('aria-live','polite');
  const googleButton=button(root,'Google ဖြင့် အကောင့်ဝင်မည်',()=>{});
  googleButton.id='shopGoogleLoginButton';googleButton.disabled=true;
  const remainsOpen=()=>aux.classList.contains('active')&&googleButton.isConnected&&root.contains(googleButton);
  const prepare=async(retry=false)=>{
   googleButton.disabled=true;googleStatus.textContent='Google Login ပြင်ဆင်နေပါသည်။';
   googleButton.textContent='Google Login ပြင်ဆင်နေပါသည်…';
   try{
    await prepareGoogleBuyer();
    if(remainsOpen()){googleButton.textContent='Google ဖြင့် အကောင့်ဝင်မည်';googleStatus.textContent=retry?'အဆင်သင့်ဖြစ်ပါပြီ။ Google ခလုတ်ကို နှိပ်ပြီး အကောင့်ရွေးပါ။':'';}
   }catch{
    if(remainsOpen()){googleButton.textContent='Google Login ပြန်ပြင်ဆင်မည်';googleStatus.textContent='Google Login ပြင်ဆင်မရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည် သို့မဟုတ် Google ကို ပြန်စမ်းပါ။';}
   }finally{if(remainsOpen())googleButton.disabled=false;}
  };
  googleButton.onclick=async()=>{
   if(busy||!remainsOpen())return;
   // SDK readiness is not a login. A subsequent genuine click opens the
   // provider popup; the async retry itself must not attempt a blocked popup.
   if(!googleReady){await prepare(true);return;}
   if(pass)pass.value='';if(confirmation)confirmation.value='';
   const draft=chatInput.value;googleButton.disabled=true;googleStatus.textContent='Google အကောင့် ရွေးချယ်ပါ။';
   try{
    const result=await signInGoogleBuyer(remainsOpen);
    if(!remainsOpen())return;
    if(!result.ok){
     googleStatus.textContent=result.reason==='cancelled'?'Google Login ပယ်ဖျက်ထားပါသည်။ ပြန်စမ်းနိုင်ပါသည်။':result.reason==='blocked'?'Popup ဖွင့်ခွင့်ပြုပြီး ပြန်စမ်းပါ သို့မဟုတ် Email/Password ဖြင့် ဝင်ပါ။':result.reason==='existing'?'ရှိပြီးသား Email/Password အကောင့်ဖြင့် ဝင်ပါ။ Google ဖြင့် အဟောင်း VIP/Wallet မချိတ်နိုင်ပါ။':result.reason==='configuration'?'Google Login မဖွင့်ရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည်။':'Google အကောင့် အတည်မပြုရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည်။';
     return;
    }
    closeAccountView(false);
    if(result.recovered)return;
    if(fromChat)await resumeBuyerChat(draft);else openAccount();
   }finally{if(remainsOpen())googleButton.disabled=false;}
  };
  prepare();
 }
 };
 // Only append to the same still-open form; never discard typed credentials.
 if(googleConfig)mountGoogle();else if(mode!=='reset')googleConfigLoading.then(config=>{if(config&&authForm.isConnected&&root.contains(authForm)&&aux.classList.contains('active'))mountGoogle();});
 button(root,'အကောင့်မဖွင့်ဘဲ ဆက်ကြည့်မည်',()=>closeAccountView());
}
button(memberActions,'အကောင့်အသစ်ဖွင့်မည်',()=>openAccount('signup'));button(memberActions,'Password မေ့နေပါသလား?',()=>openAccount('reset'));googleConfigLoading.then(config=>{if(config&&memberActions.isConnected)button(memberActions,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount());});
const claim=Array.from(memberPanel.querySelectorAll('button')).find(x=>x.textContent.trim()==='ချိတ်ဆက်မည်');
if(claim){claim.disabled=false;claim.removeAttribute('aria-disabled');claim.onclick=async()=>{if(busy||!memberToken||memberProvider==='google.com')return;const code=by('tlmMemberCodeInput').value.trim();if(!/^[a-f0-9]{64}$/.test(code)){memberStatus('တစ်ကြိမ်သုံး အတည်ပြုကုဒ်ထည့်ပါ။');return;}busy=true;try{await send('member',{type:'claim',code});await loadMember();}catch{memberStatus('ကုဒ် အတည်မပြုရသေးပါ။');}finally{busy=false;}};}
by('chkUseMemberWallet').onchange=()=>{if(!member)by('chkUseMemberWallet').checked=false;invalid();};
by('chkUsePoints').onchange=()=>{pointsUsed=member&&by('chkUsePoints').checked?(test?Math.min(member.points,5):member.points):0;invalid();};
const applyCoupon=by('tlmCouponRow').querySelector('button');applyCoupon.disabled=false;applyCoupon.removeAttribute('aria-disabled');applyCoupon.onclick=()=>{if(!member)return;couponCode=by('couponCodeInput').value.trim().toUpperCase()||null;invalid();txt('couponNotice','Checkout တွင် ဆာဗာမှ အတည်ပြုမည်။');};
window.addEventListener('pagehide',()=>{
 shopCommunity.clear();memberEpoch++;memberToken=null;memberProvider=null;member=null;receipt.clear();
 // Quick Exit intentionally removes the entire body before navigation.
 // Clear memory even then, without touching controls which no longer exist.
 if(!by('cartModal')){couponCode=null;pointsUsed=0;quote=null;generation++;return;}
 clearBenefits();renderMember();
});
renderMember();
let selectedSlipAmount=null,selectedSlipMethod=null;
by('slipFileInput').addEventListener('change',()=>{selectedSlipAmount=quote?.total??null;selectedSlipMethod=payment;});
function choosePay(p){if(test&&!['cod','banking'].includes(p)){note('TEST တွင် COD/Banking သာ စမ်းပါ။ ငွေမလွှဲပါနှင့်။');return;}if(!test){if(p==='banking')p=firstMobilePayment(policy?.payments);if(!paymentAvailable(p)){note('ငွေလွှဲလက်ခံမည့် အကောင့်ကို ဆိုင်ဘက်မှ အတည်ပြုနေပါသည်။ ယခု မလွှဲပါနှင့်။');return false;}if(p==='cod'&&(town||cart.some(x=>prepaidOnly(x.product)))&&!codAllowed()){const why=renderCodPresentation();note(why.cardReason+' '+why.instruction);return false;}}if(!test&&payment!==p){by('slipFileInput').value='';by('slipTrxIdInput').value='';}payment=p;invalid();for(const e of document.querySelectorAll('.payment-card'))e.classList.toggle('selected',e.id==='payMethod_'+(isBank(p)?'banking':p));by('slipUploadSection').style.display=p==='cod'?'none':'block';if(p==='cod'){by('slipFileInput').value='';by('slipTrxIdInput').value='';}else if(test)by('slipTrxIdInput').value='QA-PREPAID-20261223';return true;}
const categoryBar=by('categoryContainer');
const categoryToolbar=add(by('storyCategorySection'),'div',undefined,'tlm-category-toolbar');
const categoryShare=add(categoryToolbar,'div',undefined,'tlm-selected-category-share');categoryShare.id='tlmSelectedCategoryShare';
let currentCategory='All';
function chooseCategory(name){
 currentCategory=name;for(const b of categoryBar.querySelectorAll('button[data-category]'))b.setAttribute('aria-pressed',String(b.dataset.category===name));
 catalog.setCategory(name);categoryShare.replaceChildren();
 shareControls({doc:document,target:window,root:categoryShare,kind:'cat',key:name,title:name==='All'?'ပစ္စည်းအားလုံး':name,image:name==='All'?'/original/logo.webp':categoryImage(catalog.snapshot().products,name),notice:note});
}
function renderCategoryCards(names){
 currentCategory=categoryBar.querySelector('[data-category][aria-pressed=true]')?.dataset.category??'All';categoryBar.replaceChildren();const products=catalog.snapshot().products,all=['All',...new Set(names.filter(n=>n!=='All'))];
 if(!all.includes(currentCategory))currentCategory='All';
 for(const name of all){const b=button(categoryBar,'',()=>chooseCategory(name));b.classList.add('tlm-photo-category');b.dataset.category=name;b.setAttribute('aria-pressed',String(name===currentCategory));const im=add(b,'img');im.loading='lazy';setStorefrontImage(im,name==='All'?'/original/logo.webp':categoryImage(products,name)||storefrontImagePlaceholder,'');const total=products.filter(p=>categoryContains(p,name)).length;const badge=add(b,'span',String(total),'tlm-category-count');badge.title=tr('စုစုပေါင်း ပစ္စည်းအမျိုးအစားရေ','Total products');badge.setAttribute('aria-label',tr(total+' မျိုး',total+' products'));add(b,'span',name==='All'?tr('အားလုံး','All'):name,'tlm-category-name');}
 chooseCategory(currentCategory);
}
const catalog=installStorefrontCatalog({target:window,doc:document,onAdd:addLine,onProduct:details,onPolicy:(p,browsing)=>{policy=browsing?null:p;stockInput.disabled=browsing;stockLabel.title=browsing?'Stock စာရင်းစစ်ဆဲ':'';if(browsing){renderDelivery();note('ပစ္စည်းများ ကြည့်ရှုနိုင်ပါသည်။ Stock စာရင်း အတည်ပြုပြီးမှ အော်ဒါလက်ခံပါမည်။');}else{renderBanners(p.banners);renderArticles(p.articles);renderDelivery();renderPaymentPolicy();}renderCategoryCards(p.categories??[]);if(cartModal.classList.contains('active'))by('btnSubmitOrder').disabled=!cart.length||!policy;},onNotice:note});
function togglePrivacy(){const enabled=document.body.classList.toggle('tlm-privacy-blur');try{sessionStorage.setItem('tlm-privacy-mode',enabled?'1':'0');}catch{}if(enabled)stopDetailMedia();for(const b of [by('tlmBtnPrivacy'),by('shopMenuPrivacy')])if(b){b.setAttribute('aria-pressed',String(enabled));if(b.id==='shopMenuPrivacy')b.textContent=enabled?tr('👁 Privacy Blur · ဖွင့်ထားသည်','👁 Privacy Blur · On'):tr('👁 Privacy Blur · ပိတ်ထားသည်','👁 Privacy Blur · Off');}}
function openFavorites(){const root=auxOpen('သိမ်းထားသော ပစ္စည်းများ');add(root,'p','ယခုစာမျက်နှာသုံးနေစဉ်သာ သိမ်းထားပါသည်။ ကိုယ်ရေးလုံခြုံမှုအတွက် စက်တွင် အမြဲတမ်း မသိမ်းပါ။');const list=catalog.snapshot().products.filter(p=>favorites.has(p.id));if(!list.length)add(root,'p','သိမ်းထားသော ပစ္စည်း မရှိသေးပါ။');for(const p of list){const row=add(root,'div',undefined,'shop-favorite-row');const im=add(row,'img');setStorefrontImage(im,productImage(p.images?.[0]));const b=button(row,p.name+' · '+fmt(p.price),()=>{close('shopAuxModal');details(p);});b.className='shop-favorite-name';button(row,'ဖယ်မည်',()=>{favorites.delete(p.id);openFavorites();});}}
async function openDeliveryInfo(){const root=auxOpen('Deli နှင့် ဂိတ်ခွဲများ');const noticeBox=add(root,'p','ပို့ဆောင်ရေးစာရင်း ဖွင့်နေပါသည်။');noticeBox.setAttribute('role','status');try{const data=await send('delivery-info',{});if(!Array.isArray(data.companies)||!Array.isArray(data.stations))throw Error('delivery_unconfirmed');if(!aux.classList.contains('active')||!root.contains(noticeBox))return;mountDeliveryDirectory(root,data,{add,fmt});noticeBox.remove();}catch{if(root.contains(noticeBox)){noticeBox.textContent='ပို့ဆောင်ရေးစာရင်း အတည်မပြုနိုင်သေးပါ။';button(root,'ပြန်စမ်းမည်',openDeliveryInfo);}}}
function openTrack(){const root=auxOpen('ကိုယ်ပိုင်အော်ဒါ စစ်ရန်');add(root,'p','မှာယူခဲ့သော အကောင့် သို့မဟုတ် Guest အော်ဒါတင်ခဲ့သော စက်တွင်သာ ကြည့်နိုင်ပါသည်။');const recoveredOutput=add(root,'div');button(root,'နောက်ဆုံး အော်ဒါ ပြန်စစ်မည်',async()=>{if(busy)return;busy=true;try{const r=await client.recover();if(r?.ok){confirmed=r.orderId;close('shopAuxModal');close('cartModal');await receipt.show(confirmed);}else recoveredOutput.textContent='အတည်ပြုအော်ဒါ မတွေ့ရသေးပါ။ အော်ဒါ ထပ်မတင်မီ ဆိုင်နှင့် စစ်ပါ။';}catch{recoveredOutput.textContent='အော်ဒါ အတည်မပြုရသေးပါ။ ထပ်မတင်ပါနှင့်။';}finally{busy=false;}});const id=add(root,'input');id.placeholder='ORD-YYYYMMDD-0001';id.setAttribute('aria-label','Order ID');const output=add(root,'div',undefined,'shop-track-result');button(root,'စစ်မည်',async()=>{output.replaceChildren();const v=id.value.trim();if(!validTrackedOrderId(v)){add(output,'p','အော်ဒါနံပါတ် အမှန်ထည့်ပါ။');return;}try{const epoch=memberEpoch,r=await client.receiptById(v);if(epoch!==memberEpoch||!output.isConnected||root!==output.parentElement||id.value.trim()!==v)return;add(output,'strong',displayOrderId(r.orderId,r.displayId));const trackingNumber=verifiedTrackingNumber(r.trackingNumber);if(trackingNumber)add(output,'p','Tracking Number: '+trackingNumber);add(output,'p','အခြေအနေ: '+r.status);add(output,'p','ကျသင့်ငွေ: '+fmt(r.currentTotal??r.total));add(output,'p','ငွေပေးချေမှု: '+paymentStateLabel(r.paymentState));button(output,'ဘောင်ချာ ပြန်ကြည့်မည်',async()=>{try{await receipt.show(r.orderId,{tracked:true,allowNext:confirmed===r.orderId});close('shopAuxModal');}catch{note('ဘောင်ချာ အတည်မပြုနိုင်သေးပါ။');}});}catch{add(output,'p','မတွေ့ရှိပါ သို့မဟုတ် ဤအကောင့်နှင့် မသက်ဆိုင်ပါ။');}});button(root,'အကောင့်ဝင်မည်',()=>openAccount());}
function setupMenu(){const drawer=by('tlmMenuDrawer'),head=drawer.querySelector('.tlm-drawer-head');drawer.replaceChildren(head);drawer.inert=true;drawer.setAttribute('aria-hidden','true');drawer.setAttribute('aria-modal','true');for(const b of document.querySelectorAll('[data-tlm-action="menu"]')){b.setAttribute('aria-controls','tlmMenuDrawer');b.setAttribute('aria-expanded','false');}head.querySelector('button').setAttribute('aria-label','Close Menu');
 const group=label=>{const g=add(drawer,'section',undefined,'tlm-drawer-group');const h=add(g,'div',label,'tlm-drawer-group-label');h.dataset.mmLabel=label;return g;};
 const item=(g,label,fn,id)=>{const b=button(g,label,()=>{closeDrawer();fn();});b.className='tlm-drawer-item';if(id)b.id=id;return b;};
 const account=group('ဝယ်သူအကောင့်');item(account,'👤 အကောင့်ဝင်ရန် / အသစ်ဖွင့်ရန်',()=>openAccount(),'shopMenuAccount');
 const news=group('သတင်းနှင့် ဗဟုသုတ');item(news,'📰 ဆောင်းပါးများ ဖတ်ရှုမည်',openArticles,'shopMenuArticles');
 const help=group('ဆက်သွယ်ရန်နှင့် အကူအညီ');item(help,'💬 Admin Chat',()=>openShopChat(), 'shopMenuChat');if(profile.community===true&&!test)item(help,'👥 Group Chat',openCommunity,'shopMenuGroup');item(help,'🚚 Deli & ဂိတ်ခွဲများ',openDeliveryInfo,'shopMenuDeli');
 item(help,'🔒 ကိုယ်ရေးလုံခြုံမှု အချက်အလက်',()=>{const r=auxOpen('ကိုယ်ရေးလုံခြုံမှု');add(r,'p','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ အော်ဒါနှင့် Chat ကို သက်ဆိုင်ရာ ဝယ်သူအကောင့်ဖြင့်သာ ကြည့်နိုင်ပါသည်။ Member ချိတ်ဆက်ရန် ဆိုင်မှ အတည်ပြုကုဒ် လိုပါသည်။');add(r,'p','Privacy Blur ဖွင့်လျှင် မျက်နှာပြင်ရှိ ပစ္စည်းပုံ၊ အမည်၊ အမျိုးအစားများ ဝါးမည်။ အခြားသူကို မမြင်စေလိုပါက Screen/Browser ကိုပါ လော့ခ်ချပါ။');button(r,'Privacy Blur ပြောင်းမည်',()=>{togglePrivacy();close('shopAuxModal');});},'shopMenuPrivacyInfo');
 const a=add(help,'a','📞 ဖုန်းခေါ်မည်','tlm-drawer-item');a.href='tel:+959768124433';a.id='shopMenuPhone';
 const social=add(help,'div',undefined,'shop-menu-social');for(const [name,href] of [['Viber','viber://chat?number=%2B959768124433'],['Telegram','https://t.me/tolimolimyanmar'],['Facebook','https://www.facebook.com/tolimolimyanmar'],['TikTok','https://www.tiktok.com/@tolimolimyanmar']]){const link=add(social,'a',name,'tlm-chip-btn');link.href=href;link.rel='noopener noreferrer';if(href.startsWith('https:'))link.target='_blank';}
 const shopping=group('ဈေးဝယ်နှင့် လုပ်ဆောင်ချက်များ');item(shopping,'📦 ကိုယ်ပိုင်အော်ဒါ စစ်ရန်',openTrack,'shopMenuTrack');item(shopping,'♡ သိမ်းထားသော ပစ္စည်းများ',openFavorites,'shopMenuFavorites');item(shopping,'💵 COD ရနိုင်သော ပစ္စည်းများ',()=>{catalog.resetAll();codInput.checked=true;codInput.dispatchEvent(new Event('change'));filterPanel.hidden=false;filterButton.setAttribute('aria-expanded','true');toolbar.scrollIntoView({block:'start'});},'shopMenuCod');
 item(help,'❔ မေးလေ့ရှိသော မေးခွန်းများ',()=>{const r=auxOpen('အကူအညီနှင့် FAQ');for(const [q,a] of [['အကောင့် မဖြစ်မနေဖွင့်ရမလား?','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ Private Chat အတွက် အကောင့်ဝင်ပြီး Email အတည်ပြုရန်လိုပါသည်။'],['ပို့ဆောင်ခ ဘယ်လိုစစ်ရမလဲ?','Deli နှင့် ဂိတ်ခွဲများတွင် မြို့နယ်နှင့် ပို့ဆောင်ခ စစ်နိုင်ပါသည်။ COD သည် ပစ္စည်းနှင့် မြို့နယ်ပေါ် မူတည်ပါသည်။'],['ကိုယ်ပိုင်အော်ဒါ ဘယ်လိုစစ်ရမလဲ?','အော်ဒါတင်ခဲ့သည့် အကောင့် သို့မဟုတ် Guest စက်မှ Order ID ကို အသုံးပြုပါ။'],['Privacy Blur က ဘာလုပ်ပေးသလဲ?','ပစ္စည်းပုံ၊ အမည်၊ SKU နှင့် Category ကို ဝါးပေးသည်။ စက်၏ လုံခြုံရေးကို အစားမထိုးနိုင်ပါ။']]){const d=add(r,'details',undefined,'shop-faq');add(d,'summary',q);add(d,'p',a);}},'shopMenuHelp');
 const settings=group('ဆက်တင်များ');item(settings,'👁 Privacy Blur · ပိတ်ထားသည်',togglePrivacy,'shopMenuPrivacy').setAttribute('aria-pressed','false');by('tlmBtnPrivacy').setAttribute('aria-pressed','false');
 const sound=item(settings,'',()=>setVideoMuted(!shopVideoMuted),'shopMenuSound');
 sound.title='Product video playback only; external videos require sound to be enabled.';
 const lang=item(settings,'',()=>{shopLocale=shopLocale==='en'?'my':'en';try{localStorage.setItem('tlm-shop-locale',shopLocale);}catch{}refreshShopLocale();},'shopMenuLanguage');
 lang.setAttribute('aria-label','Menu and catalog language (မြန်မာ / English)');
 const scope=add(settings,'p','','shop-locale-scope');scope.id='shopMenuLocaleScope';

 try{if(sessionStorage.getItem('tlm-privacy-mode')==='1'&&!document.body.classList.contains('tlm-privacy-blur'))togglePrivacy();}catch{}
}
const menuTranslations={
 shopMenuAccount:['👤 အကောင့်ဝင်ရန် / အသစ်ဖွင့်ရန်','👤 Sign in / Create account'],
 shopMenuArticles:['📰 ဆောင်းပါးများ ဖတ်ရှုမည်','📰 Articles'],
 shopMenuChat:['💬 Admin Chat','💬 Admin Chat'],
 shopMenuGroup:['👥 Group Chat','👥 Group Chat'],
 shopMenuDeli:['🚚 Deli & ဂိတ်ခွဲများ','🚚 Delivery & Stations'],
 shopMenuPrivacyInfo:['🔒 ကိုယ်ရေးလုံခြုံမှု အချက်အလက်','🔒 Privacy information'],
 shopMenuPhone:['📞 ဖုန်းခေါ်မည်','📞 Call us'],
 shopMenuTrack:['📦 ကိုယ်ပိုင်အော်ဒါ စစ်ရန်','📦 Track my order'],
 shopMenuFavorites:['♡ သိမ်းထားသော ပစ္စည်းများ','♡ Saved products'],
 shopMenuCod:['💵 COD ရနိုင်သော ပစ္စည်းများ','💵 COD-eligible products'],
 shopMenuHelp:['❔ မေးလေ့ရှိသော မေးခွန်းများ','❔ Frequently asked questions']};
const groupTranslations={'ဝယ်သူအကောင့်':'Account','သတင်းနှင့် ဗဟုသုတ':'News & articles','ဆက်သွယ်ရန်နှင့် အကူအညီ':'Contact & help','ဈေးဝယ်နှင့် လုပ်ဆောင်ချက်များ':'Shopping','ဆက်တင်များ':'Settings'};
function refreshShopLocale(){
 for(const [id,labels] of Object.entries(menuTranslations)){const e=by(id);if(e)e.textContent=tr(...labels);}
 for(const e of by('tlmMenuDrawer').querySelectorAll('[data-mm-label]'))e.textContent=tr(e.dataset.mmLabel,groupTranslations[e.dataset.mmLabel]??e.dataset.mmLabel);
 const privateOn=document.body.classList.contains('tlm-privacy-blur');by('shopMenuPrivacy').textContent=privateOn?tr('👁 Privacy Blur · ဖွင့်ထားသည်','👁 Privacy Blur · On'):tr('👁 Privacy Blur · ပိတ်ထားသည်','👁 Privacy Blur · Off');
 by('shopMenuLanguage').textContent=tr('🌐 Menu & ပစ္စည်းစာရင်း · မြန်မာ → English','🌐 Menu & catalog · English → မြန်မာ');
 by('shopMenuLocaleScope').textContent=tr('Menu နှင့် ပစ္စည်းစာရင်း အညွှန်းများသာ ဘာသာစကားပြောင်းမည်။ အခြားစာသားများ မူရင်းအတိုင်း ဖြစ်ပါသည်။','Changes menu and catalog labels only. Other content stays in its original language.');
 by('tlmMenuDrawer').lang=shopLocale;
 searchField.placeholder=tr('ပစ္စည်းအမည်၊ SKU ရှာရန်…','Search product name or SKU…');searchField.setAttribute('aria-label',tr('ပစ္စည်းအမည် သို့မဟုတ် SKU ရှာရန်','Search product name or SKU'));
 catalogHeading.firstElementChild.textContent=tr('ပစ္စည်းများ','Products');
 filterReset.textContent=tr('Filter ရှင်းမည်','Clear filters');
 stockLabel.lastChild.nodeValue=tr(' လက်ကျန်ရှိသော ပစ္စည်း',' In-stock products');
 codLabel.lastChild.nodeValue=tr(' COD ရသော ပစ္စည်း',' COD-eligible products');
 rangeMin.firstChild.nodeValue=tr('အနည်းဆုံး (Ks) ','Minimum (Ks) ');
 rangeMax.firstChild.nodeValue=tr('အများဆုံး (Ks) ','Maximum (Ks) ');maxInput.placeholder=tr('အကန့်အသတ်မရှိ','No maximum');
 sortLabel.firstChild.nodeValue=tr('အစီအစဉ် ','Sort by ');
 const sortLabels=[['ပုံမှန်','Default'],['ဈေးနိမ့်မှမြင့်','Price: low to high'],['ဈေးမြင့်မှနိမ့်','Price: high to low'],['Stock အများဆုံး','Most stock']];[...sortInput.options].forEach((e,i)=>e.textContent=tr(...sortLabels[i]));
 const all=by('categoryContainer').querySelector('[data-category=All] .tlm-category-name');if(all)all.textContent=tr('အားလုံး','All');
 for(const badge of by('categoryContainer').querySelectorAll('.tlm-category-count')){badge.title=tr('စုစုပေါင်း ပစ္စည်းအမျိုးအစားရေ','Total products');badge.setAttribute('aria-label',tr(badge.textContent+' မျိုး',badge.textContent+' products'));}
 refreshVideoSoundLabel();catalog.setLanguage(shopLocale);renderCodPresentation();
}
setupMenu();refreshShopLocale();
const bridge=installCheckoutButton({target:window,doc:document,client,getState:state,onNotice:note,onReceipt:async({orderId})=>{confirmed=orderId;close('cartModal');try{await receipt.show(orderId,{autoDownload:true});}catch{note('အော်ဒါ လက်ခံပြီးပါပြီ။ Order ID: '+orderId+'။ Menu မှ ကိုယ်ပိုင်အော်ဒါ ပြန်စစ်ပါ။');}try{await catalog.load();}catch{/* confirmed order is not undone by catalog refresh */}}});
async function submit(){if(busy||!policy)return;busy=true;try{if(confirmed){await receipt.show(confirmed);return;}if(step===0){if(cart.length)renderStep(1);return;}if(step===1){if(await review())renderStep(2);return;}const recovered=await client.recover();if(recovered?.ok){confirmed=recovered.orderId;close('cartModal');await receipt.show(confirmed);return;}const old=quote?.total;if(!await review())return;if(old!==quote.total){note('ကျသင့်ငွေ ပြောင်းလဲပါသည်။ ထပ်မံအတည်ပြုပါ။');return;}if(!test&&payment!=='cod'&&by('slipFileInput').files?.length&&(selectedSlipAmount!==quote.total||selectedSlipMethod!==payment)){by('slipFileInput').value='';note('ကျသင့်ငွေ သို့မဟုတ် ငွေပေးချေမှုပုံစံ ပြောင်းသွားပါသည်။ ထပ်မလွှဲမီ ဆိုင်နှင့် အရင်စစ်ပြီး ကိုက်ညီသော ပြေစာကိုသာ တင်ပါ။');return;}await bridge.submit();}catch{note('အော်ဒါအတည်ပြုချက် မရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{busy=false;}}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tlm-action]');if(!el)return;e.preventDefault();const a=el.dataset.tlmAction;
 if(a==='private-chat'){closeDrawer();await openShopChat();}else if(a==='cart')showCart();else if(a==='submit')await submit();else if(a==='step-back')renderStep(step===2?1:0);else if(a.startsWith('payment:')){if(!busy&&choosePay(a.split(':')[1]))try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}}else if(a.startsWith('close:'))close(a.slice(6));else if(a==='receipt-close')receipt.clear();else if(a==='voucher')await window.tlmSaveReceiptNow();else if(a==='voucher-share')await window.tlmShareReceipt();else if(a==='voucher-print')window.tlmPrintReceipt();else if(a==='copy')await window.tlmCopyOrderId();else if(a==='search'||a==='close-search'){if(a==='search'){toolbar.scrollIntoView({block:'nearest'});by('tlmOverlaySearchInput').focus();}else by('tlmOverlaySearchInput').blur();}else if(a==='menu'||a==='close-menu')setDrawer(a==='menu',el);else if(a==='privacy')togglePrivacy();else if(a==='home')window.scrollTo({top:0,behavior:'smooth'});
});
by('originalNextOrder').onclick=async()=>{const next=by('originalNextOrder');if(!confirmed||next.disabled||busy)return;next.disabled=true;busy=true;try{
 await client.nextOrder(confirmed);
 confirmed=null;cart=[];serverCodBlocked=false;receipt.clear();if(by('custPhone2'))by('custPhone2').value='';phoneValidation?.sync();by('slipFileInput').value='';by('slipTrxIdInput').value='';invalid();txt('tlmCartBadge','0');note(message('အော်ဒါအသစ် ရွေးနိုင်ပါပြီ။'));
 if(memberToken)try{await loadMember();}catch{member=null;clearBenefits();renderMember();memberStatus('ဝယ်သူအကောင့် ပြန်စစ်ရန်လိုပါသည်။');}
 }catch{note('အရင်အော်ဒါ အတည်ပြုမှတ်တမ်း မရှင်းရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{next.disabled=false;busy=false;}};

const phoneValidation=installCheckoutPhoneValidation(document);
for(const id of ['custName','custPhone','custPhone2','custAddress','custSpecialNote','checkoutBusGateSelect','customGateNoteInput'])by(id)?.addEventListener('input',invalid);
choosePay('cod');renderStep(1);
const priceBar=by('priceFilterBar');if(priceBar)filterPanel.insertBefore(priceBar,filterReset);
const loaded=await catalog.load();
if(!loaded){try{const r=await send('news',{});renderBanners(r.news?.banners);renderArticles(r.news?.articles);}catch{renderBanners(null);renderArticles([]);}}
try{const r=await client.recover();if(r?.ok){confirmed=r.orderId;await receipt.show(confirmed);note(message('အော်ဒါဟောင်း ပြန်တွေ့ပါပြီ။'));}}catch{note('အရင်အော်ဒါ ပြန်စစ်ပါ။');}

function openCatalogShare(){
 const route=parseLanding(location.hash);if(!route)return;
 const snap=catalog.snapshot();if(snap.partial||!snap.policy)return;
 if(route.kind==='cat'){const name=resolveCategory(route.key,snap.policy?.categories??[]);if(name&&['All',...(snap.policy?.categories??[])].includes(name))chooseCategory(name);else note('အမျိုးအစား မရရှိနိုင်တော့ပါ။');}
 else if(route.kind==='product'){const item=snap.products.find(p=>p.id===route.key);if(item)details(item);else note('ပစ္စည်း မရရှိနိုင်တော့ပါ။');}
 else{const article=publicArticles.find(a=>a.id===route.key);if(article)articleDetail(article);}
}
if(!confirmed)openCatalogShare();
window.addEventListener('hashchange',()=>{if(!confirmed)openCatalogShare();});
