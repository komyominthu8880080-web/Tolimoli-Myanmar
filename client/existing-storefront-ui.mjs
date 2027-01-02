import {categoryContains,shareControls,productImage} from './catalog-share.mjs';
// Candidate for the actual productGrid/search/sort and catalog card layout.
// No raw HTML interpolation, legacy product writes, Firebase, or checkout fallback.
// A separate host owns cart state; callback gets only the validated catalog line.
import {cardStockStatus} from './buyer-stock.mjs';
import {codBadge,prepaidOnly} from './buyer-cod-notice.mjs';
const ORIGIN='https://www.tolimolimyanmar.com',idRe=/^[A-Za-z0-9_-]{1,120}$/;
const money=x=>Number.isSafeInteger(x)&&x>=0;
// Static, same-page neutral image; never retry an unavailable external asset.
// Product name remains available in visible text and accessible image metadata.
export const storefrontImagePlaceholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><rect width="320" height="240" fill="#102a53"/><rect x="109" y="79" width="102" height="82" rx="8" fill="none" stroke="#9aaec8" stroke-width="4"/><circle cx="138" cy="105" r="9" fill="#9aaec8"/><path d="M112 151l30-27 20 16 20-25 26 32" fill="none" stroke="#9aaec8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>');
export function setStorefrontImage(img,source,alt='',missingLabel='Photo unavailable'){
 img.alt=alt;img.referrerPolicy='no-referrer';img.draggable=false;
 const missing=()=>{img.dataset.imageMissing='true';img.alt=alt?alt+' · '+missingLabel:'';if(img.getAttribute('src')!==storefrontImagePlaceholder)img.src=storefrontImagePlaceholder;};
 img.addEventListener('error',missing,{once:true});
 if(!source||source===storefrontImagePlaceholder)missing();else img.src=source;
}
export function installStorefrontCatalog({target,doc,transport=fetch,onAdd,onNotice,onPolicy,onProduct}){
 if(target?.location?.origin!==ORIGIN||!doc||typeof onAdd!=='function')return null;
 const by=id=>doc.getElementById(id),grid=by('productGrid'),searchEl=by('tlmOverlaySearchInput')??by('searchInput');if(!grid)return null;
 let rows=[],policy=null,availability='loading',category='All',priceRange='all',generation=0,browseOnly=false,stockOnly=false,codOnly=false,partial=false,initial=true;
 const clearSearch=by('tlmOverlaySearchClear');let lastSearch='',locale='my';const tr=(my,en)=>locale==='en'?en:my;
 function sanitizeSearch(){
  if(!searchEl)return '';
  let v=String(searchEl.value??'');let auto=false;for(const pseudo of [':autofill',':-webkit-autofill'])try{if(searchEl.matches(pseudo))auto=true;}catch{}
  // Search only matches public product name/SKU/category, never identity fields.
  // Never transmit or persist accidental browser-autofilled credentials.
  if(v&&(auto||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()))){searchEl.value='';v='';}
  if(clearSearch){clearSearch.hidden=!v;clearSearch.classList.toggle('visible',!!v);}
  lastSearch=v;return v.trim().toLowerCase();
 }
 function resetSearch(){if(searchEl)searchEl.value='';render();}
 function resetAll(){if(searchEl)searchEl.value='';category='All';priceRange='all';stockOnly=false;codOnly=false;if(stockToggle)stockToggle.checked=false;if(codToggle)codToggle.checked=false;if(minInput)minInput.value='';if(maxInput)maxInput.value='';if(by('sortFilterSelect'))by('sortFilterSelect').value='';for(const el of by('categoryContainer')?.querySelectorAll('button[data-category]')??[])el.setAttribute('aria-pressed',String(el.dataset.category==='All'));by('tlmSelectedCategoryShare')?.replaceChildren();render();}

 const send=async(path,c)=>{const r=await transport('/api/business/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c),credentials:'same-origin',cache:'no-store',redirect:'error'});return r.json();};
 const add=(p,tag,cls,t)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=String(t);p.append(e);return e;};
 const url=x=>{if(typeof x!=='string'||!x.trim())return storefrontImagePlaceholder;try{const u=new URL(x,ORIGIN);if(u.protocol==='https:'&&!u.username&&!u.password&&!/[<>\s"']/u.test(String(x)))return u.href;}catch{}return storefrontImagePlaceholder;};
 const filterBar=by('priceFilterBar')??doc.createElement('div');filterBar.id='priceFilterBar';filterBar.className='price-filter-bar';filterBar.style.cssText='display:none;gap:6px;flex-wrap:wrap;margin:8px';if(!filterBar.parentNode)grid.before(filterBar);
 const count=by('tlmCatalogCount');
 const stockToggle=by('tlmStockOnly'),codToggle=by('tlmCodOnly'),minInput=by('tlmPriceMin'),maxInput=by('tlmPriceMax');
 stockToggle?.addEventListener('change',()=>{stockOnly=stockToggle.checked;render();});
 codToggle?.addEventListener('change',()=>{codOnly=codToggle.checked;render();});
 minInput?.addEventListener('input',render);maxInput?.addEventListener('input',render);
 by('tlmFilterReset')?.addEventListener('click',()=>{priceRange='all';stockOnly=false;codOnly=false;if(stockToggle)stockToggle.checked=false;if(codToggle)codToggle.checked=false;if(minInput)minInput.value='';if(maxInput)maxInput.value='';if(by('sortFilterSelect'))by('sortFilterSelect').value='';render();});
 function renderFilters(){
  filterBar.replaceChildren();const cfg=policy?.priceFilters;if(!cfg?.enabled){filterBar.style.display='none';priceRange='all';return;}
  const choices=[{id:'all',label:'ဈေးအားလုံး'},...(cfg.items??[]),...(cfg.showCod?[{id:'cod_only',label:'COD ရပစ္စည်းများ'}]:[])];
  if(!choices.some(x=>x.id===priceRange))priceRange='all';
  filterBar.style.display='flex';for(const item of choices){const b=add(filterBar,'button','price-chip'+(item.id===priceRange?' active':''),item.label);b.type='button';b.setAttribute('aria-pressed',String(priceRange===item.id));b.onclick=()=>{priceRange=item.id;render();};}
 }
 function render(){
  const search=sanitizeSearch();renderFilters();grid.replaceChildren();if(count)count.textContent='';if(!policy){const card=add(grid,'div','tlm-catalog-state');card.setAttribute('role','status');const loading=availability==='loading',maintenance=availability==='maintenance';add(card,'strong','',loading?tr('ပစ္စည်းစာရင်း ဖွင့်နေပါသည်','Loading products'):maintenance?tr('ဆိုင်ကို ယာယီ ပြင်ဆင်နေပါသည်','Store temporarily under maintenance'):tr('ပစ္စည်းစာရင်း မရသေးပါ','Catalog is unavailable'));add(card,'p','',loading?tr('ခဏစောင့်ပေးပါ။','Please wait.'):maintenance?tr('လက်ကျန်စာရင်း အတည်ပြုပြီးမှ အော်ဒါများ ပြန်လည်လက်ခံပါမည်။','Orders will reopen after the stock count is confirmed.'):tr('အင်တာနက်နှင့် ဆိုင်၏စာရင်းကို ပြန်စစ်နိုင်ပါသည်။','Check your connection and try again.'));if(!loading){const retry=add(card,'button','btn-secondary',tr('ပြန်စစ်မည်','Try again'));retry.type='button';retry.onclick=()=>load();}return;}
  const sort=String(by('sortFilterSelect')?.value??'');
  let list=rows.filter(p=>categoryContains(p,category)&&[p.name,p.name_en,p.sku,p.category,...(p.categories??[])].some(x=>String(x??'').toLowerCase().includes(search)));
  const min=minInput?.value===''||!minInput?null:Number(minInput.value),max=maxInput?.value===''||!maxInput?null:Number(maxInput.value);if(min!==null&&money(min))list=list.filter(p=>p.price>=min);if(max!==null&&money(max))list=list.filter(p=>p.price<=max);
  if(stockOnly&&!browseOnly)list=list.filter(p=>p.stock>0);if(codOnly)list=list.filter(p=>!p.isNonCod);
  if(priceRange==='cod_only')list=list.filter(p=>p.isNonCod!==true);else if(priceRange!=='all'){const range=policy.priceFilters?.items?.find(x=>x.id===priceRange);if(range)list=list.filter(p=>p.price>=range.min&&(range.max===null||p.price<=range.max));}
  list.sort((a,b)=>Number(a.stock===0)-Number(b.stock===0)||(sort==='price_high'?b.price-a.price:sort==='price_low'?a.price-b.price:sort==='stock'?b.stock-a.stock:(a.sortOrder??9999)-(b.sortOrder??9999)||a.price-b.price));
  if(count)count.textContent=partial?tr('ထပ်မံဖွင့်နေပါသည်…','Loading more…'):list.length+tr(' မျိုး',' products');
  if(!list.length){const empty=add(grid,'div','tlm-catalog-state');if(partial){add(empty,'strong','',tr('ပစ္စည်းစာရင်း ဆက်ဖွင့်နေပါသည်','Still loading products'));return;}add(empty,'strong','',tr('ပစ္စည်း မတွေ့ရှိပါ','No products found'));add(empty,'p','',tr('အခြားအမျိုးအစား သို့မဟုတ် ရှာဖွေမှုတစ်ခု စမ်းကြည့်ပါ။','Try another category or search.'));const reset=add(empty,'button','btn-secondary',tr('ပစ္စည်းအားလုံး ပြန်ကြည့်မည်','View all products'));reset.type='button';reset.onclick=resetAll;return;}
  for(const p of list){
   const card=add(grid,'article','product-card'+(p.stock===0?' out-of-stock':'')),wrap=add(card,'div','img-wrap'),im=add(wrap,'img');const displayName=locale==='en'&&typeof p.name_en==='string'&&p.name_en.trim()?p.name_en:p.name;im.loading='lazy';setStorefrontImage(im,url(p.images?.[0]),displayName,tr('ပုံမရနိုင်ပါ','Photo unavailable'));
   if(money(p.originalPrice)&&p.originalPrice>p.price)add(wrap,'span','shop-sale-ribbon','SALE');
   const body=add(card,'div','card-body'),meta=add(body,'div','shop-card-meta');
   add(meta,'span','shop-sku',p.sku||'SKU —');const state=cardStockStatus(p.stock,{locale,browseOnly});const badges=add(meta,'div','shop-card-badges');
   const chip=add(badges,'span','shop-stock '+state.kind,'● '+state.label);chip.title=state.fullLabel;chip.setAttribute('aria-label',state.fullLabel);
   if(prepaidOnly(p)){const pay=add(wrap,'span','shop-card-cod-ribbon',locale==='en'?'COD unavailable':'COD မရပါ');pay.title=codBadge(locale);pay.setAttribute('aria-label',codBadge(locale));}
   const title=add(body,'h3','product-title',displayName);shareControls({doc,target,root:body,kind:'product',key:p.id,title:displayName,image:productImage(p),compact:true,notice:onNotice});title.title=displayName;const payCaption=add(body,'span','shop-card-prepay',prepaidOnly(p)?(locale==='en'?'Prepay only':'ငွေကြိုလွှဲ၍ မှာယူရန်'):'');payCaption.hidden=!prepaidOnly(p);
   const buy=add(body,'div','tlm-card-buy'),amount=add(buy,'div','shop-price');
   add(amount,'div','tlm-price-pill',p.price.toLocaleString('en-US')+' Ks');
   if(money(p.originalPrice)&&p.originalPrice>p.price)add(amount,'del','shop-original-price',p.originalPrice.toLocaleString('en-US')+' Ks');
   const view=add(buy,'button','shop-view',tr('ကြည့်ရန်','View'));view.type='button';view.disabled=partial;view.onclick=e=>{e.stopPropagation();if(!partial)onProduct?.(p);};
   const btn=add(buy,'button','tlm-card-cart','🛒');btn.type='button';btn.disabled=browseOnly||p.stock===0;btn.setAttribute('aria-label',tr('ခြင်းတောင်းထဲထည့်မည်','Add to cart'));btn.onclick=e=>{e.stopPropagation();if(partial||browseOnly||p.stock===0)return;if(p.colorVariants.length){if(onProduct)onProduct(p);else onNotice?.('အရောင်ရွေးချယ်ပါ။');return;}onAdd({id:p.id,color:'',qty:1},p);};
   card.onclick=()=>{if(!partial)onProduct?.(p);};

  }
 }
 async function load(){
  const seq=++generation,progressive=initial;initial=false;policy=null;rows=[];partial=false;browseOnly=false;availability='loading';render();
  try{
   const p=await send('policy',{});const browsing=p.code==='physical_recount_required';if(!browsing&&(!p.ok||!Array.isArray(p.policy?.companies)||!money(p.policy?.stock?.minOrderAmount)))throw Error('public_policy_unconfirmed');
   const all=[],seen=new Set();let after='';
   for(let page=0;page<20;page++){
    const r=await send(browsing?'browse':'catalog',{after});if(browsing&&!r.ok)throw Error('physical_recount_required');if(!r.ok||!Array.isArray(r.products)||r.products.length>100)throw Error('catalog_unconfirmed');
    for(const item of r.products){if(!idRe.test(item.id)||seen.has(item.id)||!money(item.price)||!money(item.stock)||typeof item.name!=='string'||!Array.isArray(item.colorVariants)||item.colorVariants.some(v=>!money(v.qty)||typeof v.color!=='string'))throw Error('catalog_unconfirmed');seen.add(item.id);all.push(item);}
    if(seq!==generation)return false;if(r.next===null){rows=all;partial=false;browseOnly=browsing;policy=browsing?{stock:{stockOutMode:'bottom'},categories:[...new Set(all.flatMap(x=>[x.category,...(x.categories??[])]).filter(Boolean))]}:p.policy;onPolicy?.(policy,browseOnly);render();return !browsing;}if(!idRe.test(r.next)||r.next<=after||r.next!==r.products.at(-1)?.id)throw Error('catalog_cursor_unconfirmed');after=r.next;
    // Show only the first validated page while the complete catalog loads.
    // Keep checkout, details, stock counts and category totals gated until all pages pass.
    if(progressive&&page===0&&all.length){rows=all.slice();partial=true;browseOnly=true;policy={stock:{stockOutMode:'bottom'}};render();}
   }
   throw Error('catalog_limit');
  }catch(e){if(seq===generation){policy=null;rows=[];partial=false;browseOnly=false;availability=e.message==='physical_recount_required'?'maintenance':'unavailable';render();}return false;}
 }
 searchEl?.addEventListener('input',render);clearSearch?.addEventListener('click',resetSearch);
 // Some Chrome autofill events apply silently after DOM ready. Watch only
 // this one public search control during the initial load and on pageshow.
 const checkSearch=()=>{if(searchEl&&String(searchEl.value??'')!==lastSearch)render();};
 searchEl?.addEventListener('animationstart',e=>{if(e.animationName==='tlmSearchAutofill')render();});
 searchEl?.addEventListener('search',checkSearch);searchEl?.addEventListener('change',checkSearch);target.addEventListener('pageshow',checkSearch);searchEl?.addEventListener('focus',checkSearch);for(const ms of [0,120,500,1500,3000])target.setTimeout(checkSearch,ms);by('sortFilterSelect')?.addEventListener('change',render);
 target.renderCatalog=render;target.quickAddToCart=()=>{onNotice?.('အတည်ပြုထားသော ပစ္စည်းမှ ရွေးပါ။');return false;};
 return {load,render,resetAll,setLanguage(value){locale=value==='en'?'en':'my';render();},setCategory(c){category=String(c??'All');render();},snapshot:()=>({products:structuredClone(rows),policy:structuredClone(policy),browseOnly,partial})};
}
