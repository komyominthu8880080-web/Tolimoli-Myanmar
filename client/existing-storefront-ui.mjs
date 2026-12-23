// Candidate for the actual productGrid/search/sort and catalog card layout.
// No raw HTML interpolation, legacy product writes, Firebase, or checkout fallback.
// A separate host owns cart state; callback gets only the validated catalog line.
const ORIGIN='https://www.tolimolimyanmar.com',idRe=/^[A-Za-z0-9_-]{1,120}$/;
const money=x=>Number.isSafeInteger(x)&&x>=0;
export function installStorefrontCatalog({target,doc,transport=fetch,onAdd,onNotice,onPolicy,onProduct}){
 if(target?.location?.origin!==ORIGIN||!doc||typeof onAdd!=='function')return null;
 const by=id=>doc.getElementById(id),grid=by('productGrid'),searchEl=by('tlmOverlaySearchInput')??by('searchInput');if(!grid)return null;
 let rows=[],policy=null,availability='loading',category='All',priceRange='all',generation=0,selected=new Map();
 const send=async(path,c)=>{const r=await transport('/api/business/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c),credentials:'same-origin',cache:'no-store',redirect:'error'});return r.json();};
 const add=(p,tag,cls,t)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=String(t);p.append(e);return e;};
 const url=x=>{if(typeof x!=='string'||!x.trim())return '/logo.webp';try{const u=new URL(x,ORIGIN);if(u.protocol==='https:'&&!u.username&&!u.password&&!/[<>\s"']/u.test(String(x)))return u.href;}catch{}return '/logo.webp';};
 const filterBar=by('priceFilterBar')??doc.createElement('div');filterBar.id='priceFilterBar';filterBar.className='price-filter-bar';filterBar.style.cssText='display:none;gap:6px;flex-wrap:wrap;margin:8px';if(!filterBar.parentNode)grid.before(filterBar);
 function renderFilters(){
  filterBar.replaceChildren();const cfg=policy?.priceFilters;if(!cfg?.enabled){filterBar.style.display='none';priceRange='all';return;}
  const choices=[{id:'all',label:'ဈေးအားလုံး'},...(cfg.items??[]),...(cfg.showCod?[{id:'cod_only',label:'COD ရပစ္စည်းများ'}]:[])];
  if(!choices.some(x=>x.id===priceRange))priceRange='all';
  filterBar.style.display='flex';for(const item of choices){const b=add(filterBar,'button','price-chip'+(item.id===priceRange?' active':''),item.label);b.type='button';b.setAttribute('aria-pressed',String(priceRange===item.id));b.onclick=()=>{priceRange=item.id;render();};}
 }
 function render(){
  renderFilters();grid.replaceChildren();if(!policy){const card=add(grid,'div','tlm-catalog-state');card.setAttribute('role','status');const loading=availability==='loading',maintenance=availability==='maintenance';add(card,'strong','',loading?'ပစ္စည်းစာရင်း ဖွင့်နေပါသည်':maintenance?'ဆိုင်ကို ယာယီ ပြင်ဆင်နေပါသည်':'ပစ္စည်းစာရင်း မရသေးပါ');add(card,'p','',loading?'ခဏစောင့်ပေးပါ။':maintenance?'လက်ကျန်စာရင်း အတည်ပြုပြီးမှ အော်ဒါများ ပြန်လည်လက်ခံပါမည်။':'အင်တာနက်နှင့် ဆိုင်၏စာရင်းကို ပြန်စစ်နိုင်ပါသည်။');if(!loading){const retry=add(card,'button','btn-secondary','ပြန်စစ်မည်');retry.type='button';retry.onclick=()=>load();}return;}
  const search=String(searchEl?.value??'').trim().toLowerCase(),sort=String(by('sortFilterSelect')?.value??'');
  let list=rows.filter(p=>(category==='All'||p.category===category||p.categories?.includes(category))&&[p.name,p.name_en,p.sku].some(x=>String(x??'').toLowerCase().includes(search))&&(policy.stock.stockOutMode!=='hide'||p.stock>0));
  if(priceRange==='cod_only')list=list.filter(p=>p.isNonCod!==true);else if(priceRange!=='all'){const range=policy.priceFilters?.items?.find(x=>x.id===priceRange);if(range)list=list.filter(p=>p.price>=range.min&&(range.max===null||p.price<=range.max));}
  list.sort((a,b)=>Number(a.stock===0)-Number(b.stock===0)||(sort==='price_high'?b.price-a.price:sort==='stock'?b.stock-a.stock:(a.sortOrder??9999)-(b.sortOrder??9999)||a.price-b.price));
  if(!list.length){const empty=add(grid,'div','tlm-catalog-state');add(empty,'strong','','ပစ္စည်း မတွေ့ရှိပါ');add(empty,'p','','အခြားအမျိုးအစား သို့မဟုတ် ရှာဖွေမှုတစ်ခု စမ်းကြည့်ပါ။');return;}
  for(const p of list){
   const card=add(grid,'div','product-card'+(p.stock===0?' out-of-stock':'')),wrap=add(card,'div','img-wrap'),im=add(wrap,'img');im.src=url(p.images?.[0]);im.alt=p.name;im.loading='lazy';
   const body=add(card,'div','card-body');add(body,'h3','product-title',p.name);const available=p.colorVariants?.filter(v=>v.qty>0)??[];
   if(available.length){const colors=add(body,'div','card-variant-strip');for(const v of available){const b=add(colors,'button','',v.color);b.type='button';b.setAttribute('aria-pressed',String((selected.get(p.id)??available[0].color)===v.color));b.onclick=e=>{e.stopPropagation();selected.set(p.id,v.color);render();};}}
   const buy=add(body,'div','tlm-card-buy');add(buy,'div','tlm-price-pill',p.price.toLocaleString('en-US')+' Ks');const button=add(buy,'button','tlm-card-cart','🛒');button.type='button';button.disabled=p.stock===0;button.setAttribute('aria-label','ခြင်းတောင်းထဲထည့်မည်');button.onclick=e=>{e.stopPropagation();const color=available.find(v=>v.color===selected.get(p.id))?.color??available[0]?.color??'';onAdd({id:p.id,color,qty:1},p);};
   card.onclick=()=>onProduct?.(p);
  }
 }
 async function load(){
  const seq=++generation;policy=null;rows=[];availability='loading';render();
  try{
   const p=await send('policy',{});if(p.code==='physical_recount_required')throw Error('physical_recount_required');if(!p.ok||!Array.isArray(p.policy?.companies)||!money(p.policy?.stock?.minOrderAmount))throw Error('public_policy_unconfirmed');
   const all=[],seen=new Set();let after='';
   for(let page=0;page<20;page++){
    const r=await send('catalog',{after});if(!r.ok||!Array.isArray(r.products)||r.products.length>100)throw Error('catalog_unconfirmed');
    for(const item of r.products){if(!idRe.test(item.id)||seen.has(item.id)||!money(item.price)||!money(item.stock)||typeof item.name!=='string'||!Array.isArray(item.colorVariants)||item.colorVariants.some(v=>!money(v.qty)||typeof v.color!=='string'))throw Error('catalog_unconfirmed');seen.add(item.id);all.push(item);}
    if(r.next===null){if(seq!==generation)return false;rows=all;policy=p.policy;onPolicy?.(policy);render();return true;}if(!idRe.test(r.next)||r.next<=after||r.next!==r.products.at(-1)?.id)throw Error('catalog_cursor_unconfirmed');after=r.next;
   }
   throw Error('catalog_limit');
  }catch(e){if(seq===generation){policy=null;rows=[];availability=e.message==='physical_recount_required'?'maintenance':'unavailable';render();}return false;}
 }
 searchEl?.addEventListener('input',render);by('tlmOverlaySearchClear')?.addEventListener('click',()=>{if(searchEl){searchEl.value='';render();}});by('sortFilterSelect')?.addEventListener('change',render);
 target.renderCatalog=render;target.quickAddToCart=()=>{onNotice?.('အတည်ပြုထားသော ပစ္စည်းမှ ရွေးပါ။');return false;};
 return {load,render,setCategory(c){category=String(c??'All');render();},snapshot:()=>({products:structuredClone(rows),policy:structuredClone(policy)})};
}
