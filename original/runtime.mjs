import {profile} from './profile.mjs';
import {installPrivateChatUi} from '../client/existing-chat-ui.mjs';
import {installStorefrontCatalog} from '../client/existing-storefront-ui.mjs';
import {createCheckoutClient} from '../client/checkout-client.mjs';
import {installCheckoutButton,captureCheckout} from '../client/existing-checkout-ui.mjs';
import {installReceiptUi} from '../client/existing-receipt-ui.mjs';
// Original storefront guest entrypoint, synthetic QA contact and policy only.
// All cashier/client mutations use the exact new checkout journal, not old JS.
const test=profile.rehearsal;const message=s=>test?'TEST '+s:s;
// Production owner UI is only initialized on the dedicated admin entry.
if(test||(['/admin/','/admin/index.html'].includes(location.pathname)&&document.getElementById('qa-original-marker')))await import('./admin-runtime.mjs');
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
const searchWrap=by('tlmOverlaySearchInput').parentElement;toolbar.append(searchWrap);by('tlmOverlaySearchInput').placeholder='ပစ္စည်းအမည်၊ SKU ရှာရန်…';by('tlmOverlaySearchInput').setAttribute('aria-label','ပစ္စည်းအမည် သို့မဟုတ် SKU ရှာရန်');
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

const client=createCheckoutClient({getIdToken:async()=>memberToken}),receipt=installReceiptUi({target:window,doc:document,client,onNotice:note});
const send=async(path,body)=>{const t=memberToken;const r=await fetch('/api/business/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(t&&path!=='guest'?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});const j=await r.json();if(t!==memberToken||!r.ok||!j.ok)throw Error(j.code||'unconfirmed');return j;};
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
 const drawerArticle=by('tlmMenuDrawer')?.querySelector('.tlm-drawer-group button');if(drawerArticle){drawerArticle.disabled=!publicArticles.length;drawerArticle.setAttribute('aria-disabled',String(!publicArticles.length));drawerArticle.onclick=()=>{for(const id of ['tlmDrawerBackdrop','tlmMenuDrawer'])by(id)?.classList.remove('open');openArticles();};}
 const search=by('tlmSearchArticlesBtn');if(search){search.disabled=false;search.removeAttribute('aria-disabled');search.onclick=()=>{for(const id of ['tlmSearchOverlay','tlmSearchBackdrop'])by(id)?.classList.remove('open');openArticles();};}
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
const title=add(detailInfo,'h2','');title.id='detailTitle';const priceRow=add(detailInfo,'div',undefined,'shop-detail-price-row'),price=add(priceRow,'strong','');price.id='detailPrice';
const options=add(detailInfo,'section',undefined,'shop-detail-box');add(options,'h3','အရောင်ရွေးချယ်ပါ');const colorRoot=add(options,'div',undefined,'shop-detail-colors');colorRoot.id='detailColorContainer';
const qtyRoot=add(options,'div',undefined,'shop-detail-qty');qtyRoot.id='tlmDetailQty';
const privacy=add(detailInfo,'div','🔒 ၁၀၀% လျှို့ဝှက် ထုပ်ပိုးပို့ဆောင်မှု','shop-detail-trust');
const desc=add(detailInfo,'details',undefined,'shop-detail-box');desc.open=true;add(desc,'summary','ပစ္စည်းအကြောင်း');const descr=add(desc,'p','');descr.id='detailDescription';const specs=add(desc,'div',undefined,'shop-detail-specs');
const linked=add(detailInfo,'div',undefined,'shop-detail-links');linked.id='detailLinkedArticles';const related=add(detailInfo,'section',undefined,'shop-detail-box shop-related');
const detailFoot=add(detailContent,'div',undefined,'shop-detail-foot'),footPrice=add(detailFoot,'strong',''),chatBtn=button(detailFoot,'💬 Chat မေးမည်',()=>{});chatBtn.id='detailChatBtn';const buy=button(detailFoot,'🛒 ခြင်းထဲထည့်မည်',()=>{});buy.id='detailAddToCartBtn';buy.className='btn-gold';
let detailProduct=null;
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
 title.textContent=p.name;sku.textContent='SKU: '+(p.sku||'—');sku.tabIndex=0;sku.title='SKU ကူးရန်';sku.setAttribute('role','button');const copy=()=>{if(p.sku)navigator.clipboard?.writeText(p.sku).then(()=>note('SKU ကူးပြီးပါပြီ')).catch(()=>note(p.sku));};sku.onclick=copy;sku.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();copy();}};
 price.textContent=fmt(p.price);stock.textContent=policy?p.stock?'● လက်ကျန်ရှိ':'● ကုန်ပြီ':'● Stock စာရင်းစစ်ဆဲ';stock.classList.toggle('empty',!!policy&&!p.stock);for(const e of priceRow.querySelectorAll('del,span'))e.remove();
 if(Number.isSafeInteger(p.originalPrice)&&p.originalPrice>p.price){add(priceRow,'del',fmt(p.originalPrice));add(priceRow,'span',fmt(p.originalPrice-p.price)+' သက်သာ','shop-detail-save');}
 descr.textContent=p.description||'';specs.replaceChildren();for(const [k,l] of [['length','အရှည်'],['width','အကျယ်'],['girth','လုံးပတ်'],['weight','အလေးချိန်']]){const v=p.specs?.[k];if(typeof v==='string'&&v.trim()&&v!=='-'){const row=add(specs,'div');add(row,'span',l);add(row,'strong',v);}}
 related.replaceChildren();const matches=catalog.snapshot().products.filter(x=>x.id!==p.id&&p.category&&(x.category===p.category||x.categories?.includes(p.category))).slice(0,4);related.hidden=!matches.length;if(matches.length){add(related,'h3','ဆက်စပ်ပစ္စည်းများ');const row=add(related,'div',undefined,'shop-related-row');for(const x of matches){const b=button(row,'',()=>details(x));const im=add(b,'img');im.src=productImage(x.images?.[0]);im.alt='';im.referrerPolicy='no-referrer';add(b,'span',x.name);add(b,'strong',fmt(x.price));}}
 if(p.category){const row=add(specs,'div');add(row,'span','အမျိုးအစား');add(row,'strong',p.category);}desc.hidden=!descr.textContent&&!specs.children.length;
 const images=p.images?.length?p.images:['/original/logo.webp'],videos=(Array.isArray(p.videos)?p.videos:[]).map(publicVideo).filter(Boolean),items=[...images.map(src=>({src})),...videos.map(video=>({video}))];
 function selectMedia(i){stopDetailMedia();media.replaceChildren();media.classList.remove('shop-video-portrait','shop-video-active','shop-detail-zoom');const item=items[i];for(const [j,e] of [...thumbs.children].entries())e.setAttribute('aria-pressed',String(i===j));
 const im=add(media,'img');im.src=productImage(item.src??images[0]);im.alt=p.name;im.referrerPolicy='no-referrer';
 if(item.video){const player=mediaPlayer(item.video);const play=button(media,'▶ Video ကြည့်မည်',()=>{if(!player.embed&&!player.direct){const link=add(media,'a','Video Link ဖွင့်မည်','shop-video-link');link.href=item.video.href;link.target='_blank';link.rel='noopener noreferrer';play.remove();return;}media.replaceChildren();media.classList.add('shop-video-active');if(p.videoOrientation==='9:16')media.classList.add('shop-video-portrait');
 if(player.embed){const f=add(media,'iframe');f.src=player.embed;f.title='Product video';f.allowFullscreen=true;f.referrerPolicy='no-referrer';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');f.setAttribute('allow','fullscreen; encrypted-media');}
 else{const v=add(media,'video');v.src=player.direct;v.controls=true;v.preload='none';v.playsInline=true;v.referrerPolicy='no-referrer';}
 const fallback=add(media,'a','Video Link ဖွင့်မည်','shop-video-link');fallback.href=item.video.href;fallback.target='_blank';fallback.rel='noopener noreferrer';});play.className='shop-video-play';}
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
const memberPanel=by('tlmCheckoutMemberPanel'),memberLogin=add(memberPanel,'div',undefined,'shop-member-form');memberPanel.style.display='block';
by('checkoutFormSection').before(memberPanel);
const memberToggle=button(memberPanel,'Member အကောင့် / Invite Code',()=>{memberExpanded=!memberExpanded;syncMemberPanel();});
memberToggle.className='shop-member-toggle';memberPanel.prepend(memberToggle);
let memberExpanded=test;
const memberHeading=memberPanel.querySelector('div'),memberCodeRow=by('tlmMemberCodeInput').parentElement;
memberHeading.hidden=true;
const memberActions=add(memberLogin,'div',undefined,'shop-member-actions');
function syncMemberPanel(){memberToggle.hidden=!!memberToken;memberToggle.setAttribute('aria-expanded',String(memberExpanded||!!memberToken));memberLogin.hidden=!(memberExpanded||memberToken);memberCodeRow.hidden=!memberToken&&!test;memberLogin.querySelectorAll('input').forEach(x=>x.hidden=!!memberToken);const [login,logout,clear]=memberActions.children;if(login)login.hidden=!!memberToken;if(logout)logout.hidden=!memberToken;if(clear)clear.hidden=!!memberToken;}
const memberEmail=add(memberLogin,'input');memberEmail.type='email';memberEmail.setAttribute('aria-label',test?'Test buyer email':'Member email');memberEmail.placeholder=test?'Test buyer email':'Member email';
const memberPass=add(memberLogin,'input');memberPass.type='password';memberPass.setAttribute('aria-label',test?'Test buyer password':'Member password');memberPass.placeholder=test?'Test buyer password':'Member password';
memberEmail.autocomplete='off';memberPass.autocomplete='off';
memberLogin.insertBefore(memberEmail,memberActions);memberLogin.insertBefore(memberPass,memberActions);
const memberStatus=s=>txt('tlmCheckoutMemberStatus',s);
function renderMember(){by('tlmCheckoutWalletRow').style.display=member?'block':'none';by('custPointsBox').style.display=member?'block':'none';by('tlmCouponRow').style.display=member?'flex':'none';by('tlmMemberCodeInput').value='';txt('tlmAvailWalletText',member?.walletCredit??0);txt('availPointsCount',member?.points??0);txt('pointsDiscountLabel','Point လျှော့ငွေကို ဆာဗာမှ အတည်ပြုမည်။');memberStatus(member?member.name+' · '+member.code:memberToken?'အတည်ပြုကုဒ် ထည့်ပါ။':message('Member ရှိပါက အကောင့်ဝင်နိုင်ပါသည်။'));syncMemberPanel();}
function clearBenefits(){by('chkUseMemberWallet').checked=false;by('chkUsePoints').checked=false;by('couponCodeInput').value='';pointsUsed=0;couponCode=null;txt('couponNotice','');invalid();}
async function loadMember(){const r=await send('member',{type:'self'});member=r.member;clearBenefits();renderMember();return r;}
const chatModal=by('liveChatModal'),chatContent=chatModal.querySelector('.modal-content'),oldChatInput=by('liveChatUserInput'),chatInput=document.createElement('textarea');chatInput.id=oldChatInput.id;chatInput.placeholder=oldChatInput.placeholder;chatInput.rows=5;chatInput.maxLength=2000;chatInput.setAttribute('aria-label','Chat message');oldChatInput.replaceWith(chatInput);
const chatPreview=by('chatProductInquiryPreview'),chatArea=by('liveChatMessagesArea'),chatSend=by('btnSendChatMsg');chatSend.textContent='Send ပို့မည်';chatSend.setAttribute('aria-label','Send chat');chatArea.replaceChildren();txt('liveChatHeaderTitle','သီးသန့် Chat မေးမြန်းရန်');const chatSub=by('liveChatHeaderTitle').nextElementSibling;if(chatSub)chatSub.textContent='Private product inquiry';
const chatLogin=add(chatContent,'details',undefined,'shop-chat-login');chatPreview.after(chatLogin);add(chatLogin,'summary','စာပို့ရန် ဝယ်သူအကောင့်ဝင်ပါ');add(chatLogin,'p','မပို့မီ စာပြင်နိုင်ပါသည်။');
const composer=chatInput.parentElement;composer.classList.add('shop-chat-compose');const controls=add(composer,'div',undefined,'shop-chat-controls');const attach=composer.querySelector('label');if(attach){attach.insertBefore(document.createTextNode('＋'),attach.firstChild);controls.append(attach);}controls.append(chatSend);
const oldHeaderAction=chatContent.querySelector('button[title="စကားဝိုင်းအသစ် စတင်မည်"]');if(oldHeaderAction)oldHeaderAction.hidden=true;
const chatEmail=add(chatLogin,'input');chatEmail.type='email';chatEmail.placeholder='Member email';chatEmail.autocomplete='off';chatEmail.setAttribute('aria-label','Chat member email');
const chatPass=add(chatLogin,'input');chatPass.type='password';chatPass.placeholder='Password';chatPass.autocomplete='off';chatPass.setAttribute('aria-label','Chat member password');
const chatLoginBtn=button(chatLogin,'အကောင့်ဝင်မည်',async()=>{const draft=chatInput.value,pass=chatPass.value;chatPass.value='';if(await signInBuyer(chatEmail.value,pass)){chatLogin.hidden=true;if(chatRefresh)chatRefresh.hidden=false;chatInput.readOnly=true;try{await buyerChat.open();chatInput.value=draft;chatInput.focus();}finally{chatInput.readOnly=false;}}else if(!memberToken)note('အကောင့် အတည်မပြုရသေးပါ။');});
chatLogin.hidden=true;
const buyerChat=installPrivateChatUi({target:window,doc:document,role:'shopper',getIdToken:async()=>memberToken,storage:localStorage,locks:navigator.locks,onNotice:note});const chatRefresh=[...chatContent.children].find(e=>e.tagName==='BUTTON'&&e.textContent==='Chat ပြန်စစ်မည်');if(chatRefresh){chatRefresh.classList.add('shop-chat-refresh');chatPreview.before(chatRefresh);chatRefresh.hidden=true;const refresh=chatRefresh.onclick;chatRefresh.onclick=async()=>{const draft=chatInput.value;await refresh();chatInput.value=draft;};}
function logoutMember(){if(busy)return;memberEpoch++;memberToken=null;member=null;buyerChat.clear();chatPreview.replaceChildren();chatLogin.hidden=true;chatEmail.value='';chatPass.value='';confirmed=null;cart=[];receipt.clear();clearBenefits();memberPass.value='';memberEmail.value='';renderMember();txt('tlmCartBadge','0');close('cartModal');note(message('ဝယ်သူ အကောင့်ထွက်ပြီးပါပြီ။'));}
async function signInBuyer(email,pass){if(busy||memberToken)return !!memberToken;busy=true;const seq=++memberEpoch;try{if(test&&email!==profile.buyerEmail)throw Error('test_buyer_only');const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(profile.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pass,returnSecureToken:true})});const j=await r.json();if(seq!==memberEpoch||!r.ok||(test&&j.localId!==profile.buyerUid)||!j.idToken)throw Error('identity_unconfirmed');memberToken=j.idToken;await loadMember();const recovered=await client.recover();if(recovered?.ok){confirmed=recovered.orderId;close('cartModal');close('liveChatModal');await receipt.show(confirmed);return false;}return true;}catch{memberToken=null;member=null;receipt.clear();clearBenefits();renderMember();memberStatus(message('အကောင့် အတည်မပြုရသေးပါ။'));return false;}finally{busy=false;}}
button(memberActions,test?'Test buyer login':'Member login',async()=>{const pass=memberPass.value;memberPass.value='';await signInBuyer(memberEmail.value,pass);});
async function openShopChat(p=null,color=''){
 const draft=p?['ပစ္စည်းအမည်: '+p.name,'SKU: '+(p.sku||'—'),'ဈေးနှုန်း: '+fmt(p.price),...(color?['အရောင်: '+color]:[]),'','ဒီပစ္စည်းအကြောင်း မေးချင်ပါတယ်။'].join('\n'):chatInput.value;
 chatPreview.replaceChildren();if(p){const card=add(chatPreview,'div',undefined,'shop-chat-product'),im=add(card,'img');im.src=productImage(p.images?.[0]);im.alt='';im.referrerPolicy='no-referrer';const info=add(card,'div');add(info,'strong',p.name);add(info,'span','SKU: '+(p.sku||'—'),'shop-sku');add(info,'b',fmt(p.price));}
 chatLogin.hidden=!!memberToken;if(chatRefresh)chatRefresh.hidden=!memberToken;chatLogin.open=false;chatSend.disabled=true;chatInput.value=draft;open('liveChatModal');
 if(memberToken){chatInput.readOnly=true;try{await buyerChat.open();chatInput.value=draft;}finally{chatInput.readOnly=false;}}else{chatArea.replaceChildren();add(chatArea,'p','မေးမြန်းလိုသောစာကို အရင်ပြင်ဆင်နိုင်ပါတယ်။ အကောင့်ဝင်ပြီး Send နှိပ်မှသာ ပို့ပါမယ်။');}
}

button(memberActions,test?'Test buyer logout':'Member logout',logoutMember);
button(memberActions,'အကွက်ရှင်းမည်',()=>{memberEmail.value='';memberPass.value='';memberEmail.focus();});
memberPass.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();memberActions.firstElementChild.click();}});
const claim=Array.from(memberPanel.querySelectorAll('button')).find(x=>x.textContent.trim()==='ချိတ်ဆက်မည်');
if(claim){claim.disabled=false;claim.removeAttribute('aria-disabled');claim.onclick=async()=>{if(busy||!memberToken)return;const code=by('tlmMemberCodeInput').value.trim();if(!/^[a-f0-9]{64}$/.test(code)){memberStatus('တစ်ကြိမ်သုံး အတည်ပြုကုဒ်ထည့်ပါ။');return;}busy=true;try{await send('member',{type:'claim',code});await loadMember();}catch{memberStatus('ကုဒ် အတည်မပြုရသေးပါ။');}finally{busy=false;}};}
by('chkUseMemberWallet').onchange=()=>{if(!member)by('chkUseMemberWallet').checked=false;invalid();};
by('chkUsePoints').onchange=()=>{pointsUsed=member&&by('chkUsePoints').checked?(test?Math.min(member.points,5):member.points):0;invalid();};
const applyCoupon=by('tlmCouponRow').querySelector('button');applyCoupon.disabled=false;applyCoupon.removeAttribute('aria-disabled');applyCoupon.onclick=()=>{if(!member)return;couponCode=by('couponCodeInput').value.trim().toUpperCase()||null;invalid();txt('couponNotice','Checkout တွင် ဆာဗာမှ အတည်ပြုမည်။');};
window.addEventListener('pagehide',()=>{memberEpoch++;memberToken=null;member=null;receipt.clear();clearBenefits();renderMember();});
renderMember();
function choosePay(p){if(test&&!['cod','banking'].includes(p)){note('TEST တွင် COD/Banking သာ စမ်းပါ။ ငွေမလွှဲပါနှင့်။');return;}if(!test){if(p==='banking')p='cbpay';if(!paymentAvailable(p)){note('ငွေလွှဲလက်ခံမည့် အကောင့်ကို ဆိုင်ဘက်မှ အတည်ပြုနေပါသည်။ ယခု မလွှဲပါနှင့်။');return false;}if(p==='cod'&&town&&!codAllowed()){note('ဤပို့ဆောင်မှုအတွက် COD မရပါ။');return false;}}if(!test&&payment!==p){by('slipFileInput').value='';by('slipTrxIdInput').value='';}payment=p;invalid();for(const e of document.querySelectorAll('.payment-card'))e.classList.toggle('selected',e.id==='payMethod_'+(isBank(p)?'banking':p));by('slipUploadSection').style.display=p==='cod'?'none':'block';if(p==='cod'){by('slipFileInput').value='';by('slipTrxIdInput').value='';}else if(test)by('slipTrxIdInput').value='QA-PREPAID-20261223';return true;}
const catalog=installStorefrontCatalog({target:window,doc:document,onAdd:addLine,onProduct:details,onPolicy:(p,browsing)=>{policy=browsing?null:p;stockInput.disabled=browsing;stockLabel.title=browsing?'Stock စာရင်းစစ်ဆဲ':'';if(browsing){note('ပစ္စည်းများ ကြည့်ရှုနိုင်ပါသည်။ Stock စာရင်း အတည်ပြုပြီးမှ အော်ဒါလက်ခံပါမည်။');}else{renderBanners(p.banners);renderArticles(p.articles);renderDelivery();renderPaymentPolicy();}const cats=by('categoryContainer');cats.replaceChildren();for(const name of ['All',...new Set(p.categories??[])]){const b=button(cats,name==='All'?'အားလုံး':name,()=>{for(const n of cats.children)n.setAttribute('aria-pressed',String(n===b));catalog.setCategory(name);});b.setAttribute('aria-pressed',String(name==='All'));}if(cartModal.classList.contains('active'))by('btnSubmitOrder').disabled=!cart.length||!policy;},onNotice:note});
const bridge=installCheckoutButton({target:window,doc:document,client,getState:state,onNotice:note,onReceipt:async({orderId})=>{confirmed=orderId;close('cartModal');await receipt.show(orderId);await catalog.load();}});
async function submit(){if(busy||!policy)return;busy=true;try{if(confirmed){await receipt.show(confirmed);return;}if(step===0){if(cart.length)renderStep(1);return;}if(step===1){if(await review())renderStep(2);return;}const old=quote?.total;if(!await review())return;if(old!==quote.total){note('ကျသင့်ငွေ ပြောင်းလဲပါသည်။ ထပ်မံအတည်ပြုပါ။');return;}await bridge.submit();}catch{note('အော်ဒါအတည်ပြုချက် မရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{busy=false;}}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-tlm-action]');if(!el)return;e.preventDefault();const a=el.dataset.tlmAction;
 if(a==='private-chat')await openShopChat();else if(a==='cart')showCart();else if(a==='submit')await submit();else if(a==='step-back')renderStep(step===2?1:0);else if(a.startsWith('payment:')){if(choosePay(a.split(':')[1]))try{await review();}catch{note('ကျသင့်ငွေ အတည်မပြုရသေးပါ။');}}else if(a.startsWith('close:'))close(a.slice(6));else if(a==='receipt-close')by('tlmReceiptModal').classList.remove('open');else if(a==='voucher')await window.tlmSaveReceiptNow();else if(a==='copy')await window.tlmCopyOrderId();else if(a==='search'||a==='close-search'){if(a==='search'){toolbar.scrollIntoView({block:'nearest'});by('tlmOverlaySearchInput').focus();}else by('tlmOverlaySearchInput').blur();}else if(a==='menu'||a==='close-menu')for(const id of ['tlmDrawerBackdrop','tlmMenuDrawer'])by(id).classList.toggle('open',a==='menu');else if(a==='privacy')document.body.classList.toggle('tlm-privacy-blur');else if(a==='home')window.scrollTo({top:0,behavior:'smooth'});else if(a==='exit'){document.body.replaceChildren();location.replace('/');}
});
by('originalNextOrder').onclick=async()=>{const next=by('originalNextOrder');if(!confirmed||next.disabled||busy)return;next.disabled=true;busy=true;try{
 await client.nextOrder(confirmed);
 confirmed=null;cart=[];invalid();txt('tlmCartBadge','0');by('tlmReceiptModal').classList.remove('open');note(message('အော်ဒါအသစ် ရွေးနိုင်ပါပြီ။'));
 if(memberToken)try{await loadMember();}catch{member=null;clearBenefits();renderMember();memberStatus('ဝယ်သူအကောင့် ပြန်စစ်ရန်လိုပါသည်။');}
 }catch{note('အရင်အော်ဒါ အတည်ပြုမှတ်တမ်း မရှင်းရသေးပါ။ ထပ်မတင်ပါနှင့်။');}finally{next.disabled=false;busy=false;}};

for(const id of ['custName','custPhone','custAddress','custSpecialNote','checkoutBusGateSelect','customGateNoteInput'])by(id)?.addEventListener('input',invalid);
choosePay('cod');renderStep(1);
const priceBar=by('priceFilterBar');if(priceBar)filterPanel.insertBefore(priceBar,filterReset);
const loaded=await catalog.load();
if(!loaded){try{const r=await send('news',{});renderBanners(r.news?.banners);renderArticles(r.news?.articles);}catch{renderBanners(null);renderArticles([]);}}
try{const r=await client.recover();if(r?.ok){confirmed=r.orderId;await receipt.show(confirmed);note(message('အော်ဒါဟောင်း ပြန်တွေ့ပါပြီ။'));}}catch{note('အရင်အော်ဒါ ပြန်စစ်ပါ။');}
