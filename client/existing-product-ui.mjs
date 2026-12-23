// Owner-only existing product form. Stock is never overwritten by metadata edits.
// Durable journal stores only an operation ID and intent digest, not private costs.
const ORIGIN='https://www.tolimolimyanmar.com',KEY='tlm-live-product-pending-v1';
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const digest=async c=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(c)))));
const fields={name:'pName',name_en:'pNameEn',sku:'pSku',price:'pPrice',cost:'pCost',originalPrice:'pOriginalPrice',description:'pDesc',weight:'pWeight',expiryDate:'pExpiryDate',length:'pLength',width:'pWidth',girth:'pGirth',discountReason:'pDiscountReason',youtube:'pYtLink',facebook:'pFbLink',telegram:'pTgLink',tiktok:'pTtLink',isPromo:'pIsPromoCheck',isHidden:'pIsHiddenCheck',isNonCod:'pIsNonCodCheck'};
const list=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):typeof x==='string'&&x?[x]:[];
export function installProductUi({target,doc,storage,locks,send,onNotice,onConfirmed}){
 if(target.location.origin!==ORIGIN||!storage||!locks?.request)return null;
 const by=id=>doc.getElementById(id),form=by('productForm'),save=by('btnSubmitProduct');
 let opened=null,epoch=0,ready=false;
 const add=(p,tag,txt)=>{const e=doc.createElement(tag);if(txt!==undefined)e.textContent=txt;p.append(e);return e;};
 const item=(parent,id,label)=>{const l=add(parent,'label',label);const e=add(l,'textarea');e.id=id;e.rows=2;return e;};
 const categories=item(by('adminCategoryChipsContainer'),'safeProductCategories','Category (တစ်ကြောင်းစီ)');
 const supplier=item(form,'safeProductSuppliers','Supplier (တစ်ကြောင်းစီ)');
 const images=item(by('adminImagesListContainer'),'safeProductImages','Image URL (တစ်ကြောင်းစီ)');
 const videos=item(by('pExtraVideosList'),'safeProductVideos','ထပ်ဆောင်း Video URL (တစ်ကြောင်းစီ)');
 const colors=item(by('adminColorsListContainer'),'safeProductColors','အရောင်အသစ် (တစ်ကြောင်းစီ)');
 const status=by('tlmProductSaveError');status.hidden=false;
 const notice=x=>{status.textContent=x;onNotice?.(x);};
 const original=()=>Object.fromEntries(Object.keys(fields).map(k=>[k,by(fields[k]).type==='checkbox'?by(fields[k]).checked:by(fields[k]).value]));
 const lines=e=>[...new Set(e.value.split('\n').map(s=>s.trim()).filter(Boolean))];
 function readJournal(){const raw=storage.getItem(KEY);if(!raw)return null;const p=JSON.parse(raw);if(!/^OP-[a-f0-9]{32}$/.test(p.id)||!/^[a-f0-9]{64}$/.test(p.intent))throw Error('journal_corrupt');return p;}
 function reset(){++epoch;opened=null;for(const id of Object.values(fields)){const e=by(id);if(e.type==='checkbox')e.checked=false;else e.value='';}for(const e of [categories,supplier,images,videos,colors,by('pVideoUrl')])e.value='';by('editProductId').value='';by('pStock').value='0';by('pStock').readOnly=true;by('pIsHiddenCheck').checked=true;by('adminColorsListContainer').querySelectorAll('[data-count-label]').forEach(x=>x.remove());}
 async function open(productId){if(!ready)return;const seq=++epoch;const r=await send({type:'product_view',productId});if(!ready||seq!==epoch)return;if(!r.ok||!r.product||!Array.isArray(r.rows))throw Error('product_view_unconfirmed');reset();opened=r;by('editProductId').value=productId;
  for(const [k,id] of Object.entries(fields)){const e=by(id),v=r.product[k]??(k==='description'?r.product.desc:undefined);if(e.type==='checkbox')e.checked=v===true;else e.value=typeof v==='string'||typeof v==='number'?String(v):'';}
  categories.value=list(r.product.categories??r.product.category).join('\n');supplier.value=list(r.product.suppliers).join('\n');images.value=list(r.product.images??r.product.image).join('\n');const vs=list(r.product.videos??r.product.video);by('pVideoUrl').value=vs[0]??'';videos.value=vs.slice(1).join('\n');colors.value='';by('pStock').value=String(r.product.stock);
  for(const row of r.rows){const p=add(by('adminColorsListContainer'),'p',(row.variantKey||'No variant')+' — '+row.available);p.dataset.countLabel='yes';}
  opened.initial=original();opened.lists=[categories.value,supplier.value,images.value,by('pVideoUrl').value,videos.value];notice('Stock ကို Stock Inventory မှ သီးခြားပြင်နိုင်ပါသည်။');form.scrollIntoView({block:'start'});
 }
 const integer=x=>{if(!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x)))throw Error('invalid_amount');return Number(x);};
 const safeLink=x=>{if(!x)return true;try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!/[<>\s"']/u.test(x);}catch{return false;}};
 function build(){const vals=original(),editing=opened,change=editing?Object.fromEntries(Object.entries(vals).filter(([k,v])=>editing.initial[k]!==v)):vals;
  if(!vals.name.trim()||!vals.sku.trim())throw Error('required_product_details');
  for(const k of ['price','cost','originalPrice'])if(k in change)change[k]=k==='originalPrice'&&change[k]===''?'':integer(change[k]);
  if('description'in change)change.desc=change.description;
  for(const k of ['youtube','facebook','telegram','tiktok'])if(k in change&&!safeLink(change[k]))throw Error('invalid_media_url');
  if(!editing||categories.value!==editing.lists[0]){const c=lines(categories);if(!c.length)throw Error('category_required');change.categories=c;change.category=c[0];}
  if(!editing||supplier.value!==editing.lists[1])change.suppliers=lines(supplier);
  if(!editing||images.value!==editing.lists[2]){const a=lines(images);if(a.some(x=>!safeLink(x)))throw Error('invalid_media_url');change.images=a;change.image=a[0]??'';}
  if(!editing||by('pVideoUrl').value!==editing.lists[3]||videos.value!==editing.lists[4]){const a=[by('pVideoUrl').value.trim(),...lines(videos)].filter(Boolean);if(a.some(x=>!safeLink(x)))throw Error('invalid_media_url');change.videos=a;change.video=a[0]??'';}
  const addColors=lines(colors);
  if(!editing)return {type:'create_product',fields:{...change,isHidden:true},colors:addColors};
  if(addColors.length){if(editing.rows.some(r=>!r.variantKey)||addColors.some(c=>editing.rows.some(r=>r.variantKey===c)))throw Error('variant_topology_requires_separate_review');if(!Object.keys(change).length)change.name=vals.name;}
  if(!Object.keys(change).length)throw Error('no_metadata_change');
  return {type:'catalog_edit',productId:by('editProductId').value,expectedMetadataVersion:editing.metadataVersion,fields:change,counts:[],...(addColors.length?{addColors}:{})};
 }
 async function finish(p,r){if(!r.ok||r.id!==p.id)throw Error(r.code??'save_unconfirmed');storage.removeItem(KEY);if(storage.getItem(KEY)!==null)throw Error('journal_unconfirmed');if(ready){reset();notice('ပစ္စည်း အတည်ပြု သိမ်းပြီးပါပြီ။');await onConfirmed?.(r);}return r;}
 async function submit(){if(!ready)return;return locks.request(KEY,async()=>{if(!ready)return;const c=build(),intent=await digest(c);let p=readJournal();if(p){if(p.intent!==intent)throw Error('pending_catalog_recovery_required');const prior=await send({type:'operation_recover',id:p.id});if(prior.ok)return finish(p,prior);if(prior.code!=='operation_not_found')throw Error('recovery_unconfirmed');}else{p={id:'OP-'+hex(crypto.getRandomValues(new Uint8Array(16))),intent};const raw=JSON.stringify(p);storage.setItem(KEY,raw);if(storage.getItem(KEY)!==raw)throw Error('journal_unconfirmed');}
  return finish(p,await send({...c,id:p.id,...(c.type==='create_product'?{productId:'p_'+p.id.slice(3)}:{})}));});}
 async function recover(){return locks.request(KEY,async()=>{const p=readJournal();if(!p)return;const r=await send({type:'operation_recover',id:p.id});if(!r.ok)throw Error('recovery_unconfirmed');return finish(p,r);});}
 const guard=f=>async(...a)=>{try{return await f(...a);}catch(e){if(ready)notice('ပစ္စည်း သိမ်းဆည်းချက် မအတည်ပြုရသေးပါ။ ('+e.message+')');return null;}};
 save.onclick=guard(submit);const cancel=by('btnCancelEdit');cancel.disabled=false;cancel.style.display='';cancel.onclick=()=>{if(ready)reset();};
 const rb=add(form,'button','ပစ္စည်း သိမ်းဆည်းချက် ပြန်စစ်မည်');rb.type='button';rb.className='btn-secondary';rb.onclick=guard(recover);
 const root=by('adminProductTableContainer');
 function render(rows){ready=true;save.disabled=false;root.replaceChildren();const table=add(root,'table'),head=add(table,'tr');for(const t of ['SKU','ပစ္စည်း','ရောင်းဈေး','အရင်းဈေး','Stock','လုပ်ဆောင်ရန်'])add(head,'th',t);const products=new Map();for(const row of rows){const p=products.get(row.productId);if(p)p.available+=row.available;else products.set(row.productId,{...row});}for(const p of products.values()){const tr=add(table,'tr');for(const x of [p.sku,p.name,p.price,p.cost,p.available])add(tr,'td',String(x));const b=add(add(tr,'td'),'button','ပစ္စည်းပြင်မည်');b.type='button';b.disabled=p.archived;b.onclick=guard(()=>open(p.productId));}}
 function clear(){ready=false;save.disabled=true;reset();root.replaceChildren();status.textContent='';}
 clear();return {render,clear,open:guard(open),submit:guard(submit),recover:guard(recover)};
}
