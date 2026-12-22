// Reserved test host only. Capture stock and metadata versions when opening
// the editor, not when pressing Save; never silently refresh the write version.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
export function createLegacyCatalogUi({origin,storage,locks,send,newId,renderInline,onConfirmed,confirmCount}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-legacy-qa-catalog-pending-v1',fail=reason=>({ok:false,reason});
 let view=null;
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 const getRows=async productId=>{
  const r=await send({type:'inventory_view'});
  const rows=r.ok?r.rows.filter(x=>x.productId===productId):[];
  return rows.length&&rows.every(x=>!x.archived&&Number.isSafeInteger(x.available)&&Number.isSafeInteger(x.version)&&Number.isSafeInteger(x.metadataVersion))?rows:null;
 };
 const submit=async p=>{
  const r=await send(p);
  if(r.ok!==true||r.id!==p.id){
   if(r.status===409&&['catalog_changed','stock_changed','invalid_metadata','product_archived'].includes(r.code))storage.removeItem(key);
   return fail(r.code??'save_unconfirmed');
  }
  storage.removeItem(key);if(storage.getItem(key)!==null)return fail('journal_unconfirmed');
  view=null;onConfirmed?.(r);return {ok:true,replayed:r.replayed,events:r.events};
 };
 const journal=async p=>{const raw=JSON.stringify(p);storage.setItem(key,raw);if(storage.getItem(key)!==raw)return fail('journal_unconfirmed');return submit(p);};
 async function openInline({productId,doc}){
  try{
   const rows=await getRows(productId);if(!rows)return fail('catalog_view_unconfirmed');
   // Renderer may use the legacy markup but every field is hydrated from
   // server data, not a stale browser product object.
   const visible=rows[0],stock=rows.reduce((n,x)=>n+x.available,0),id=String(productId).replace(/[^a-zA-Z0-9_-]/g,'_');
   await renderInline?.(productId);
   const values={Sku:visible.sku,Name:visible.name,Price:visible.price,Cost:visible.cost,OrigPrice:visible.originalPrice,Stock:stock};
   for(const [name,value] of Object.entries(values)){const el=doc.getElementById('inl'+name+'_'+id);if(!el)return fail('editor_not_rendered');el.value=String(value??'');if(name==='Stock')el.readOnly=rows.length!==1||rows[0].variantKey!=='';}
   view={productId,rows,stock};return {ok:true};
  }catch{return fail('catalog_view_unconfirmed');}
 }
 async function saveInline({productId,doc}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_catalog_recovery_required');
   if(view?.productId!==productId)return fail('catalog_view_unconfirmed');
   const id=String(productId).replace(/[^a-zA-Z0-9_-]/g,'_'),read=k=>doc.getElementById('inl'+k+'_'+id)?.value?.trim();
   const amount=k=>{const v=read(k);if(!v||!/^\d+$/.test(v))throw Error('invalid_amount');const n=Number(v);if(!Number.isSafeInteger(n))throw Error('invalid_amount');return n;};
   const fields={sku:read('Sku'),name:read('Name'),price:amount('Price'),cost:amount('Cost'),originalPrice:read('OrigPrice')===''?'':amount('OrigPrice')};
   if(!fields.name||fields.sku===undefined)return fail('invalid_metadata');
   const stock=amount('Stock'),counts=[];
   if(stock!==view.stock){
    if(view.rows.length!==1||view.rows[0].variantKey!=='')return fail('explicit_variant_count_required');
    if(await confirmCount?.({productId,before:view.stock,counted:stock})!==true)return fail('count_not_confirmed');
    counts.push({variantKey:'',counted:stock,expectedVersion:view.rows[0].version});
   }
   return journal({type:'catalog_edit',id:newId(),productId,expectedMetadataVersion:view.rows[0].metadataVersion,fields,counts});
  });}catch{return fail('catalog_save_unconfirmed');}
 }
 async function visibility({productId}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_catalog_recovery_required');
   const rows=await getRows(productId);if(!rows)return fail('catalog_view_unconfirmed');
   return journal({type:'metadata',id:newId(),productId,expectedMetadataVersion:rows[0].metadataVersion,fields:{isHidden:!rows[0].isHidden}});
  });}catch{return fail('catalog_save_unconfirmed');}
 }
 async function recover(){try{return await locks.request(key,async()=>{const p=pending();return p?submit(p):fail('no_pending_catalog');});}catch{return fail('catalog_save_unconfirmed');}}
 return Object.freeze({openInline,saveInline,visibility,recover});
}
