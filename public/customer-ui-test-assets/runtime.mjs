import {profile} from './profile.mjs';
import {installStorefrontCatalog,setStorefrontImage,storefrontImagePlaceholder} from './catalog.mjs';
import {stockStatus,variantQty,availableToAdd,initialVariant,quantityControls} from './buyer-stock.mjs';
import {mountDeliveryDirectory} from './delivery-directory.mjs';
import {previewFetch, previewAuth, chatProducts, questions, previewDraft} from './preview-services.mjs';
if(location.origin!=='https://tolimoli-business-rehearsal-20261223.pages.dev'||!['/customer-ui-test','/customer-ui-test.html'].includes(location.pathname)||location.search||profile.previewOnly!==true)throw Error('TEST_ONLY');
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
  loc.replace('/customer-ui-test-exit');
 },true);
}
installQuickExit(document,location);

const test=false,message=s=>'TEST '+s,googleConfig=true;
const safeMemory=new Map(),previewStorage={getItem:key=>safeMemory.get(key)??null,setItem:(key,val)=>safeMemory.set(key,String(val)),removeItem:key=>safeMemory.delete(key)};
const by=x=>document.getElementById(x),txt=(id,v)=>{const e=by(id);if(e)e.textContent=String(v);},fmt=x=>Number(x).toLocaleString('en-US')+' Ks';
let cart=[],policy=null,carrier=null,town=null,payment='cod',confirmed=null,quote=null,step=1,generation=0,busy=false,memberToken=null,memberProvider=null,member=null,memberEpoch=0,couponCode=null,pointsUsed=0;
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

const client={recover:async()=>null,receipt:async()=>{throw Error('checkout_off')},submit:async()=>{throw Error('checkout_off')},nextOrder:async()=>{throw Error('checkout_off')}},receipt={clear:()=>{},show:async()=>{throw Error('checkout_off')}};
const send=async(path,body)=>{const result=await previewFetch('/api/business/'+path,{method:'POST',body:JSON.stringify(body)});const j=await result.json();if(!result.ok||!j.ok)throw Error(j.code||'preview_only');return j;};
function invalid(){quote=null;generation++;txt('stickyDeliBadge',town?'('+town.name+')':'(မြို့နယ် ရွေးပါ)');if(!test){const qr=by('paymentQrContainer');qr.replaceChildren();qr.style.display='none';}txt('cartTotalPrice','—');txt('stickyCartTotalPrice','—');}
function productImage(x){try{const u=new URL(x,location.origin);if(u.origin===location.origin&&/^\/full-shop-test-assets\/media\/product-[1-8]\.svg$/.test(u.pathname)&&!u.search&&!u.hash)return u.href;}catch{}return storefrontImagePlaceholder;}
function showCart(){
 const root=by('cartItemsList');root.replaceChildren();
 for(const item of cart){const line=add(root,'div',undefined,'cart-item shop-cart-line');const thumb=add(line,'img',undefined,'shop-cart-thumb');setStorefrontImage(thumb,productImage(item.product.images?.[0]));const copy=add(line,'div',undefined,'shop-cart-copy');add(copy,'span',item.product.sku||'SKU —','shop-sku');add(copy,'strong',item.product.name);if(item.color)add(copy,'span',item.color,'shop-cart-color');const row=add(copy,'div',undefined,'shop-cart-qty');const minus=button(row,'−',()=>change(item,-1));minus.setAttribute('aria-label','အရေအတွက် လျှော့မည်');add(row,'span',String(item.qty));const plus=button(row,'+',()=>change(item,1));plus.setAttribute('aria-label','အရေအတွက် တိုးမည်');plus.disabled=!policy||!!confirmed||availableToAdd(item.product,item.color,{cart,test})<=0;add(row,'strong',fmt(item.product.price*item.qty),'shop-cart-line-price');const remove=button(line,'×',()=>{item.qty=0;cart=cart.filter(x=>x.qty>0);invalid();showCart();});remove.setAttribute('aria-label','ပစ္စည်း ဖယ်မည်');}
 cartModal.classList.toggle('shop-cart-empty',!cart.length);
 if(!cart.length)add(root,'div','ခြင်းတောင်းထဲတွင် ပစ္စည်း မရှိသေးပါ။','tlm-cart-empty');
 by('btnSubmitOrder').disabled=true;
 txt('tlmCartBadge',cart.reduce((n,x)=>n+x.qty,0));txt('cartSubTotal',fmt(cart.reduce((n,x)=>n+x.qty*x.product.price,0)));open('cartModal');renderStep(test?1:0);cartScroll.scrollTop=0;
}
function change(item,d){if(d>0&&(!policy||confirmed)){note('အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။');return;}const next=item.qty+d;const max=item.product.colorVariants.length?item.product.colorVariants.find(v=>v.color===item.color)?.qty??0:item.product.stock;if(next>Math.min(max,test?2:1000000)){note(message('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်'));return;}item.qty=next;cart=cart.filter(x=>x.qty>0);invalid();showCart();}
function addLine(line,product){if(!policy||confirmed){note(confirmed?'ပြေစာကို အရင်စစ်ပြီး အော်ဒါအသစ်ကို ရွေးပါ။':'အော်ဒါ လက်ခံခြင်း ယာယီပိတ်ထားပါသည်။');return;}if(test&&product.id!=='QA-P1')return;const max=product.colorVariants.length?product.colorVariants.find(v=>v.color===line.color)?.qty??0:product.stock;const item=cart.find(x=>x.id===line.id&&x.color===line.color);if(!Number.isSafeInteger(line.qty)||line.qty<1||line.qty+(item?.qty??0)>Math.min(max,test?2:1000000)){note('လက်ကျန် / အရေအတွက် ကန့်သတ်ချက်');return;}if(item)item.qty+=line.qty;else cart.push({...line,product});invalid();showCart();}

const newsNotice=document.createElement('button');newsNotice.id='verifiedNewsNotice';newsNotice.type='button';newsNotice.className='btn-secondary';newsNotice.hidden=true;container.append(newsNotice);
function renderBanners(b){
 const promo=by('promoBannerBar'),trust=by('tlmTrustBar');promo.style.display=b?.promoEnable?'block':'none';txt('promoBannerText',b?.promoText??'');promo.title=b?.promoText??'';
 trust.replaceChildren();trust.hidden=!b?.trustEnable;if(b?.trustEnable)for(const item of b.trustItems??[])add(trust,'span',item,'tlm-trust-card tlm-trust-item');
 newsNotice.hidden=!b?.newsEnable;newsNotice.textContent=b?.newsTitle??'';newsNotice.onclick=()=>{if(!b?.newsEnable)return;txt('newsModalTitle',b.newsTitle);txt('newsModalBody',b.newsBody);open('newsModal');};
}
let publicArticles=[];
const articleHome=document.createElement('section');articleHome.id='tlmKnowledgeHome';articleHome.className='tlm-knowledge-home';const articleHomeList=add(articleHome,'div');articleHomeList.id='tlmKnowledgeHomeList';container.append(articleHome);
function safeArticleLink(){/* no external links in this synthetic preview */}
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
const title=add(detailInfo,'h2','');title.id='detailTitle';const priceRow=add(detailInfo,'div',undefined,'shop-detail-price-row'),price=add(priceRow,'strong','');price.id='detailPrice';
const options=add(detailInfo,'section',undefined,'shop-detail-box');add(options,'h3','အရောင်ရွေးချယ်ပါ');const colorRoot=add(options,'div',undefined,'shop-detail-colors');colorRoot.id='detailColorContainer';
const qtyRoot=add(options,'div',undefined,'shop-detail-qty');qtyRoot.id='tlmDetailQty';
const privacy=add(detailInfo,'div','🔒 ၁၀၀% လျှို့ဝှက် ထုပ်ပိုးပို့ဆောင်မှု','shop-detail-trust');
const desc=add(detailInfo,'details',undefined,'shop-detail-box');desc.open=true;add(desc,'summary','ပစ္စည်းအကြောင်း');const descr=add(desc,'p','');descr.id='detailDescription';const specs=add(desc,'div',undefined,'shop-detail-specs');
const linked=add(detailInfo,'div',undefined,'shop-detail-links');linked.id='detailLinkedArticles';const related=add(detailInfo,'section',undefined,'shop-detail-box shop-related');
const detailFoot=add(detailContent,'div',undefined,'shop-detail-foot'),footPrice=add(detailFoot,'strong',''),chatBtn=button(detailFoot,'💬 Chat မေးမည်',()=>{});chatBtn.id='detailChatBtn';const buy=button(detailFoot,'🛒 ခြင်းထဲထည့်မည်',()=>{});buy.id='detailAddToCartBtn';buy.className='btn-gold';
let detailProduct=null;
let shopVideoMuted=false,shopLocale='my';
try{shopVideoMuted=previewStorage.getItem('tlm-shop-video-muted')==='1';shopLocale=previewStorage.getItem('tlm-shop-locale')==='en'?'en':'my';}catch{}
const tr=(my,en)=>shopLocale==='en'?en:my;
const displayProductName=p=>shopLocale==='en'&&typeof p.name_en==='string'&&p.name_en.trim()?p.name_en:p.name;
function refreshVideoSoundLabel(){const b=by('shopMenuSound');if(b){b.textContent=shopVideoMuted?tr('🔇 Video အသံ · ပိတ်ထားသည်','🔇 Video sound · Muted'):tr('🔊 Video အသံ · ဖွင့်ထားသည်','🔊 Video sound · On');b.setAttribute('aria-pressed',String(shopVideoMuted));}}
function setVideoMuted(value){shopVideoMuted=!!value;try{previewStorage.setItem('tlm-shop-video-muted',shopVideoMuted?'1':'0');}catch{}for(const v of media.querySelectorAll('video'))v.muted=shopVideoMuted;if(shopVideoMuted)for(const f of media.querySelectorAll('iframe'))f.remove();for(const a of [...videoActions.querySelectorAll('.shop-video-fallback'),...media.querySelectorAll('.shop-video-link')])a.hidden=shopVideoMuted;refreshVideoSoundLabel();}

let cancelVideoAttempt=()=>{};
function stopDetailMedia(){cancelVideoAttempt();cancelVideoAttempt=()=>{};for(const e of media.querySelectorAll('video'))e.pause();for(const e of media.querySelectorAll('iframe'))e.remove();}
new MutationObserver(()=>{if(!detailModal.classList.contains('active'))stopDetailMedia();}).observe(detailModal,{attributes:true,attributeFilter:['class']});
function publicVideo(x){try{const u=new URL(x);return u.origin===location.origin&&['/full-shop-test-assets/media/sample.mp4','/customer-ui-test-assets/provider-test'].includes(u.pathname)&&!u.search&&!u.hash?u:null;}catch{return null;}}
function mediaPlayer(u){if(u.origin!==location.origin||u.search||u.hash)return {};if(u.pathname==='/full-shop-test-assets/media/sample.mp4')return {direct:u.href};if(u.pathname==='/customer-ui-test-assets/provider-test')return {embed:u.href,referrerPolicy:'no-referrer',standardYoutube:true};return {};}
function details(p){
 detailProduct=p;stopDetailMedia();media.replaceChildren();thumbs.replaceChildren();detailScroll.scrollTop=0;linked.replaceChildren();for(const a of publicArticles.filter(x=>x.relatedProduct&&(x.relatedProduct===p.id||x.relatedProduct===p.sku)))articleCard(linked,a);linked.hidden=!linked.children.length;
 title.textContent=displayProductName(p);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));favBtn.onclick=()=>{if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);favBtn.textContent=favorites.has(p.id)?'♥ သိမ်းပြီး':'♡ သိမ်းမည်';favBtn.setAttribute('aria-pressed',String(favorites.has(p.id)));};sku.textContent='SKU: '+(p.sku||'—');sku.tabIndex=0;sku.title='SKU ကူးရန်';sku.setAttribute('role','button');const copy=()=>{if(p.sku)navigator.clipboard?.writeText(p.sku).then(()=>note('SKU ကူးပြီးပါပြီ')).catch(()=>note(p.sku));};sku.onclick=copy;sku.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();copy();}};
 price.textContent=fmt(p.price);for(const e of priceRow.querySelectorAll('del,span'))e.remove();
 if(Number.isSafeInteger(p.originalPrice)&&p.originalPrice>p.price){add(priceRow,'del',fmt(p.originalPrice));add(priceRow,'span',fmt(p.originalPrice-p.price)+' သက်သာ','shop-detail-save');}
 descr.textContent=p.description||'';specs.replaceChildren();for(const [k,l] of [['length','အရှည်'],['width','အကျယ်'],['girth','လုံးပတ်'],['weight','အလေးချိန်']]){const v=p.specs?.[k];if(typeof v==='string'&&v.trim()&&v!=='-'){const row=add(specs,'div');add(row,'span',l);add(row,'strong',v);}}
 related.replaceChildren();const matches=catalog.snapshot().products.filter(x=>x.id!==p.id&&p.category&&(x.category===p.category||x.categories?.includes(p.category))).slice(0,4);related.hidden=!matches.length;if(matches.length){add(related,'h3','ဆက်စပ်ပစ္စည်းများ');const row=add(related,'div',undefined,'shop-related-row');for(const x of matches){const b=button(row,'',()=>details(x));const im=add(b,'img');setStorefrontImage(im,productImage(x.images?.[0]));add(b,'span',displayProductName(x));add(b,'strong',fmt(x.price));}}
 if(p.category){const row=add(specs,'div');add(row,'span','အမျိုးအစား');add(row,'strong',p.category);}desc.hidden=!descr.textContent&&!specs.children.length;
 const images=p.images?.length?p.images:[null],videos=(Array.isArray(p.videos)?p.videos:[]).map(publicVideo).filter(Boolean),items=[...images.map(src=>({src})),...videos.map(video=>({video}))];
 youtubeNotice.hidden=!items.some(item=>item.video&&mediaPlayer(item.video).standardYoutube);
 youtubeNotice.textContent=tr('TEST YouTube ပုံစံနမူနာ · Google / YouTube အစစ်မချိတ်ပါ။','TEST simulated video player. No real provider or identity is connected.');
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
 if(!shopVideoMuted){const fallback=add(media,'a',player.standardYoutube?tr('↗ TEST Video / Sign in နမူနာ','↗ Open TEST provider example'):tr('↗ Video Link သီးခြားဖွင့်မည်','↗ Open video directly'),'shop-video-link');fallback.href=item.video.href;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.onclick=e=>{if(shopVideoMuted||document.body.classList.contains('tlm-privacy-blur'))e.preventDefault();};}};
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
function renderStep(n){step=0;cartTitle.textContent='သင်၏ ခြင်းတောင်း · TEST';txt('stickyCartTotalPrice',fmt(cart.reduce((sum,x)=>sum+x.product.price*x.qty,0)));txt('stickyDeliBadge','(TEST နမူနာစုစုပေါင်း)');cartModal.classList.add('shop-cart-review');cartScroll.scrollTop=0;cartModal.classList.remove('tlm-checkout-step-2');by('checkoutStep1').style.display='none';by('checkoutStep2').style.display='none';by('tlmCheckoutBackBtn').hidden=true;const b=by('btnSubmitOrder');b.disabled=true;b.textContent='Checkout OFF · TEST';b.title='အော်ဒါ၊ ငွေလွှဲခြင်းမရှိပါ';for(const e of document.querySelectorAll('#checkoutStepIndicator .tlm-step'))e.classList.toggle('is-current',Number(e.dataset.step)===0);}
const state=()=>({cart:cart.map(({product,...line})=>line),display:{grandTotal:quote?.total??0},deliveryConfig:policy,deliveryName:carrier?.name,member,couponCode,pointsUsed,gift:null,selectedPayment:payment,taxi:carrier?.id==='yangon_taxi_express'});
async function review(){note('TEST ONLY · Checkout OFF');return false;}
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
const chatAccountLinks=add(chatLogin,'div',undefined,'shop-account-links');if(googleConfig)button(chatAccountLinks,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount('login',true));button(chatAccountLinks,'အကောင့်အသစ်ဖွင့်မည်',()=>openAccount('signup',true));button(chatAccountLinks,'Password မေ့နေပါသလား?',()=>openAccount('reset',true));
const verifyChat=button(chatContent,'Email အတည်ပြုစာ ပို့မည်',async()=>{if(!memberToken)return;verifyChat.disabled=true;try{await firebaseAuth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:memberToken});note('အီးမေးလ် Inbox/Spam တွင် အတည်ပြု Link နှိပ်ပြီး ပြန်ဝင်ပါ။');}catch{note('အတည်ပြုစာ ပို့မရသေးပါ။ ခဏစောင့်ပါ။');}finally{verifyChat.disabled=false;}});verifyChat.hidden=true;chatPreview.after(verifyChat);
chatLogin.hidden=true;
chatSignIn.remove();chatAccountLinks.replaceChildren();button(chatAccountLinks,'Google TEST ဖြင့် ဝင်ပါ',()=>openAccount('login',true));verifyChat.hidden=true;verifyChat.remove();if(attach)attach.remove();
chatInput.readOnly=true;chatInput.maxLength=1000;chatSend.disabled=true;
const chatRefresh=button(chatContent,'TEST Chat ပြန်စစ်မည်',()=>refreshPreviewChat());chatRefresh.hidden=true;
const qaQuestion=add(composer,'select');qaQuestion.className='qa-chat-choice';qaQuestion.setAttribute('aria-label','TEST မေးခွန်း အမျိုးအစား');for(const [k,v] of Object.entries(questions)){const o=add(qaQuestion,'option',v);o.value=k;}qaQuestion.addEventListener('change',()=>{pendingChat=null;refreshPreviewDraft();updatePreviewChatControls();});
let chatSelection=null,chatColor='',chatReady=false,chatEnabled=false,chatReadOnly=true,chatBusy=false,chatEpoch=0,pendingChat=null;
function refreshPreviewDraft(){chatInput.value=chatSelection?previewDraft(chatSelection,qaQuestion.value,chatColor):'TEST ပစ္စည်းတစ်ခု ရွေးပေးပါ။';}
function updatePreviewChatControls(){chatLogin.hidden=previewAuth.signedIn();chatRefresh.hidden=!previewAuth.signedIn();chatRefresh.disabled=chatBusy;chatSend.disabled=!previewAuth.signedIn()||!chatSelection||!chatProducts.has(chatSelection.id)||!chatReady||!chatEnabled||chatReadOnly||chatBusy;chatSend.setAttribute('aria-disabled',String(chatSend.disabled));qaQuestion.disabled=chatBusy||!chatSelection;}
function previewChatMessage(text){chatArea.replaceChildren();add(chatArea,'p',text,'qa-chat-notice');}
async function refreshPreviewChat(){
 if(!previewAuth.signedIn())return;const e=chatEpoch;chatReady=false;updatePreviewChatControls();
 try{const j=await previewAuth.read();if(e!==chatEpoch||!previewAuth.signedIn())return;chatReady=j.ready===true;chatEnabled=j.enabled===true;chatReadOnly=j.readOnly===true;
  previewChatMessage(!chatReady?'TEST Chat စနစ် မပြင်ဆင်ရသေးပါ။':!chatEnabled?'TEST Chat OFF · ဖတ်ရန်သာ':chatReadOnly?'TEST အကောင့် စာပို့ခွင့်မရှိသေးပါ။':'TEST Mock · စာပို့ခြင်း မရှိပါ။');
  for(const m of Array.isArray(j.messages)?j.messages:[]){const row=add(chatArea,'p',undefined,'qa-chat-notice');add(row,'strong',m.sender==='shopper'?'ကိုယ် · TEST':'Owner · TEST');add(row,'div',String(m.text??''));}
 }catch{if(e===chatEpoch){chatReady=false;previewChatMessage('TEST Chat ပြန်စစ်၍မရသေးပါ။');}}finally{if(e===chatEpoch)updatePreviewChatControls();}
}
chatSend.onclick=async()=>{if(chatSend.disabled||chatBusy||!chatProducts.has(chatSelection?.id))return;const e=chatEpoch,productId=chatSelection.id,kind=qaQuestion.value;chatBusy=true;updatePreviewChatControls();
 if(!pendingChat||pendingChat.productId!==productId||pendingChat.kind!==kind)pendingChat={productId,kind,op:'MSG-'+crypto.randomUUID().replaceAll('-','')};
 try{const j=await previewAuth.send(pendingChat);if(e===chatEpoch&&j.sent===true){pendingChat=null;await refreshPreviewChat();}}
 catch{if(e===chatEpoch)note('TEST စာပို့မှု အတည်မပြုရသေးပါ။ တူညီစာကို ပြန်စမ်းနိုင်သည်။');}
 finally{chatBusy=false;updatePreviewChatControls();}
};
const buyerChat={clear:()=>{chatEpoch++;chatReady=false;chatEnabled=false;chatReadOnly=true;pendingChat=null;chatSelection=null;chatInput.value='';chatArea.replaceChildren();updatePreviewChatControls();},open:refreshPreviewChat};
function logoutMember(){if(busy)return;shopCommunity.clear();memberEpoch++;memberToken=null;memberProvider=null;member=null;buyerChat.clear();chatPreview.replaceChildren();chatLogin.hidden=true;verifyChat.hidden=true;chatEmail.value='';chatPass.value='';confirmed=null;cart=[];receipt.clear();clearBenefits();memberPass.value='';memberEmail.value='';renderMember();txt('tlmCartBadge','0');close('cartModal');note(message('ဝယ်သူ အကောင့်ထွက်ပြီးပါပြီ။'));}
async function firebaseAuth(){throw Error('TEST_google_only');}
async function signInBuyer(){return false;}
button(memberActions,test?'Test buyer login':'Member login',async()=>{const pass=memberPass.value;memberPass.value='';await signInBuyer(memberEmail.value,pass);});
async function openShopChat(p=null,color=''){
 chatEpoch++;chatSelection=p;chatColor=color;pendingChat=null;chatReady=false;chatEnabled=false;chatReadOnly=true;qaQuestion.value='availability';chatPreview.replaceChildren();
 if(p){const card=add(chatPreview,'div',undefined,'shop-chat-product');const im=add(card,'img');setStorefrontImage(im,productImage(p.images?.[0]));const info=add(card,'div');add(info,'strong',p.name);add(info,'span','SKU: '+p.sku,'shop-sku');add(info,'b',fmt(p.price));}
 chatLogin.open=!previewAuth.signedIn();refreshPreviewDraft();open('liveChatModal');updatePreviewChatControls();
 if(p&&!chatProducts.has(p.id)){previewChatMessage('ဤနမူနာပစ္စည်းအတွက် Chat draft သာ စစ်နိုင်ပါသည်။ TEST စာပို့ရန် QA-CARE-01၊ QA-CASE-02၊ QA-POUCH-03 ကို ရွေးပါ။');return;}
 if(!p){previewChatMessage('TEST ပစ္စည်းတစ်ခုအတွက် Detail → Chat ကို ရွေးပါ။');return;}
 if(previewAuth.signedIn())await refreshPreviewChat();else previewChatMessage('ဤ TEST တွင် အကောင့်အစစ်ဝင်ခြင်းနှင့် စာပို့ခြင်း ပိတ်ထားပါသည်။');
}
// The public account dialog is shown instead of the higher-z-index old chat.
// Returning to the same chat preserves the existing product card and draft.
async function resumeBuyerChat(){open('liveChatModal');refreshPreviewDraft();updatePreviewChatControls();if(chatSelection&&chatProducts.has(chatSelection.id))await refreshPreviewChat();}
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
const shopCommunity={clear:()=>{}};
function openCommunity(){const root=auxOpen('Group Chat · TEST OFF');add(root,'p','ဤ Preview တွင် Group Chat အစစ် မချိတ်ပါ။ စာပို့ခြင်း မရှိပါ။');}
function openWheel(){const r=auxOpen('Lucky Wheel · OFF · TEST');add(r,'p','ယခု ပိတ်ထားပါသည်။ အမှန်တကယ် ဆု၊ Coupon၊ Wallet၊ ငွေသား သို့မဟုတ် ကံစမ်းခွင့် မရှိပါ။');const art=add(r,'div',undefined,'qa-wheel-preview');art.setAttribute('aria-hidden','true');add(art,'span','TEST ONLY · OFF');add(r,'p','TEST နမူနာ စည်းမျဉ်း: ဆုမရ 40% · 500 Ks 30% · 1,000 Ks 20% · Deli 1,500 Ks အထိ 10%။ ငွေတန်ဖိုး အမှန်မရှိပါ။');const b=button(r,'Lucky Wheel OFF',()=>{});b.disabled=true;}
function auxOpen(title){shopCommunity.clear();auxReturnToChat=false;closeDrawer();auxTitle.textContent=title;auxBody.replaceChildren();open('shopAuxModal');return auxBody;}
function closeAccountView(resume=true){shopCommunity.clear();const restore=auxReturnToChat&&resume;auxReturnToChat=false;close('shopAuxModal');if(restore)open('liveChatModal');}
let googleReady=null,mockResult='blocked',failPrep=false;
async function prepareGoogleBuyer(){if(failPrep){failPrep=false;googleReady=null;throw Error('TEST_prepare_failure');}googleReady={testOnly:true};return googleReady;}
async function signInGoogleBuyer(active){if(!active()||!googleReady)return {ok:false,reason:'unavailable'};if(mockResult==='success'){previewAuth.mockSignIn();return {ok:true};}return {ok:false,reason:mockResult};}
function openAccount(mode='login',fromChat=false){const root=auxOpen('ဝယ်သူအကောင့် · TEST ONLY');if(fromChat){auxReturnToChat=true;close('liveChatModal');}add(root,'p','Google အကောင့်အစစ် မဝင်ပါနှင့်။ အောက်တွင် နမူနာ အဖြေများစမ်းသပ်နိုင်ပါသည်။');add(root,'p','Customer / VIP / Wallet / Order နှင့် အစစ်ချိတ်ဆက်ခြင်း မရှိပါ။');
 if(previewAuth.signedIn()){add(root,'p','TEST နမူနာ အကောင့်ဝင်ပြီးပါပြီ။ အကောင့်အစစ် မဝင်ထားပါ။','shop-account-feedback');button(root,'TEST နမူနာ အကောင့်ထွက်မည်',()=>{previewAuth.logout();buyerChat.clear();openAccount();});return;}
 const pass=null,confirmation=null;
 const scenarioLabel=add(root,'label','TEST Google နမူနာအဖြေ');const scenario=add(scenarioLabel,'select');scenario.setAttribute('aria-label','TEST Google outcome');for(const [value,label] of [['blocked','Popup blocked · TEST'],['cancelled','Cancelled · TEST'],['existing','Existing account · TEST'],['configuration','Configuration unavailable · TEST'],['unconfirmed','Identity unconfirmed · TEST'],['success','Simulated success · TEST'],['prepare-retry','SDK retry · TEST']]){const o=add(scenario,'option',label);o.value=value;}scenario.value=mockResult;scenario.onchange=()=>{mockResult=scenario.value;if(mockResult==='prepare-retry'){googleReady=null;failPrep=true;mockResult='blocked';const b=by('shopGoogleLoginButton');if(b)b.textContent='Google Login ပြန်ပြင်ဆင်မည်';}};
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
 button(root,'အကောင့်မဖွင့်ဘဲ ဆက်ကြည့်မည်',()=>closeAccountView());}

button(memberActions,'အကောင့်အသစ်ဖွင့်မည်',()=>openAccount('signup'));button(memberActions,'Password မေ့နေပါသလား?',()=>openAccount('reset'));if(googleConfig)button(memberActions,'Google ဖြင့် ဆက်လုပ်မည်',()=>openAccount());
const claim=Array.from(memberPanel.querySelectorAll('button')).find(x=>x.textContent.trim()==='ချိတ်ဆက်မည်');
if(claim){claim.disabled=false;claim.removeAttribute('aria-disabled');claim.onclick=async()=>{if(busy||!memberToken||memberProvider==='google.com')return;const code=by('tlmMemberCodeInput').value.trim();if(!/^[a-f0-9]{64}$/.test(code)){memberStatus('တစ်ကြိမ်သုံး အတည်ပြုကုဒ်ထည့်ပါ။');return;}busy=true;try{await send('member',{type:'claim',code});await loadMember();}catch{memberStatus('ကုဒ် အတည်မပြုရသေးပါ။');}finally{busy=false;}};}
by('chkUseMemberWallet').onchange=()=>{if(!member)by('chkUseMemberWallet').checked=false;invalid();};
by('chkUsePoints').onchange=()=>{pointsUsed=member&&by('chkUsePoints').checked?(test?Math.min(member.points,5):member.points):0;invalid();};
const applyCoupon=by('tlmCouponRow').querySelector('button');applyCoupon.disabled=false;applyCoupon.removeAttribute('aria-disabled');applyCoupon.onclick=()=>{if(!member)return;couponCode=by('couponCodeInput').value.trim().toUpperCase()||null;invalid();txt('couponNotice','Checkout တွင် ဆာဗာမှ အတည်ပြုမည်။');};
window.addEventListener('pagehide',()=>{previewAuth.logout();shopCommunity.clear();memberEpoch++;memberToken=null;memberProvider=null;member=null;receipt.clear();if(by('tlmCheckoutWalletRow')){clearBenefits();renderMember();}});
renderMember();
function choosePay(){return false;}
const catalog=installStorefrontCatalog({target:window,doc:document,transport:previewFetch,onAdd:addLine,onProduct:details,onPolicy:(p,browsing)=>{policy=browsing?null:p;stockInput.disabled=browsing;stockLabel.title=browsing?'Stock စာရင်းစစ်ဆဲ':'';if(browsing){note('ပစ္စည်းများ ကြည့်ရှုနိုင်ပါသည်။ Stock စာရင်း အတည်ပြုပြီးမှ အော်ဒါလက်ခံပါမည်။');}else{renderBanners(p.banners);renderArticles(p.articles);renderDelivery();renderPaymentPolicy();}const cats=by('categoryContainer');cats.replaceChildren();for(const name of ['All',...new Set(p.categories??[])]){const b=button(cats,name==='All'?tr('အားလုံး','All'):name,()=>{for(const n of cats.children)n.setAttribute('aria-pressed',String(n===b));catalog.setCategory(name);});b.setAttribute('aria-pressed',String(name==='All'));}if(cartModal.classList.contains('active'))by('btnSubmitOrder').disabled=true;},onNotice:note});
function togglePrivacy(){const enabled=document.body.classList.toggle('tlm-privacy-blur');try{previewStorage.setItem('tlm-privacy-mode',enabled?'1':'0');}catch{}if(enabled)stopDetailMedia();for(const b of [by('tlmBtnPrivacy'),by('shopMenuPrivacy')])if(b){b.setAttribute('aria-pressed',String(enabled));if(b.id==='shopMenuPrivacy')b.textContent=enabled?tr('👁 Privacy Blur · ဖွင့်ထားသည်','👁 Privacy Blur · On'):tr('👁 Privacy Blur · ပိတ်ထားသည်','👁 Privacy Blur · Off');}}
function openFavorites(){const root=auxOpen('သိမ်းထားသော ပစ္စည်းများ');add(root,'p','ယခုစာမျက်နှာသုံးနေစဉ်သာ သိမ်းထားပါသည်။ ကိုယ်ရေးလုံခြုံမှုအတွက် စက်တွင် အမြဲတမ်း မသိမ်းပါ။');const list=catalog.snapshot().products.filter(p=>favorites.has(p.id));if(!list.length)add(root,'p','သိမ်းထားသော ပစ္စည်း မရှိသေးပါ။');for(const p of list){const row=add(root,'div',undefined,'shop-favorite-row');const im=add(row,'img');setStorefrontImage(im,productImage(p.images?.[0]));const b=button(row,p.name+' · '+fmt(p.price),()=>{close('shopAuxModal');details(p);});b.className='shop-favorite-name';button(row,'ဖယ်မည်',()=>{favorites.delete(p.id);openFavorites();});}}
async function openDeliveryInfo(){const root=auxOpen('Deli နှင့် ဂိတ်ခွဲများ');const noticeBox=add(root,'p','ပို့ဆောင်ရေးစာရင်း ဖွင့်နေပါသည်။');noticeBox.setAttribute('role','status');try{const data=await send('delivery-info',{});if(!Array.isArray(data.companies)||!Array.isArray(data.stations))throw Error('delivery_unconfirmed');if(!aux.classList.contains('active')||!root.contains(noticeBox))return;mountDeliveryDirectory(root,data,{add,fmt});noticeBox.remove();}catch{if(root.contains(noticeBox)){noticeBox.textContent='ပို့ဆောင်ရေးစာရင်း အတည်မပြုနိုင်သေးပါ။';button(root,'ပြန်စမ်းမည်',openDeliveryInfo);}}}
function openTrack(){const root=auxOpen('ကိုယ်ပိုင်အော်ဒါ စစ်ရန် · TEST');add(root,'p','TEST Preview တွင် အော်ဒါအစစ် သို့မဟုတ် Customer Data မဖတ်ပါ။ Checkout OFF ဖြစ်သည်။');}
function setupMenu(){const drawer=by('tlmMenuDrawer'),head=drawer.querySelector('.tlm-drawer-head');drawer.replaceChildren(head);drawer.inert=true;drawer.setAttribute('aria-hidden','true');drawer.setAttribute('aria-modal','true');for(const b of document.querySelectorAll('[data-tlm-action="menu"]')){b.setAttribute('aria-controls','tlmMenuDrawer');b.setAttribute('aria-expanded','false');}head.querySelector('button').setAttribute('aria-label','Close Menu');
 const group=label=>{const g=add(drawer,'section',undefined,'tlm-drawer-group');const h=add(g,'div',label,'tlm-drawer-group-label');h.dataset.mmLabel=label;return g;};
 const item=(g,label,fn,id)=>{const b=button(g,label,()=>{closeDrawer();fn();});b.className='tlm-drawer-item';if(id)b.id=id;return b;};
 const account=group('ဝယ်သူအကောင့်');item(account,'👤 အကောင့်ဝင်ရန် / အသစ်ဖွင့်ရန်',()=>openAccount(),'shopMenuAccount');
 const news=group('သတင်းနှင့် ဗဟုသုတ');item(news,'📰 ဆောင်းပါးများ ဖတ်ရှုမည်',openArticles,'shopMenuArticles');
 const help=group('ဆက်သွယ်ရန်နှင့် အကူအညီ');item(help,'💬 Admin Chat',()=>openShopChat(), 'shopMenuChat');item(help,'👥 Group Chat · TEST',openCommunity,'shopMenuGroup');item(help,'🚚 Deli & ဂိတ်ခွဲများ',openDeliveryInfo,'shopMenuDeli');
 item(help,'🔒 ကိုယ်ရေးလုံခြုံမှု အချက်အလက်',()=>{const r=auxOpen('ကိုယ်ရေးလုံခြုံမှု');add(r,'p','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ အော်ဒါနှင့် Chat ကို သက်ဆိုင်ရာ ဝယ်သူအကောင့်ဖြင့်သာ ကြည့်နိုင်ပါသည်။ Member ချိတ်ဆက်ရန် ဆိုင်မှ အတည်ပြုကုဒ် လိုပါသည်။');add(r,'p','Privacy Blur ဖွင့်လျှင် မျက်နှာပြင်ရှိ ပစ္စည်းပုံ၊ အမည်၊ အမျိုးအစားများ ဝါးမည်။ အခြားသူကို မမြင်စေလိုပါက Screen/Browser ကိုပါ လော့ခ်ချပါ။');button(r,'Privacy Blur ပြောင်းမည်',()=>{togglePrivacy();close('shopAuxModal');});},'shopMenuPrivacyInfo');
 const contact=item(help,'📞 Contact · TEST OFF',()=>{},'shopMenuPhone');contact.disabled=true;
 const shopping=group('ဈေးဝယ်နှင့် လုပ်ဆောင်ချက်များ');item(shopping,'📦 ကိုယ်ပိုင်အော်ဒါ စစ်ရန်',openTrack,'shopMenuTrack');item(shopping,'♡ သိမ်းထားသော ပစ္စည်းများ',openFavorites,'shopMenuFavorites');item(shopping,'◉ Lucky Wheel · OFF',openWheel,'shopMenuWheel');item(shopping,'💵 COD ရနိုင်သော ပစ္စည်းများ',()=>{catalog.resetAll();codInput.checked=true;codInput.dispatchEvent(new Event('change'));filterPanel.hidden=false;filterButton.setAttribute('aria-expanded','true');toolbar.scrollIntoView({block:'start'});},'shopMenuCod');
 item(help,'❔ မေးလေ့ရှိသော မေးခွန်းများ',()=>{const r=auxOpen('အကူအညီနှင့် FAQ');for(const [q,a] of [['အကောင့် မဖြစ်မနေဖွင့်ရမလား?','ပစ္စည်းကြည့်ရန် အကောင့်မလိုပါ။ Private Chat အတွက် အကောင့်ဝင်ပြီး Email အတည်ပြုရန်လိုပါသည်။'],['ပို့ဆောင်ခ ဘယ်လိုစစ်ရမလဲ?','Deli နှင့် ဂိတ်ခွဲများတွင် မြို့နယ်နှင့် ပို့ဆောင်ခ စစ်နိုင်ပါသည်။ COD သည် ပစ္စည်းနှင့် မြို့နယ်ပေါ် မူတည်ပါသည်။'],['ကိုယ်ပိုင်အော်ဒါ ဘယ်လိုစစ်ရမလဲ?','အော်ဒါတင်ခဲ့သည့် အကောင့် သို့မဟုတ် Guest စက်မှ Order ID ကို အသုံးပြုပါ။'],['Privacy Blur က ဘာလုပ်ပေးသလဲ?','ပစ္စည်းပုံ၊ အမည်၊ SKU နှင့် Category ကို ဝါးပေးသည်။ စက်၏ လုံခြုံရေးကို အစားမထိုးနိုင်ပါ။']]){const d=add(r,'details',undefined,'shop-faq');add(d,'summary',q);add(d,'p',a);}},'shopMenuHelp');
 const settings=group('ဆက်တင်များ');item(settings,'👁 Privacy Blur · ပိတ်ထားသည်',togglePrivacy,'shopMenuPrivacy').setAttribute('aria-pressed','false');by('tlmBtnPrivacy').setAttribute('aria-pressed','false');
 const sound=item(settings,'',()=>setVideoMuted(!shopVideoMuted),'shopMenuSound');
 sound.title='Product video playback only; external videos require sound to be enabled.';
 const lang=item(settings,'',()=>{shopLocale=shopLocale==='en'?'my':'en';try{previewStorage.setItem('tlm-shop-locale',shopLocale);}catch{}refreshShopLocale();},'shopMenuLanguage');
 lang.setAttribute('aria-label','Menu and catalog language (မြန်မာ / English)');
 const scope=add(settings,'p','','shop-locale-scope');scope.id='shopMenuLocaleScope';

 try{if(previewStorage.getItem('tlm-privacy-mode')==='1'&&!document.body.classList.contains('tlm-privacy-blur'))togglePrivacy();}catch{}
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
 const all=by('categoryContainer').firstElementChild;if(all)all.textContent=tr('အားလုံး','All');
 refreshVideoSoundLabel();catalog.setLanguage(shopLocale);
}
setupMenu();refreshShopLocale();
const bridge={submit:async()=>{note('TEST ONLY · Checkout OFF');return {ok:false};}};window.submitOrder=bridge.submit;async function submit(){note('TEST ONLY · Checkout OFF');}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tlm-action]');if(!el)return;e.preventDefault();const a=el.dataset.tlmAction;
 if(a==='private-chat'){closeDrawer();await openShopChat();}else if(a==='cart')showCart();else if(a==='submit')await submit();else if(a==='step-back')renderStep(step===2?1:0);else if(a.startsWith('payment:')){if(choosePay(a.split(':')[1]))try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}}else if(a.startsWith('close:'))close(a.slice(6));else if(a==='receipt-close')by('tlmReceiptModal').classList.remove('open');else if(a==='voucher')await window.tlmSaveReceiptNow();else if(a==='copy')await window.tlmCopyOrderId();else if(a==='search'||a==='close-search'){if(a==='search'){toolbar.scrollIntoView({block:'nearest'});by('tlmOverlaySearchInput').focus();}else by('tlmOverlaySearchInput').blur();}else if(a==='menu'||a==='close-menu')setDrawer(a==='menu',el);else if(a==='privacy')togglePrivacy();else if(a==='home')window.scrollTo({top:0,behavior:'smooth'});
});
by('originalNextOrder').onclick=async()=>{const next=by('originalNextOrder');if(!confirmed||next.disabled||busy)return;next.disabled=true;busy=true;try{
 await client.nextOrder(confirmed);
 confirmed=null;cart=[];invalid();txt('tlmCartBadge','0');by('tlmReceiptModal').classList.remove('open');note(message('အော်ဒါအသစ် ရွေးနိုင်ပါပြီ။'));
 if(memberToken)try{await loadMember();}catch{member=null;clearBenefits();renderMember();memberStatus('ဝယ်သူအကောင့် ပြန်စစ်ရန်လိုပါသည်။');}
 }catch{note('အရင်အော်ဒါ အတည်ပြုမှတ်တမ်း မရှင်းရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{next.disabled=false;busy=false;}};

for(const id of ['custName','custPhone','custAddress','custSpecialNote','checkoutBusGateSelect','customGateNoteInput'])by(id)?.addEventListener('input',invalid);
choosePay('cod');renderStep(0);memberLogin.hidden=true;memberToggle.disabled=true;for(const id of ['custName','custPhone','custAddress','custSpecialNote','slipFileInput','slipTrxIdInput']){const el=by(id);if(el){el.value='';el.disabled=true;}}
const priceBar=by('priceFilterBar');if(priceBar)filterPanel.insertBefore(priceBar,filterReset);
const loaded=await catalog.load();
if(!loaded){try{const r=await send('news',{});renderBanners(r.news?.banners);renderArticles(r.news?.articles);}catch{renderBanners(null);renderArticles([]);}}
try{const r=await client.recover();if(r?.ok){confirmed=r.orderId;await receipt.show(confirmed);note(message('အော်ဒါဟောင်း ပြန်တွေ့ပါပြီ။'));}}catch{note('အရင်အော်ဒါ ပြန်စစ်ပါ။');}
