// Existing form adapter, isolated Test only. Metadata and exact counts go
// through one versioned command. No media service or legacy writer is called.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
export function createLegacyFullProductUi({origin,storage,locks,send,newId,onConfirmed,confirmCount}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-full-product-pending-v1',fail=reason=>({ok:false,reason});
 let opened=null,supplier=null;
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 const submit=async p=>{const r=await send(p);if(!r.ok||r.id!==p.id){if(r.status===409&&['stock_changed','catalog_changed','catalog_or_finance_changed','invalid_metadata'].includes(r.code))storage.removeItem(key);return fail(r.code??'save_unconfirmed');}storage.removeItem(key);if(storage.getItem(key)!==null)return fail('journal_unconfirmed');opened=null;supplier=null;onConfirmed?.(r);return {ok:true,replayed:r.replayed,productId:r.productId};};
 const journal=async p=>{const raw=JSON.stringify(p);storage.setItem(key,raw);if(storage.getItem(key)!==raw)return fail('journal_unconfirmed');return submit(p);};
 async function openFull({productId,populate}){
  try{const r=await send({type:'product_view',productId});if(!r.ok||!r.product||!Array.isArray(r.rows)||!r.rows.length)return fail('product_view_unconfirmed');
   opened={productId,metadataVersion:r.metadataVersion,rows:r.rows};await populate?.(r.product);return {ok:true};
  }catch{return fail('product_view_unconfirmed');}
 }
 async function saveFull({doc,categories,variants,images,videos}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_catalog_recovery_required');
   const e=id=>doc.getElementById(id),read=id=>String(e(id)?.value??'').trim(),checked=id=>e(id)?.checked===true;
   const integer=v=>{if(typeof v!=='string'||!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))throw Error('invalid_amount');return Number(v);};
   const productId=read('editProductId'),name=read('pName'),desc=read('pDesc');
   if(!name||!desc||!Array.isArray(categories)||!categories.length)return fail('required_product_details');
   if(!Array.isArray(images)||images.length>50||!Array.isArray(videos)||!Array.isArray(variants))return fail('invalid_product_fields');
   const actualImages=[];
   for(const [i,url] of images.entries()){
    if(e('dynImgFile_'+i)?.files?.length)return fail('verified_test_upload_required');
    const val=String(e('dynImgUrl_'+i)?.value??url??'').trim();
    if(val)actualImages.push(val);
   }
   if(e('pVideoFile')?.files?.length)return fail('verified_test_upload_required');
   if(actualImages.length<2)return fail('two_images_required');
   const fields={name,name_en:read('pNameEn'),sku:read('pSku'),category:String(categories[0]),categories:categories.map(String),price:integer(read('pPrice')),cost:integer(read('pCost')),originalPrice:read('pOriginalPrice')===''?'':integer(read('pOriginalPrice')),description:desc,desc,image:actualImages[0],images:actualImages,video:videos[0]??'',videos:videos.filter(Boolean),youtube:read('pYtLink'),facebook:read('pFbLink'),telegram:read('pTgLink'),tiktok:read('pTtLink'),weight:read('pWeight'),expiryDate:read('pExpiryDate'),length:read('pLength'),width:read('pWidth'),girth:read('pGirth'),discountReason:read('pDiscountReason'),isPromo:checked('pIsPromoCheck'),isHidden:checked('pIsHiddenCheck'),isNonCod:checked('pIsNonCodCheck')};
   const colors=variants.map(v=>({variantKey:String(v.color??'').trim().normalize('NFC'),counted:v.qty}));
   if(colors.some(v=>!v.variantKey||!Number.isSafeInteger(v.counted)||v.counted<0)||new Set(colors.map(v=>v.variantKey)).size!==colors.length)return fail('invalid_variant_count');
   const requested=colors.length?colors:[{variantKey:'',counted:integer(read('pStock'))}];
   if(!productId){
    // New products initialize zero only; actual inward receipts are separately logged.
    if(requested.some(r=>r.counted!==0))return fail('create_zero_then_stock_in');
    const id=newId(),newProductId='p_'+id;
    return journal({id,type:'create_product',productId:newProductId,fields,colors:colors.map(r=>r.variantKey)});
   }
   if(opened?.productId!==productId)return fail('product_view_unconfirmed');
   // Never auto-split a parent total or rename/delete an existing variant.
   const oldKeys=new Set(opened.rows.map(x=>x.variantKey));
   if([...oldKeys].some(k=>!requested.some(r=>r.variantKey===k)))return fail('variant_topology_requires_separate_review');
   const additions=requested.filter(r=>!oldKeys.has(r.variantKey));
   if(additions.length&&(oldKeys.has('')||additions.some(r=>r.counted!==0)))return fail('variant_topology_requires_separate_review');
   const counts=requested.filter(r=>oldKeys.has(r.variantKey)&&opened.rows.find(x=>x.variantKey===r.variantKey).available!==r.counted).map(r=>({...r,expectedVersion:opened.rows.find(x=>x.variantKey===r.variantKey).version}));
   if(counts.length&&await confirmCount?.({productId,counts})!==true)return fail('count_not_confirmed');
   return journal({id:newId(),type:'catalog_edit',productId,expectedMetadataVersion:opened.metadataVersion,fields,counts,...(additions.length?{addColors:additions.map(r=>r.variantKey)}:{})});
  });}catch{return fail('catalog_save_unconfirmed');}
 }
 async function openSupplier({productId,render}){
  try{const r=await send({type:'product_view',productId});if(!r.ok)return fail('product_view_unconfirmed');
   supplier={productId,version:r.metadataVersion,product:r.product,chosen:Array.isArray(r.product.suppliers)?[...r.product.suppliers]:[]};
   await render?.({...r.product,suppliers:supplier.chosen});return {ok:true};
  }catch{return fail('product_view_unconfirmed');}
 }
 async function addSupplier({productId,name,chosen,render}){
  if(supplier?.productId!==productId)return fail('product_view_unconfirmed');
  supplier.chosen=[...new Set([...chosen,String(name??'').trim()].filter(Boolean))];
  await render?.({...supplier.product,suppliers:supplier.chosen});return {ok:true};
 }
 async function saveSupplier({productId,chosen}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_catalog_recovery_required');
   if(supplier?.productId!==productId||!Array.isArray(chosen))return fail('product_view_unconfirmed');
   return journal({id:newId(),type:'metadata',productId,expectedMetadataVersion:supplier.version,fields:{suppliers:[...new Set(chosen.map(String).map(x=>x.trim()).filter(Boolean))]}});
  });}catch{return fail('catalog_save_unconfirmed');}
 }
 async function recover(){try{return await locks.request(key,async()=>{const p=pending();return p?submit(p):fail('no_pending_product');});}catch{return fail('catalog_save_unconfirmed');}}
 return Object.freeze({openFull,saveFull,openSupplier,addSupplier,saveSupplier,recover});
}
