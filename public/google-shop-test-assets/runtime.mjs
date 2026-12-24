import {profile} from './profile.mjs';
import {installPrivateChatUi} from './chat.mjs';
import {installStorefrontCatalog} from './catalog.mjs';
// Original storefront guest entrypoint, synthetic QA contact and policy only.
// All cashier/client mutations use the exact new checkout journal, not old JS.
const test=profile.rehearsal;const message=s=>test?'TEST '+s:s;
// Google is a separately approved provider. The default production and rehearsal
// profiles have no googleAuth flag; no button, SDK request or CSP change occurs.
// An explicitly configured profile must belong to the exact Firebase project.
const googleProject='tolimoli-myanmar-test';
const approvedUidHash='d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c',approvedBindingHash='d99f9a2cc7829f2eff2d2f36c5c21a3bb3cea39cfbf80700f3e23b5fa2c6e8b6';
const shaApproved=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const googleSettings=profile.googleAuth;
const googleConfig=googleSettings?.enabled===true&&googleSettings.projectId===googleProject&&googleSettings.authDomain===googleProject+'.firebaseapp.com'&&/^1:[0-9]+:web:[a-f0-9]+$/i.test(googleSettings.appId||'')&&window.location.origin==='https://tolimoli-business-rehearsal-20261223.pages.dev'
 ? Object.freeze({apiKey:profile.apiKey,projectId:googleProject,authDomain:googleSettings.authDomain,appId:googleSettings.appId}) : null;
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
if(!test||window.location.origin!=='https://tolimoli-business-rehearsal-20261223.pages.dev')throw Error('isolated_test_origin_required');
const by=x=>document.getElementById(x),txt=(id,v)=>{const e=by(id);if(e)e.textContent=String(v);},fmt=x=>Number(x).toLocaleString('en-US')+' Ks';
let cart=[],policy=null,carrier=null,town=null,payment='cod',confirmed=null,quote=null,step=1,generation=0,busy=false,memberToken=null,member=null,memberEpoch=0,couponCode=null,pointsUsed=0;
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
// Move only the public storefront DOM. Keep search and legacy controls' IDs.
const container=by('productGrid').parentElement,grid=by('productGrid'),toolbar=document.createElement('div');
toolbar.className='shop-toolbar';grid.before(toolbar);container.prepend(toolbar);
// Search is a separate non-authentication form, not part of any login.
const previousSearch=by('tlmOverlaySearchInput').parentElement,searchWrap=previousSearch.tagName==='FORM'?previousSearch:document.createElement('form');
if(searchWrap!==previousSearch){searchWrap.className='tlm-search-input-wrap';searchWrap.append(...previousSearch.childNodes);previousSearch.remove();}
searchWrap.id='tlmProductSearchForm';searchWrap.setAttribute('role','search');searchWrap.autocomplete='off';searchWrap.addEventListener('submit',e=>e.preventDefault());toolbar.append(searchWrap);
const searchField=by('tlmOverlaySearchInput');searchField.type='search';searchField.name='tlm_catalog_query';searchField.autocomplete='off';searchField.inputMode='search';searchField.autocapitalize='off';searchField.spellcheck=false;searchField.placeholder='ပစ္စည်းအမည်၊ SKU ရှာရန်…';searchField.setAttribute('aria-label','ပစ္စည်းအမည် သို့မဟုတ် SKU ရှာရန်');
for(const id of ['tlmSearchBackdrop','tlmSearchOverlay'])by(id)?.remove();
const filterButton=button(toolbar,'☷ Filter',()=>{filterPanel.hidden=!filterPanel.hidden;filterButton.setAttribute('aria-expanded',String(!filterPanel.hidden));});filterButton.className='shop-filter-button';filterButton.setAttribute('aria-expanded','false');filterButton.setAttribute('aria-controls','tlmSmartFilters');
const filterPanel=add(container,'section',undefined,'shop-filter-panel');filterPanel.id='tlmSmartFilters';filterPanel.hidden=true;by('storyCategorySection').after(filterPanel);
const filterTitle=add(filterPanel,'h3','Smart Filter'),stockLabel=add(filterPanel,'label'),stockInput=add(stockLabel,'input');stockInput.type='checkbox';stockInput.id='tlmStockOnly';stockLabel.append(' လက်ကျန်ရှိသော ပစ္စည်း');
const codLabel=add(filterPanel,'label'),codInput=add(codLabel,'input');codInput.type='checkbox';codInput.id='tlmCodOnly';codLabel.append(' COD ရသော ပစ္စည်း');
const rangeMin=add(filterPanel,'label','အနည်းဆုံး (Ks) '),minInput=add(rangeMin,'input');minInput.type='number';minInput.min='0';minInput.step='1';minInput.placeholder='0';minInput.id='tlmPriceMin';
const rangeMax=add(filterPanel,'label','အများဆုံး (Ks) '),maxInput=add(rangeMax,'input');maxInput.type='number';maxInput.min='0';maxInput.step='1';maxInput.placeholder='အကန့်အသတ်မရှိ';maxInput.id='tlmPriceMax';
const sortLabel=add(filterPanel,'label','အစီအစဉ် '),sortInput=add(sortLabel,'select');sortInput.id='sortFilterSelect';for(const [v,t] of [['','ပုံမှန်'],['price_low','ဈေးနိမ့်မှမြင့်'],['price_high','ဈေးမြင့်မှနိမ့်'],['stock','Stock အများဆုံး']]){const opt=add(sortInput,'option',t);opt.value=v;}
const filterReset=button(filterPanel,'Filter ရှင်းမည်',()=>{});filterReset.id='tlmFilterReset';
const catalogHeading=document.createElement('div');catalogHeading.className='shop-catalog-heading';grid.before(catalogHeading);add(catalogHeading,'h2','ပစ္စည်းများ');add(catalogHeading,'span','').id='tlmCatalogCount';
container.append(by('tlmTrustBar'),container.querySelector('.tlm-hero'));container.querySelector('.tlm-hero').hidden=true;

const denyCheckout=()=>{throw Error('test_read_only');};const captureCheckout=denyCheckout;const client=Object.freeze({quote:denyCheckout,nextOrder:denyCheckout});const receipt=Object.freeze({clear(){},show:denyCheckout});
const send=async(path,body)=>{const t=memberToken;const r=await fetch('/api/google-shop-test/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(t&&path!=='guest'?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});const j=await r.json();if(t!==memberToken||!r.ok||!j.ok)throw Error(j.code||'unconfirmed');return j;};
function invalid(){quote=null;generation++;txt('stickyDeliBadge',town?'('+town.name+')':'(မြို့နယ် ရွေးပါ)');if(!test){const qr=by('paymentQrContainer');qr.replaceChildren();qr.style.display='none';}txt('cartTotalPrice','—');txt('stickyCartTotalPrice','—');}
function productImage(x){if(test)return '/original/logo.webp';try{const u=new URL(x,location.origin);if(x&&u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}return '/original/logo.webp';}
function showCart(){
 const root=by('cartItemsList');root.replaceChildren();
 for(const item of cart){const line=add(root,'div',undefined,'cart-item shop-cart-line');const thumb=add(line,'img',undefined,'shop-cart-thumb');thumb.src=productImage(item.product.images?.[0]);thumb.alt='';thumb.referrerPolicy='no-referrer';const copy=add(line,'div',undefined,'shop-cart-copy');add(copy,'span',item.product.sku||'SKU —','shop-sku');add(copy,'strong',item.product.name);if(item.color)add(copy,'span',item.color,'shop-cart-color');const row=add(copy,'div',undefined,'shop-cart-qty');const minus=button(row,'−',()=>change(item,-1));minus.setAttribute('aria-label','အရေအတွက် လျှော့မည်');add(row,'span',String(item.qty));const plus=button(row,'+',()=>change(item,1));plus.setAttribute('aria-label','အရေအတွက် တိုးမည်');add(row,'strong',fmt(item.product.price*item.qty),'shop-cart-line-price');const remove=button(line,'×',()=>{item.qty=0;cart=cart.filter(x=>x.qty>0);invalid();showCart();});remove.setAttribute('aria-label','ပစ္စည်း ဖယ်မည်');}
 cartModal.classList.toggle('shop-cart-empty',!cart.length);
 if(!cart.length)add(root,'div','ခြင်းတောင်းထဲတွင် ပစ္စည်း မရှိသေးပါ။','tlm-cart-empty');
 by('btnSubmitOrder').disabled=!cart.length||!policy;
 txt('tlmCartBadge',cart.reduce((n,x)=>n+x.qty,0));txt('cartSubTotal',fmt(cart.reduce((n,x)=>n+x.qty*x.product.price,0)));open('cartModal');renderStep(test?1:0);cartScroll.scrollTop=0;
}
function change(item,d){const next=item.qty+d;const max=item.product.colorVariants.length?item.product.colorVariants.find(v=>v.color===item.color)?.qty??0:item.product.stock;if(next>Math.min(max,test?2:1000000)){note(message('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်'));return;}item.qty=next;cart=cart.filter(x=>x.qty>0);invalid();showCart();}
function addLine(line,product){if(!policy||confirmed){note(confirmed?'ပြေစာကို အရင်စစ်ပြီး အော်ဒါအသစ်ကို ရွေးပါ။':'အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။');return;}if(test&&product.id!=='QA-P1')return;const max=product.colorVariants.length?product.colorVariants.find(v=>v.color===line.color)?.qty??0:product.stock;const item=cart.find(x=>x.id===line.id&&x.color===line.color);if(!Number.isSafeInteger(line.qty)||line.qty<1||line.qty+(item?.qty??0)>Math.min(max,test?2:1000000)){note('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်');return;}if(item)item.qty+=line.qty;else cart.push({...line,product});invalid();showCart();}

const newsNotice=document.createElement('button');newsNotice.id='verifiedNewsNotice';newsNotice.type='button';newsNotice.className='btn-secondary';newsNotice.hidden=true;container.append(newsNotice);
function renderBanners(b){
 const promo=by('promoBannerBar'),trust=by('tlmTrustBar');promo.style.display=b?.promoEnable?'block':'none';txt('promoBannerText',b?.promoText??'');promo.title=b?.promoText??'';
 trust.replaceChildren();trust.hidden=!b?.trustEnable;if(b?.trustEnable)for(const item of b.trustItems??[])add(trust,'span',item,'tlm-trust-card tlm-trust-item');
 newsNotice.hidden=!b?.newsEnable;newsNotice.textContent=b?.newsTitle??'';newsNotice.onclick=()=>{if(!b?.newsEnable)return;txt('newsModalTitle',b.newsTitle);txt('newsModalBody',b.newsBody);open('newsModal');};
}
let publicArticles=[];
const articleHome=document.createElement('section');articleHome.id='tlmKnowledgeHome';articleHome.className='tlm-knowledge-home';const articleHomeList=add(articleHome,'div');articleHomeList.id='tlmKnowledgeHomeList';container.append(articleHome);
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
const gallery=add(detailGrid,'section',undefined,'shop-detail-gallery'),media=add(gallery,'div',undefined,'shop-detail-media');media.id='detailMediaContainer';
const thumbs=add(gallery,'div',undefined,'shop-detail-thumbs');thumbs.id='detailGalleryThumbs';
const detailInfo=add(detailGrid,'section',undefined,'shop-detail-info');
const meta=add(detailInfo,'div',undefined,'shop-detail-meta'),sku=add(meta,'span','','shop-sku');sku.id='detailSku';
const stock=add(meta,'span','','shop-stock');stock.id='detailStock';
const favorites=new Set(),favBtn=button(meta,'♡ သိမ်းမည်',()=>{});favBtn.id='shopDetailFavorite';
const title=add(detailInfo,'h2','');title.id='detailTitle';const priceRow=add(detailInfo,'div',undefined,'shop-detail-price-row'),price=add(priceRow,'strong','');price.id='detailPrice';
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
function setVideoMuted(value){shopVideoMuted=!!value;try{localStorage.setItem('tlm-shop-video-muted',shopVideoMuted?'1':'0');}catch{}for(const v of media.querySelectorAll('video'))v.muted=shopVideoMuted;if(shopVideoMuted)for(const f of media.querySelectorAll('iframe'))f.remove();refreshVideoSoundLabel();}

function stopDetailMedia(){for(const e of media.querySelectorAll('video'))e.pause();for(const e of media.querySelectorAll('iframe'))e.remove();}
new MutationObserver(()=>{if(!detailModal.classList.contains('active'))stopDetailMedia();}).observe(detailModal,{attributes:true,attributeFilter:['class']});
function publicVideo(x){try{const u=new URL(x);if(u.protocol!=='https:'||u.username||u.password||u.hash||/[<>"'\s]/u.test(x)||[...u.searchParams.keys()].some(k=>!['v','t','start','autoplay','muted','loop','preload','responsive','rel','controls'].includes(k)))return null;return u;}catch{return null;}}
function mediaPlayer(u){const host=u.hostname.toLowerCase(),path=u.pathname;
 const bunny=path.match(/^\/(?:embed|play)\/(\d+)\/([a-f0-9-]{36})\/?$/i);
 if(host==='iframe.mediadelivery.net'&&bunny)return {embed:'https://iframe.mediadelivery.net/embed/'+bunny[1]+'/'+bunny[2]+'?autoplay=false'};
 let y;if(['www.youtube.com','youtube.com','m.youtube.com'].includes(host)){y=path==='/watch'?u.searchParams.get('v'):path.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];}else if(host==='youtu.be')y=path.slice(1);
 if(/^[A-Za-z0-9_-]{11}$/.test(y||''))return {embed:'https://www.youtube-nocookie.com/embed/'+y+'?autoplay=0'};
 const vimeo=path.match(/^\/(?:video\/)?(\d{5,15})\/?$/);if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)&&vimeo)return {embed:'https://player.vimeo.com/video/'+vimeo[1]+'?autoplay=0'};
 if(host.endsWith('.b-cdn.net')&&/\.(mp4|webm)$/i.test(path))return {direct:u.href};return {};
}
function details(p){
 detailProduct=p;stopDetailMedia();media.replaceChildren();thumbs.replaceChildren();detailScroll.scrollTop=0;linked.replaceChildren();for(const a of publicArticles.filter(x=>x.relatedProduct&&(x.relatedProduct===p.id||x.relatedProduct===p.sku)))articleCard(linked,a);linked.hidden=!linked.children.length;
 title.textContent=displayProductName(p);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));favBtn.onclick=()=>{if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));};sku.textContent='SKU: '+(p.sku||'—');sku.tabIndex=0;sku.title='SKU ကူးရန်';sku.setAttribute('role','button');const copy=()=>{if(p.sku)navigator.clipboard?.writeText(p.sku).then(()=>note('SKU ကူးပြီးပါပြီ')).catch(()=>note(p.sku));};sku.onclick=copy;sku.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();copy();}};
 price.textContent=fmt(p.price);stock.textContent=policy?p.stock?'● လက်ကျန်ရှိ':'● ကုန်ပြီ':'● Stock စာရင်းစစ်ဆဲ';stock.classList.toggle('empty',!!policy&&!p.stock);for(const e of priceRow.querySelectorAll('del,span'))e.remove();
 if(Number.isSafeInteger(p.originalPrice)&&p.originalPrice>p.price){add(priceRow,'del',fmt(p.originalPrice));add(priceRow,'span',fmt(p.originalPrice-p.price)+' သက်သာ','shop-detail-save');}
 descr.textContent=p.description||'';specs.replaceChildren();for(const [k,l] of [['length','အရှည်'],['width','အကျယ်'],['girth','လုံးပတ်'],['weight','အလေးချိန်']]){const v=p.specs?.[k];if(typeof v==='string'&&v.trim()&&v!=='-'){const row=add(specs,'div');add(row,'span',l);add(row,'strong',v);}}
 related.replaceChildren();const matches=catalog.snapshot().products.filter(x=>x.id!==p.id&&p.category&&(x.category===p.category||x.categories?.includes(p.category))).slice(0,4);related.hidden=!matches.length;if(matches.length){add(related,'h3','ဆက်စပ်ပစ္စည်းများ');const row=add(related,'div',undefined,'shop-related-row');for(const x of matches){const b=button(row,'',()=>details(x));const im=add(b,'img');im.src=productImage(x.images?.[0]);im.alt='';im.referrerPolicy='no-referrer';add(b,'span',displayProductName(x));add(b,'strong',fmt(x.price));}}
 if(p.category){const row=add(specs,'div');add(row,'span','အမျိုးအစား');add(row,'strong',p.category);}desc.hidden=!descr.textContent&&!specs.children.length;
 const images=p.images?.length?p.images:['/original/logo.webp'],videos=(Array.isArray(p.videos)?p.videos:[]).map(publicVideo).filter(Boolean),items=[...images.map(src=>({src})),...videos.map(video=>({video}))];
 function selectMedia(i){stopDetailMedia();media.replaceChildren();media.classList.remove('shop-video-portrait','shop-video-active','shop-detail-zoom');const item=items[i];for(const [j,e] of [...thumbs.children].entries())e.setAttribute('aria-pressed',String(i===j));
 const im=add(media,'img');im.src=productImage(item.src??images[0]);im.alt=p.name;im.referrerPolicy='no-referrer';
 if(item.video){const player=mediaPlayer(item.video);const play=button(media,'▶ Video ကြည့်မည်',()=>{if(document.body.classList.contains('tlm-privacy-blur')){note('Video ကြည့်ရန် Privacy Blur ကို ပိတ်ပါ။');return;}if(shopVideoMuted&&!player.direct){if(!media.querySelector('.shop-video-unmute')){const why=add(media,'p',tr('ပြင်ပ Video အသံကို ဆိုင်မှ မထိန်းနိုင်ပါ။','External video audio cannot be controlled here.'),'shop-video-muted-note');why.setAttribute('role','status');const unmute=button(media,tr('Video အသံ ပြန်ဖွင့်မည်','Enable video sound'),()=>{setVideoMuted(false);unmute.remove();why.remove();});unmute.className='shop-video-unmute';}return;}if(!player.embed&&!player.direct){const link=add(media,'a','Video Link ဖွင့်မည်','shop-video-link');link.href=item.video.href;link.target='_blank';link.rel='noopener noreferrer';play.remove();return;}media.replaceChildren();media.classList.add('shop-video-active');if(p.videoOrientation==='9:16')media.classList.add('shop-video-portrait');
 if(player.embed){const f=add(media,'iframe');f.src=player.embed;f.title='Product video';f.allowFullscreen=true;f.referrerPolicy='no-referrer';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');f.setAttribute('allow','fullscreen; encrypted-media');}
 else{const v=add(media,'video');v.src=player.direct;v.controls=true;v.muted=shopVideoMuted;v.addEventListener('volumechange',()=>{if(shopVideoMuted&&!v.muted)v.muted=true;});if(shopVideoMuted){const unmute=button(media,tr('Video အသံ ပြန်ဖွင့်မည်','Enable video sound'),()=>{setVideoMuted(false);unmute.remove();});unmute.className='shop-video-unmute';}v.preload='none';v.playsInline=true;v.referrerPolicy='no-referrer';}
 if(!shopVideoMuted){const fallback=add(media,'a','Video Link ဖွင့်မည်','shop-video-link');fallback.href=item.video.href;fallback.target='_blank';fallback.rel='noopener noreferrer';}});play.className='shop-video-play';}
 else {const zoom=button(media,'⌕',()=>media.classList.toggle('shop-detail-zoom'));zoom.className='shop-detail-zoom-button';zoom.setAttribute('aria-label','ပုံချဲ့ကြည့်ရန်');media.classList.remove('shop-detail-zoom');}
 add(media,'span',(i+1)+' / '+items.length,'shop-media-count');}
 for(const [i,item] of items.entries()){const b=button(thumbs,'',()=>selectMedia(i));b.className='shop-detail-thumb';b.setAttribute('aria-label',item.video?'Video '+(i-images.length+1):'ပုံ '+(i+1));const t=add(b,'img');t.src=productImage(item.src??images[0]);t.alt='';t.referrerPolicy='no-referrer';if(item.video)add(b,'span','▶','shop-thumb-play');}
 selectMedia(0);colorRoot.replaceChildren();options.querySelector('h3').hidden=!p.colorVariants.length;
 let selected='',qty=1;qtyRoot.replaceChildren();add(qtyRoot,'span','အရေအတွက်');const minus=button(qtyRoot,'−',()=>{qty=Math.max(1,qty-1);refresh();});const num=add(qtyRoot,'span','1');const plus=button(qtyRoot,'+',()=>{if(qty<limit())qty++;refresh();});
 const limit=()=>p.colorVariants.length?p.colorVariants.find(v=>v.color===selected)?.qty??0:p.stock;
 function refresh(){buy.disabled=!policy||!limit()||qty>limit();buy.textContent='🛒 ခြင်းထဲထည့်မည်';buy.title=!policy?'Stock စာရင်းစစ်ဆဲ':!limit()?'အရောင်/လက်ကျန် စစ်ပါ':'';footPrice.textContent=fmt(p.price*qty);num.textContent=String(qty);minus.disabled=!policy||qty<=1;plus.disabled=!policy||qty>=limit();}
 for(const v of p.colorVariants){const b=button(colorRoot,v.color+(policy?' ('+v.qty+')':''),()=>{selected=v.color;qty=1;for(const e of colorRoot.querySelectorAll('button'))e.setAttribute('aria-pressed',String(e===b));refresh();});b.disabled=!!policy&&!v.qty;b.setAttribute('aria-pressed','false');}
 if(test&&p.colorVariants.filter(v=>v.qty>0).length===1)selected=p.colorVariants.find(v=>v.qty>0).color;
 refresh();chatBtn.onclick=()=>{stopDetailMedia();close('productDetailModal');openShopChat(p,selected);};buy.onclick=()=>{if(buy.disabled)return;close('productDetailModal');addLine({id:p.id,color:selected,qty},p);};open('productDetailModal');
}

function renderGate(){const box=by('customerBusGateSection'),select=by('checkoutBusGateSelect'),custom=by('customGateInputWrapper');box.style.display=town&&(carrier?.id==='bus'||carrier?.name.includes('ကားဂိတ်'))?'block':'none';select.replaceChildren();const opt=(value,title)=>{const o=add(select,'option',title);o.value=value;};opt('','-- ကားဂိတ် ရွေးချယ်ပါ --');if(box.style.display==='block'){opt('AUTO_SHOP_DELI','ဆိုင်မှ သင့်တော်သောဂိတ် ရွေးမည်');for(const st of policy.stations??[]){if(st.destinations?.includes(town.name))opt(st.id,st.name);}opt('CUSTOM_OTHER_GATE','အခြားကားဂိတ်');}custom.style.display='none';by('customGateNoteInput').value='';select.onchange=()=>{custom.style.display=select.value==='CUSTOM_OTHER_GATE'?'block':'none';invalid();};}
function renderDelivery(){const tabs=by('tlmDeliCompanyTabs');tabs.replaceChildren();for(const c of policy?.companies||[]){button(tabs,c.name,()=>{carrier=c;town=null;by('custTownshipInput').value='';by('tlmTownshipSearch').value='';invalid();renderTowns();renderGate();});}renderTowns();renderGate();}
function renderTowns(){const root=by('tlmTownshipResults');root.replaceChildren();const query=by('tlmTownshipSearch').value.toLowerCase();for(const t of carrier?.townDetails||[])if(t.name.toLowerCase().includes(query)){button(root,t.name+' · '+fmt(t.fee),()=>{town=t;by('custTownshipInput').value=t.name;by('tlmTownshipSearch').value=t.name;by('tlmTownshipSearchClear').hidden=false;invalid();txt('cartDeliveryFeeText',fmt(t.fee));renderGate();});}}
by('tlmTownshipSearch').oninput=()=>{town=null;by('custTownshipInput').value='';invalid();renderTowns();renderGate();};
by('tlmTownshipSearchClear').onclick=()=>{town=null;by('custTownshipInput').value='';by('tlmTownshipSearch').value='';by('tlmTownshipSearchClear').hidden=true;invalid();renderTowns();renderGate();};
const isBank=p=>['cbpay','ayapay','uabpay'].includes(p);
function paymentAvailable(p){return p==='cod'||Boolean(policy?.payments?.[p]);}
function codAllowed(){return town?.cod===true&&!cart.some(x=>x.product.isNonCod);}
function displayPayment(){if(test)return;const qr=by('paymentQrContainer');qr.replaceChildren();qr.style.display='none';if(payment==='cod'||!quote||!paymentAvailable(payment))return;const a=policy.payments[payment];if(isBank(payment)){const row=add(qr,'div');for(const id of ['cbpay','ayapay','uabpay'])button(row,policy.payments[id].title,async()=>{if(choosePay(id))try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}});}add(qr,'div',a.title+' · '+a.name+' · '+a.account);add(qr,'div','အတည်ပြုကျသင့်ငွေ: '+fmt(quote.total));const img=add(qr,'img');img.src=a.qr;img.alt=a.title+' QR';img.style.cssText='max-width:200px;width:100%;display:block;margin:auto';add(qr,'div','လက်ခံမည့်အမည်နှင့် ဖုန်းကို စစ်ပြီးမှ ငွေလွှဲပါ။ ပြေစာတင်ခြင်းဖြင့် ငွေဝင်ပြီးကြောင်း မအတည်ပြုသေးပါ။');qr.style.display='block';}
function renderPaymentPolicy(){if(test)return;for(const [id,key] of [['kpay','kpay'],['wave','wave'],['banking','cbpay']]){const e=by('payMethod_'+id);e.setAttribute('aria-disabled',String(!paymentAvailable(key)));e.style.opacity=paymentAvailable(key)?'1':'0.35';}for(const [id,key,field] of [['dispKpayPhone','kpay','account'],['dispKpayName','kpay','name'],['dispWavePhone','wave','account'],['dispWaveName','wave','name']])txt(id,policy?.payments?.[key]?.[field]??'အတည်ပြုရန်');}
function renderStep(n){step=n;cartTitle.textContent=n===0?'သင်၏ ခြင်းတောင်း':n===1?'ပို့ဆောင်ရေး အချက်အလက်':'ငွေပေးချေမှု';const total=by('stickyCartTotalPrice');if(n===0){total.textContent=fmt(cart.reduce((sum,x)=>sum+x.product.price*x.qty,0));txt('stickyDeliBadge','(ပို့ခ မပါသေးပါ)');}else if(n===1&&!quote){total.textContent='—';txt('stickyDeliBadge',town?'('+town.name+')':'(မြို့နယ် ရွေးပါ)');}cartModal.classList.toggle('shop-cart-review',n===0);cartScroll.scrollTop=0;by('cartModal').classList.toggle('tlm-checkout-step-2',n===2);by('checkoutStep1').style.display=n===1?'block':'none';by('checkoutStep2').style.display=n===2?'block':'none';by('tlmCheckoutBackBtn').hidden=n===0||(test&&n===1);by('btnSubmitOrder').textContent=n===0?'ပို့ဆောင်ရေး ဆက်လုပ်မည်':n===1?'ငွေပေးချေမှု ဆက်လုပ်မည်':message('အော်ဒါ တင်လိုက်မည်');for(const e of document.querySelectorAll('#checkoutStepIndicator .tlm-step'))e.classList.toggle('is-current',Number(e.dataset.step)===n);}
const state=()=>({cart:cart.map(({product,...line})=>line),display:{grandTotal:quote?.total??0},deliveryConfig:policy,deliveryName:carrier?.name,member,couponCode,pointsUsed,gift:null,selectedPayment:payment,taxi:carrier?.id==='yangon_taxi_express'});
async function review(){if(!cart.length||!town||!carrier){note(message('ပစ္စည်းနှင့် မြို့နယ်ကို ရွေးပါ။'));return false;}if(!test&&payment==='cod'&&!codAllowed()){if(!choosePay('kpay'))return false;}if(!test&&!paymentAvailable(payment)){note('ငွေလွှဲလက်ခံမည့် အကောင့် မအတည်ပြုရသေးပါ။');return false;}const seq=++generation,base=cart.reduce((n,x)=>n+x.qty*x.product.price,0)+town.fee;
 const contact={customer:by('custName').value.trim(),phone:by('custPhone').value.trim(),address:by('custAddress').value.trim(),specialNote:by('custSpecialNote').value.trim()};if(!contact.customer||!/^09[0-9]{7,10}$/.test(contact.phone)||!contact.address){note('အမည်၊ ဖုန်းနှင့် လိပ်စာ အပြည့်အစုံဖြည့်ပါ။');return false;}
 const gate=carrier.id==='bus'||carrier.name.includes('ကားဂိတ်')?by('checkoutBusGateSelect').value:null;let gateInput;if(gate==='AUTO_SHOP_DELI')gateInput={kind:'auto'};else if(['CUSTOM_OTHER','CUSTOM_OTHER_GATE'].includes(gate)){const noteText=by('customGateNoteInput').value.trim();if(!noteText){note('ကားဂိတ် အချက်အလက် ဖြည့်ပါ။');return false;}gateInput={kind:'custom',note:noteText};}else if(gate)gateInput={kind:'station',id:gate};else if(gate===''){note('ကားဂိတ် ရွေးပါ။');return false;}
 const input={cart:cart.map(({product,...line})=>line),contact,pricing:{shipping:{carrierId:carrier.id,township:town.name,...(gateInput?{gate:gateInput}:{})},payment:({cod:'COD',kpay:'KBZPay',wave:'WavePay',cbpay:'CB Pay',ayapay:'AYA Pay',uabpay:'UAB Pay',banking:'Banking'})[payment],memberCode:member?.code??null,useWallet:by('chkUseMemberWallet').checked===true,pointsUsed,couponCode,giftId:null},expectedTotal:base};
 if(!memberToken)await send('guest',{});const id='ORD-'+new Date(Date.now()+6.5*3600000).toISOString().slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().replaceAll('-','');
 const r=await send('quote',{id,...input});if(seq!==generation||!Number.isSafeInteger(r.total))return false;
 quote=r;for(const [id,v] of Object.entries({cartSubTotal:r.subtotal,cartDiscountText:r.discount,cartDeliveryFeeText:r.deliveryFee,cartTotalPrice:r.total,stickyCartTotalPrice:r.total,tlmRecapFee:r.deliveryFee,tlmRecapSub:r.subtotal,tlmRecapGrand:r.total}))txt(id,fmt(v));txt('tlmRecapCompany',carrier.name);txt('tlmRecapTown',town.name);displayPayment();return true;}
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
function syncMemberPanel(){memberToggle.hidden=!!memberToken;memberToggle.setAttribute('aria-expanded',String(memberExpanded||!!memberToken));memberLogin.hidden=!(memberExpanded||memberToken);memberCodeRow.hidden=true;memberLogin.querySelectorAll('input').forEach(x=>x.hidden=!!memberToken);const [login,logout,clear]=memberActions.children;if(login)login.hidden=!!memberToken;if(logout)logout.hidden=!memberToken;if(clear)clear.hidden=!!memberToken;for(const b of [...memberActions.children].slice(3))b.hidden=!!memberToken;}
const memberEmail=add(memberLogin,'input');memberEmail.type='email';memberEmail.setAttribute('aria-label',test?'Test buyer email':'Member email');memberEmail.placeholder=test?'Test buyer email':'Member email';
const memberPass=add(memberLogin,'input');memberPass.type='password';memberPass.setAttribute('aria-label',test?'Test buyer password':'Member password');memberPass.placeholder=test?'Test buyer password':'Member password';
memberEmail.name='username';memberEmail.autocomplete='section-tlmmember username';memberPass.name='password';memberPass.autocomplete='section-tlmmember current-password';
memberLogin.insertBefore(memberEmail,memberActions);memberLogin.insertBefore(memberPass,memberActions);
const memberStatus=s=>txt('tlmCheckoutMemberStatus',s);
function renderMember(){by('tlmCheckoutWalletRow').style.display=member?'block':'none';by('custPointsBox').style.display=member?'block':'none';by('tlmCouponRow').style.display=member?'flex':'none';by('tlmMemberCodeInput').value='';txt('tlmAvailWalletText',member?.walletCredit??0);txt('availPointsCount',member?.points??0);txt('pointsDiscountLabel','Point လျှော့ငွေကို ဆာဗာမှ အတည်ပြုမည်။');memberStatus(member?member.name+' · '+member.code:memberToken?'အတည်ပြုကုဒ် ထည့်ပါ။':message('Member ရှိပါက အကောင့်ဝင်နိုင်ပါသည်။'));syncMemberPanel();}
function clearBenefits(){by('chkUseMemberWallet').checked=false;by('chkUsePoints').checked=false;by('couponCodeInput').value='';pointsUsed=0;couponCode=null;txt('couponNotice','');invalid();}
let qaMemberLinked=false;async function loadMember(){const r=await send('member',{type:'self'});if(r.readOnly!==true||typeof r.memberLinked!=='boolean'||r.member!==null)throw Error('test_member_unconfirmed');qaMemberLinked=r.memberLinked;member=null;clearBenefits();renderMember();return r;}
const chatModal=by('liveChatModal'),chatContent=chatModal.querySelector('.modal-content'),oldChatInput=by('liveChatUserInput'),chatInput=document.createElement('textarea');chatInput.id=oldChatInput.id;chatInput.placeholder=oldChatInput.placeholder;chatInput.rows=5;chatInput.maxLength=2000;chatInput.setAttribute('aria-label','Chat message');oldChatInput.replaceWith(chatInput);
const chatPreview=by('chatProductInquiryPreview'),chatArea=by('liveChatMessagesArea'),chatSend=by('btnSendChatMsg');chatSend.textContent='TEST · ဖတ်ရန်သာ';chatSend.setAttribute('aria-label','Send chat');chatArea.replaceChildren();txt('liveChatHeaderTitle','သီးသန့် Chat မေးမြန်းရန်');const chatSub=by('liveChatHeaderTitle').nextElementSibling;if(chatSub)chatSub.textContent='TEST ONLY · Read-only Private Chat';
const chatLogin=add(chatContent,'details',undefined,'shop-chat-login');chatPreview.after(chatLogin);add(chatLogin,'summary','TEST ကိုယ်ပိုင် Chat ဖတ်ရန် Google ဖြင့်ဝင်ပါ');add(chatLogin,'p','ယခု TEST စာပို့ခြင်း ပိတ်ထားပါသည်။');
const composer=chatInput.parentElement;composer.classList.add('shop-chat-compose');const controls=add(composer,'div',undefined,'shop-chat-controls');const attach=composer.querySelector('label');if(attach){attach.insertBefore(document.createTextNode('＋'),attach.firstChild);controls.append(attach);}controls.append(chatSend);if(attach)attach.hidden=true;chatSend.disabled=true;
const oldHeaderAction=chatContent.querySelector('button[title="စကားဝိုင်းအသစ် စတင်မည်"]');if(oldHeaderAction)oldHeaderAction.hidden=true;
const chatSignIn=add(chatLogin,'form',undefined,'shop-chat-signin');chatSignIn.id='tlmChatSignInForm';chatSignIn.autocomplete='off';chatSignIn.addEventListener('submit',e=>{e.preventDefault();chatLoginBtn.click();});const chatEmail=add(chatSignIn,'input');chatEmail.type='email';chatEmail.placeholder='Member email';chatEmail.name='username';chatEmail.autocomplete='section-tlmchat username';chatEmail.setAttribute('aria-label','Chat member email');
const chatPass=add(chatSignIn,'input');chatPass.type='password';chatPass.placeholder='Password';chatPass.name='password';chatPass.autocomplete='section-tlmchat current-password';chatPass.setAttribute('aria-label','Chat member password');
const chatLoginBtn=button(chatSignIn,'အကောင့်ဝင်မည်',async()=>{const draft=chatInput.value,pass=chatPass.value;chatPass.value='';if(await signInBuyer(chatEmail.value,pass)){chatLogin.hidden=true;verifyChat.hidden=!!member||test;if(chatRefresh)chatRefresh.hidden=false;chatInput.readOnly=true;try{await buyerChat.open();if(!chatSend.disabled)verifyChat.hidden=true;chatInput.value=draft;chatInput.focus();}finally{chatInput.readOnly=false;}}else if(!memberToken)note('အကောင့် အတည်မပြုရသေးပါ။');});
chatSignIn.hidden=true;const chatAccountLinks=add(chatLogin,'div',undefined,'shop-account-links');if(googleConfig)button(chatAccountLinks,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount('login',true));
const verifyChat=button(chatContent,'Email အတည်ပြုစာ ပို့မည်',async()=>{if(!memberToken)return;verifyChat.disabled=true;try{await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:memberToken});note('အီးမေးလ် Inbox/Spam တွင် အတည်ပြု Link နှိပ်ပြီး ပြန်ဝင်ပါ။');}catch{note('အတည်ပြုစာ ပို့မရသေးပါ။ ခဏစောင့်ပါ။');}finally{verifyChat.disabled=false;}});verifyChat.hidden=true;chatPreview.after(verifyChat);
chatLogin.hidden=true;
const buyerChat=installPrivateChatUi({target:window,doc:document,role:'shopper',getIdToken:async()=>memberToken,storage:localStorage,locks:navigator.locks,onNotice:note});const chatRefresh=[...chatContent.children].find(e=>e.tagName==='BUTTON'&&e.textContent==='Chat ပြန်စစ်မည်');if(chatRefresh){chatRefresh.classList.add('shop-chat-refresh');chatPreview.before(chatRefresh);chatRefresh.hidden=true;const refresh=chatRefresh.onclick;chatRefresh.onclick=async()=>{const draft=chatInput.value;await refresh();chatInput.value=draft;};}
function logoutMember(){if(busy)return;memberEpoch++;memberToken=null;member=null;buyerChat.clear();chatPreview.replaceChildren();chatLogin.hidden=true;verifyChat.hidden=true;chatEmail.value='';chatPass.value='';confirmed=null;cart=[];receipt.clear();clearBenefits();memberPass.value='';memberEmail.value='';renderMember();txt('tlmCartBadge','0');close('cartModal');note(message('ဝယ်သူ အကောင့်ထွက်ပြီးပါပြီ။'));}
async function firebaseAuth(){throw Error('test_google_only');}
async function signInBuyer(){return false;}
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
   if(result.providerId!=='google.com'||result.user?.emailVerified!==true||typeof result.user.uid!=='string'||typeof result.user.email!=='string'||await shaApproved(result.user.uid)!==approvedUidHash||await shaApproved(result.user.uid+String.fromCharCode(92,48)+result.user.email.trim().toLowerCase())!==approvedBindingHash)throw Error('google_identity_unconfirmed');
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
  const verification=await fetch('/api/google-shop-test/identity',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}',cache:'no-store',credentials:'same-origin',redirect:'error'});
  const identity=await verification.json();
  if(!verification.ok||!identity?.ok||!(/^[a-f0-9]{64}$/).test(identity.binding||''))throw Error('google_identity_unconfirmed');
  if(seq!==memberEpoch||!remainsOpen())throw Error('google_cancelled');
  memberToken=token;token=null;await loadMember();
  if(seq!==memberEpoch||!memberToken||!remainsOpen())throw Error('google_cancelled');
  return {ok:true,recovered:false};
 }catch(e){
  if(seq===memberEpoch){memberToken=null;member=null;receipt.clear();clearBenefits();renderMember();}
  const code=e?.code||e?.message;
  const reason=['auth/popup-closed-by-user','auth/cancelled-popup-request','google_cancelled'].includes(code)?'cancelled':code==='auth/popup-blocked'?'blocked':code==='auth/account-exists-with-different-credential'?'existing':(['auth/operation-not-allowed','auth/unauthorized-domain'].includes(code)?'configuration':'failed');
  return {ok:false,reason};
 }finally{token=null;busy=false;}
}
button(memberActions,test?'Test buyer login':'Member login',async()=>{const pass=memberPass.value;memberPass.value='';await signInBuyer(memberEmail.value,pass);});
async function openShopChat(p=null,color=''){
 const draft=p?['ပစ္စည်းအမည်: '+p.name,'SKU: '+(p.sku||'—'),'ဈေးနှုန်း: '+fmt(p.price),...(color?['အရောင်: '+color]:[]),'','ဒီပစ္စည်းအကြောင်း မေးချင်ပါတယ်။'].join('\n'):chatInput.value;
 chatPreview.replaceChildren();if(p){const card=add(chatPreview,'div',undefined,'shop-chat-product'),im=add(card,'img');im.src=productImage(p.images?.[0]);im.alt='';im.referrerPolicy='no-referrer';const info=add(card,'div');add(info,'strong',p.name);add(info,'span','SKU: '+(p.sku||'—'),'shop-sku');add(info,'b',fmt(p.price));}
 chatLogin.hidden=!!memberToken;verifyChat.hidden=!memberToken||!!member||test;if(chatRefresh)chatRefresh.hidden=!memberToken;chatLogin.open=false;chatSend.disabled=true;chatInput.value=draft;open('liveChatModal');
 if(memberToken){chatInput.readOnly=true;try{await buyerChat.open();if(!chatSend.disabled)verifyChat.hidden=true;chatInput.value=draft;}finally{chatInput.readOnly=false;}}else{chatArea.replaceChildren();add(chatArea,'p','TEST အကောင့်ဝင်ပြီး ကိုယ်ပိုင် Chat ကို ဖတ်နိုင်ပါသည်။ ယခု စာမပို့ပါ။');}
}

// The public account dialog is shown instead of the higher-z-index old chat.
// Returning to the same chat preserves the existing product card and draft.
async function resumeBuyerChat(draft){
 open('liveChatModal');chatLogin.hidden=true;verifyChat.hidden=!!member||test;if(chatRefresh)chatRefresh.hidden=false;chatInput.readOnly=true;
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
function auxOpen(title){auxReturnToChat=false;closeDrawer();auxTitle.textContent=title;auxBody.replaceChildren();open('shopAuxModal');return auxBody;}
function closeAccountView(resume=true){const restore=auxReturnToChat&&resume;auxReturnToChat=false;close('shopAuxModal');if(restore)open('liveChatModal');}
function openAccount(mode='login',fromChat=false){
 const root=auxOpen('TEST · ဝယ်သူအကောင့်');if(fromChat){auxReturnToChat=true;close('liveChatModal');}
 add(root,'p','သတ်မှတ်ထားသော TEST Google account ကိုသာ ရွေးပါ။ Live Account မဟုတ်ပါ။');
 if(memberToken){
  add(root,'p','အကောင့်ဝင်ပြီးပါပြီ။');add(root,'p',qaMemberLinked?'TEST Member ချိတ်ဆက်ပြီးသားဖြစ်သည်။ Wallet/Points မပြပါ။':'TEST Member မချိတ်ထားပါ။ Google Login သာဖြစ်ပါသည်။');
  button(root,'အကောင့်ထွက်မည်',()=>{logoutMember();closeAccountView(false);});return;
 }
 let pass=null,confirmation=null;
 if(googleConfig&&mode!=='reset'){
  const googleStatus=add(root,'p','','shop-account-feedback');googleStatus.setAttribute('role','status');
  const googleButton=button(root,'Google ဖြင့် အကောင့်ဝင်မည်',()=>{});
  googleButton.id='shopGoogleLoginButton';googleButton.disabled=true;
  const remainsOpen=()=>aux.classList.contains('active')&&googleButton.isConnected&&root.contains(googleButton);
  const prepare=async()=>{googleButton.disabled=true;googleStatus.textContent='Google Login ပြင်ဆင်နေပါသည်။';try{await prepareGoogleBuyer();if(remainsOpen())googleStatus.textContent='';}catch{if(remainsOpen())googleStatus.textContent='Google Login ပြင်ဆင်မရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည် သို့မဟုတ် Google ကို ပြန်စမ်းပါ။';}finally{if(remainsOpen())googleButton.disabled=false;}};
  googleButton.onclick=async()=>{
   if(busy||!remainsOpen())return;
   if(!googleReady){await prepare();return;}
   if(pass)pass.value='';if(confirmation)confirmation.value='';
   const draft=chatInput.value;googleButton.disabled=true;googleStatus.textContent='Google အကောင့် ရွေးချယ်ပါ။';
   try{
    const result=await signInGoogleBuyer(remainsOpen);
    if(!remainsOpen())return;
    if(!result.ok){
     googleStatus.textContent=result.reason==='cancelled'?'Google Login ပယ်ဖျက်ထားပါသည်။ ပြန်စမ်းနိုင်ပါသည်။':result.reason==='blocked'?'Popup ဖွင့်ခွင့်ပြုပြီး ပြန်စမ်းပါ သို့မဟုတ် Email/Password ဖြင့် ဝင်ပါ။':result.reason==='existing'?'ရှိပြီးသား အကောင့်ဖြင့် အရင်ဝင်ပါ။ အကောင့်များ အလိုအလျောက် မချိတ်ပါ။':result.reason==='configuration'?'Google Login မဖွင့်ရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည်။':'Google အကောင့် အတည်မပြုရသေးပါ။ Email/Password ဖြင့် ဝင်နိုင်ပါသည်။';
     return;
    }
    closeAccountView(false);
    if(result.recovered)return;
    if(fromChat)await resumeBuyerChat(draft);else openAccount();
   }finally{if(remainsOpen())googleButton.disabled=false;}
  };
  prepare();
 }
 button(root,'အကောင့်မဖွင့်ဘဲ ဆက်ကြည့်မည်',()=>closeAccountView());
}
if(googleConfig)button(memberActions,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount());
const claim=Array.from(memberPanel.querySelectorAll('button')).find(x=>x.textContent.trim()==='ချိတ်ဆက်မည်');
if(claim){claim.disabled=false;claim.removeAttribute('aria-disabled');claim.onclick=async()=>{if(busy||!memberToken)return;const code=by('tlmMemberCodeInput').value.trim();if(!/^[a-f0-9]{64}$/.test(code)){memberStatus('တစ်ကြိမ်သုံး အတည်ပြုကုဒ်ထည့်ပါ။');return;}busy=true;try{await send('member',{type:'claim',code});await loadMember();}catch{memberStatus('ကုဒ် အတည်မပြုရသေးပါ။');}finally{busy=false;}};}
by('chkUseMemberWallet').onchange=()=>{if(!member)by('chkUseMemberWallet').checked=false;invalid();};
by('chkUsePoints').onchange=()=>{pointsUsed=member&&by('chkUsePoints').checked?(test?Math.min(member.points,5):member.points):0;invalid();};
const applyCoupon=by('tlmCouponRow').querySelector('button');applyCoupon.disabled=false;applyCoupon.removeAttribute('aria-disabled');applyCoupon.onclick=()=>{if(!member)return;couponCode=by('couponCodeInput').value.trim().toUpperCase()||null;invalid();txt('couponNotice','Checkout တွင် ဆာဗာမှ အတည်ပြုမည်။');};
window.addEventListener('pagehide',()=>{memberEpoch++;memberToken=null;member=null;receipt.clear();clearBenefits();renderMember();});
renderMember();
function choosePay(p){if(test&&!['cod','banking'].includes(p)){note('TEST တွင် COD/Banking သာ စမ်းပါ။ ငွေမလွှဲပါနှင့်။');return;}if(!test){if(p==='banking')p='cbpay';if(!paymentAvailable(p)){note('ငွေလွှဲလက်ခံမည့် အကောင့်ကို ဆိုင်ဘက်မှ အတည်ပြုနေပါသည်။ ယခု မလွှဲပါနှင့်။');return false;}if(p==='cod'&&town&&!codAllowed()){note('ဤပို့ဆောင်မှုအတွက် COD မရပါ။');return false;}}if(!test&&payment!==p){by('slipFileInput').value='';by('slipTrxIdInput').value='';}payment=p;invalid();for(const e of document.querySelectorAll('.payment-card'))e.classList.toggle('selected',e.id==='payMethod_'+(isBank(p)?'banking':p));by('slipUploadSection').style.display=p==='cod'?'none':'block';if(p==='cod'){by('slipFileInput').value='';by('slipTrxIdInput').value='';}else if(test)by('slipTrxIdInput').value='QA-PREPAID-20261223';return true;}
const catalog=installStorefrontCatalog({target:window,doc:document,onAdd:addLine,onProduct:details,onPolicy:(p,browsing)=>{policy=browsing?null:p;stockInput.disabled=browsing;stockLabel.title=browsing?'Stock စာရင်းစစ်ဆဲ':'';if(browsing){note('ပစ္စည်းများ ကြည့်ရှုနိုင်ပါသည်။ Stock စာရင်း အတည်ပြုပြီးမှ အော်ဒါလက်ခံပါမည်။');}else{renderBanners(p.banners);renderArticles(p.articles);renderDelivery();renderPaymentPolicy();}const cats=by('categoryContainer');cats.replaceChildren();for(const name of ['All',...new Set(p.categories??[])]){const b=button(cats,name==='All'?tr('အားလုံး','All'):name,()=>{for(const n of cats.children)n.setAttribute('aria-pressed',String(n===b));catalog.setCategory(name);});b.setAttribute('aria-pressed',String(name==='All'));}if(cartModal.classList.contains('active'))by('btnSubmitOrder').disabled=!cart.length||!policy;},onNotice:note});
function togglePrivacy(){const enabled=document.body.classList.toggle('tlm-privacy-blur');try{sessionStorage.setItem('tlm-qa-google-privacy-mode',enabled?'1':'0');}catch{}if(enabled)stopDetailMedia();for(const b of [by('tlmBtnPrivacy'),by('shopMenuPrivacy')])if(b){b.setAttribute('aria-pressed',String(enabled));if(b.id==='shopMenuPrivacy')b.textContent=enabled?tr('👁 Privacy Blur · ဖွင့်ထားသည်','👁 Privacy Blur · On'):tr('👁 Privacy Blur · ပိတ်ထားသည်','👁 Privacy Blur · Off');}}
function openFavorites(){const root=auxOpen('သိမ်းထားသော ပစ္စည်းများ');add(root,'p','ယခုစာမျက်နှာသုံးနေစဉ်သာ သိမ်းထားပါသည်။ ကိုယ်ရေးလုံခြုံမှုအတွက် စက်တွင် အမြဲတမ်း မသိမ်းပါ။');const list=catalog.snapshot().products.filter(p=>favorites.has(p.id));if(!list.length)add(root,'p','သိမ်းထားသော ပစ္စည်း မရှိသေးပါ။');for(const p of list){const row=add(root,'div',undefined,'shop-favorite-row');const im=add(row,'img');im.src=productImage(p.images?.[0]);im.alt='';im.referrerPolicy='no-referrer';const b=button(row,p.name+' · '+fmt(p.price),()=>{close('shopAuxModal');details(p);});b.className='shop-favorite-name';button(row,'ဖယ်မည်',()=>{favorites.delete(p.id);openFavorites();});}}
async function openDeliveryInfo(){const root=auxOpen('Deli နှင့် ဂိတ်ခွဲများ');const noticeBox=add(root,'p','ပို့ဆောင်ရေးစာရင်း ဖွင့်နေပါသည်။');noticeBox.setAttribute('role','status');try{const data=await send('delivery-info',{});if(!Array.isArray(data.companies)||!Array.isArray(data.stations))throw Error('delivery_unconfirmed');if(!aux.classList.contains('active')||!root.contains(noticeBox))return;noticeBox.remove();const input=add(root,'input');input.placeholder='မြို့နယ် / Deli / ဂိတ် ရှာပါ';input.setAttribute('aria-label','Delivery directory search');input.type='search';input.autocomplete='off';input.name='tlm_delivery_search';const count=add(root,'p','','shop-delivery-count');count.setAttribute('role','status');const result=add(root,'div',undefined,'shop-delivery-directory');const render=()=>{const q=input.value.trim().toLowerCase();result.replaceChildren();let townCount=0;for(const c of data.companies){const towns=c.townDetails.filter(t=>[c.name,t.name].some(v=>String(v).toLowerCase().includes(q)));if(!towns.length)continue;townCount+=towns.length;const section=add(result,'details');section.open=!!q;add(section,'summary',c.name+' · '+towns.length+' မြို့နယ်');if(c.days)add(section,'p',c.days);if(c.customerNotice)add(section,'p',c.customerNotice);for(const t of towns){const row=add(section,'div',undefined,'shop-delivery-row');add(row,'span',t.name);add(row,'strong',fmt(t.fee)+(t.cod?' · COD':' · ကြိုတင်ငွေချေ'));}}
 const ss=data.stations.filter(t=>[t.name,...(t.destinations??[])].some(x=>String(x).toLowerCase().includes(q)));if(ss.length){const section=add(result,'details');section.open=!!q;add(section,'summary','ကားဂိတ်များ · '+ss.length);for(const t of ss){const row=add(section,'div',undefined,'shop-delivery-row');add(row,'span',t.name);add(row,'small',t.duration||'');}}count.textContent=townCount+' မြို့နယ် · '+ss.length+' ကားဂိတ်';if(!result.children.length)add(result,'p','မတွေ့ရှိပါ။');};input.oninput=render;render();}catch{if(root.contains(noticeBox)){noticeBox.textContent='ပို့ဆောင်ရေးစာရင်း အတည်မပြုနိုင်သေးပါ။';button(root,'ပြန်စမ်းမည်',openDeliveryInfo);}}}
function openTrack(){const root=auxOpen('ကိုယ်ပိုင်အော်ဒါ စစ်ရန်');add(root,'p','မှာယူခဲ့သော အကောင့် သို့မဟုတ် Guest အော်ဒါတင်ခဲ့သော စက်တွင်သာ ကြည့်နိုင်ပါသည်။');const id=add(root,'input');id.placeholder='ORD-...';id.setAttribute('aria-label','Order ID');const output=add(root,'div',undefined,'shop-track-result');button(root,'စစ်မည်',async()=>{output.replaceChildren();const v=id.value.trim();if(!/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(v)){add(output,'p','အော်ဒါနံပါတ် အမှန်ထည့်ပါ။');return;}try{const j=await send('receipt',{id:v});const r=j.receipt;if(!r||r.orderId!==v)throw Error('not_available');add(output,'strong',r.orderId);add(output,'p','အခြေအနေ: '+r.status);add(output,'p','ကျသင့်ငွေ: '+fmt(r.currentTotal??r.total));add(output,'p','ငွေပေးချေမှု: '+r.paymentState);}catch{add(output,'p','မတွေ့ရှိပါ သို့မဟုတ် ဤအကောင့်နှင့် မသက်ဆိုင်ပါ။');}});button(root,'အကောင့်ဝင်မည်',()=>openAccount());}
function setupMenu(){const drawer=by('tlmMenuDrawer'),head=drawer.querySelector('.tlm-drawer-head');drawer.replaceChildren(head);drawer.inert=true;drawer.setAttribute('aria-hidden','true');drawer.setAttribute('aria-modal','true');for(const b of document.querySelectorAll('[data-tlm-action="menu"]')){b.setAttribute('aria-controls','tlmMenuDrawer');b.setAttribute('aria-expanded','false');}head.querySelector('button').setAttribute('aria-label','Close Menu');
 const group=label=>{const g=add(drawer,'section',undefined,'tlm-drawer-group');const h=add(g,'div',label,'tlm-drawer-group-label');h.dataset.mmLabel=label;return g;};
 const item=(g,label,fn,id)=>{const b=button(g,label,()=>{closeDrawer();fn();});b.className='tlm-drawer-item';if(id)b.id=id;return b;};
 const account=group('ဝယ်သူအကောင့်');item(account,'👤 အကောင့်ဝင်ရန် / အသစ်ဖွင့်ရန်',()=>openAccount(),'shopMenuAccount');
 const news=group('သတင်းနှင့် ဗဟုသုတ');item(news,'📰 ဆောင်းပါးများ ဖတ်ရှုမည်',openArticles,'shopMenuArticles');
 const help=group('ဆက်သွယ်ရန်နှင့် အကူအညီ');item(help,'💬 Admin Chat',()=>openShopChat(), 'shopMenuChat');item(help,'🚚 Deli & ဂိတ်ခွဲများ',openDeliveryInfo,'shopMenuDeli');
 item(help,'🔒 ကိုယ်ရေးလုံခြုံမှု အချက်အလက်',()=>{const r=auxOpen('ကိုယ်ရေးလုံခြုံမှု');add(r,'p','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ အော်ဒါနှင့် Chat ကို သက်ဆိုင်ရာ ဝယ်သူအကောင့်ဖြင့်သာ ကြည့်နိုင်ပါသည်။ Member ချိတ်ဆက်ရန် ဆိုင်မှ အတည်ပြုကုဒ် လိုပါသည်။');add(r,'p','Privacy Blur ဖွင့်လျှင် မျက်နှာပြင်ရှိ ပစ္စည်းပုံ၊ အမည်၊ အမျိုးအစားများ ဝါးမည်။ အခြားသူကို မမြင်စေလိုပါက Screen/Browser ကိုပါ လော့ခ်ချပါ။');button(r,'Privacy Blur ပြောင်းမည်',()=>{togglePrivacy();close('shopAuxModal');});},'shopMenuPrivacyInfo');
 const a=add(help,'a','📞 ဖုန်းခေါ်မည်','tlm-drawer-item');a.href='tel:+959768124433';a.id='shopMenuPhone';
 const social=add(help,'div',undefined,'shop-menu-social');for(const [name,href] of [['Viber','viber://chat?number=%2B959768124433'],['Telegram','https://t.me/tolimolimyanmar'],['Facebook','https://www.facebook.com/tolimolimyanmar'],['TikTok','https://www.tiktok.com/@tolimolimyanmar']]){const link=add(social,'a',name,'tlm-chip-btn');link.href=href;link.rel='noopener noreferrer';if(href.startsWith('https:'))link.target='_blank';}
 const shopping=group('ဈေးဝယ်နှင့် လုပ်ဆောင်ချက်များ');item(shopping,'📦 ကိုယ်ပိုင်အော်ဒါ စစ်ရန်',openTrack,'shopMenuTrack');item(shopping,'♡ သိမ်းထားသော ပစ္စည်းများ',openFavorites,'shopMenuFavorites');item(shopping,'💵 COD ရနိုင်သော ပစ္စည်းများ',()=>{catalog.resetAll();codInput.checked=true;codInput.dispatchEvent(new Event('change'));filterPanel.hidden=false;filterButton.setAttribute('aria-expanded','true');toolbar.scrollIntoView({block:'start'});},'shopMenuCod');
 item(help,'❔ မေးလေ့ရှိသော မေးခွန်းများ',()=>{const r=auxOpen('အကူအညီနှင့် FAQ');for(const [q,a] of [['အကောင့် မဖြစ်မနေဖွင့်ရမလား?','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ Private Chat အတွက် အကောင့်ဝင်ပြီး Email အတည်ပြုရန်လိုပါသည်။'],['ပို့ဆောင်ခ ဘယ်လိုစစ်ရမလဲ?','Deli နှင့် ဂိတ်ခွဲများတွင် မြို့နယ်နှင့် ပို့ဆောင်ခ စစ်နိုင်ပါသည်။ COD သည် ပစ္စည်းနှင့် မြို့နယ်ပေါ် မူတည်ပါသည်။'],['ကိုယ်ပိုင်အော်ဒါ ဘယ်လိုစစ်ရမလဲ?','အော်ဒါတင်ခဲ့သည့် အကောင့် သို့မဟုတ် Guest စက်မှ Order ID ကို အသုံးပြုပါ။'],['Privacy Blur က ဘာလုပ်ပေးသလဲ?','ပစ္စည်းပုံ၊ အမည်၊ SKU နှင့် Category ကို ဝါးပေးသည်။ စက်၏ လုံခြုံရေးကို အစားမထိုးနိုင်ပါ။']]){const d=add(r,'details',undefined,'shop-faq');add(d,'summary',q);add(d,'p',a);}},'shopMenuHelp');
 const features=group('TEST · Community & Promotion');item(features,'👥 TEST Group Chat',()=>location.assign('/group-chat-test'),'shopMenuTestGroup');item(features,'🎁 TEST Lucky Wheel',()=>location.assign('/lucky-wheel-test'),'shopMenuTestWheel');
 const settings=group('ဆက်တင်များ');item(settings,'👁 Privacy Blur · ပိတ်ထားသည်',togglePrivacy,'shopMenuPrivacy').setAttribute('aria-pressed','false');by('tlmBtnPrivacy').setAttribute('aria-pressed','false');
 const sound=item(settings,'',()=>setVideoMuted(!shopVideoMuted),'shopMenuSound');
 sound.title='Product video playback only; external videos require sound to be enabled.';
 const lang=item(settings,'',()=>{shopLocale=shopLocale==='en'?'my':'en';try{localStorage.setItem('tlm-shop-locale',shopLocale);}catch{}refreshShopLocale();},'shopMenuLanguage');
 lang.setAttribute('aria-label','Menu and catalog language (မြန်မာ / English)');
 const scope=add(settings,'p','','shop-locale-scope');scope.id='shopMenuLocaleScope';

 try{if(sessionStorage.getItem('tlm-qa-google-privacy-mode')==='1'&&!document.body.classList.contains('tlm-privacy-blur'))togglePrivacy();}catch{}
}
const menuTranslations={
 shopMenuAccount:['👤 Google TEST အကောင့်ဝင်ရန်','👤 Google TEST sign in'],
 shopMenuArticles:['📰 ဆောင်းပါးများ ဖတ်ရှုမည်','📰 Articles'],
 shopMenuChat:['💬 Admin Chat','💬 Admin Chat'],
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
 const all=by('categoryContainer').firstElementChild;if(all)all.textContent=tr('အားလုံး','All');
 refreshVideoSoundLabel();catalog.setLanguage(shopLocale);
}
setupMenu();refreshShopLocale();for(const id of ['shopMenuTrack','shopMenuDeli','shopMenuPhone','shopMenuCod','shopMenuArticles'])by(id)?.remove();for(const a of by('tlmMenuDrawer').querySelectorAll('a'))a.remove();
const submit=denyCheckout;
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tlm-action]');if(!el)return;e.preventDefault();const action=el.dataset.tlmAction;
 if(action==='private-chat'){closeDrawer();await openShopChat();}
 else if(action.startsWith('close:'))close(action.slice(6));
 else if(action==='search'){toolbar.scrollIntoView({block:'nearest'});by('tlmOverlaySearchInput').focus();}
 else if(action==='close-search')by('tlmOverlaySearchInput').blur();
 else if(action==='menu'||action==='close-menu')setDrawer(action==='menu',el);
 else if(action==='privacy')togglePrivacy();
 else if(action==='home')window.scrollTo({top:0,behavior:'smooth'});
 else if(action==='exit'){logoutMember();document.body.replaceChildren();location.replace('/google-shop-test');}
});
for(const el of document.querySelectorAll('[data-tlm-action="cart"],[data-tlm-action="submit"],[data-tlm-action^="payment:"]')){el.hidden=true;el.disabled=true;}
by('btnSubmitOrder').disabled=true;memberCodeRow.hidden=true;
for(const id of ['custName','custPhone','custAddress','custSpecialNote','checkoutBusGateSelect','customGateNoteInput'])by(id)?.addEventListener('input',invalid);
choosePay('cod');renderStep(1);
const priceBar=by('priceFilterBar');if(priceBar)filterPanel.insertBefore(priceBar,filterReset);
const loaded=await catalog.load();
if(!loaded){try{const r=await send('news',{});renderBanners(r.news?.banners);renderArticles(r.news?.articles);}catch{renderBanners(null);renderArticles([]);}}

