// Pure read-only projection of legacy product shape. Never invent quantities
// by distributing a parent stock value evenly across colors.
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const name=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=120;
const identity=x=>typeof x==='string'&&x.length>0&&x.length<=150;
const fail=code=>({ok:false,code});
function entries(collection){
 if(Array.isArray(collection))return collection.filter(x=>x!=null);
 if(collection&&typeof collection==='object'&&!Array.isArray(collection))return Object.values(collection).filter(x=>x!=null);
 return null;
}
function parseVariants(value){
 const list=entries(value);if(!list)return null;
 const result=new Map();
 for(const v of list){
  if(!v||!name(v.color)||!integer(v.qty))return null;
  const key=v.color.normalize('NFC');
  if(result.has(key))return null;
  result.set(key,{color:v.color,qty:v.qty});
 }
 return result;
}
export function legacyStockProjection(collection){
 const list=entries(collection);if(!list)return fail('invalid_catalog');
 const rows=[],ids=new Set(),skuIndex=new Map();
 for(const p of list){
  if(!p||!identity(p.id)||ids.has(p.id)||!integer(p.stock))return fail('invalid_or_duplicate_product');
  ids.add(p.id);
  const sku=typeof p.sku==='string'?p.sku.trim():'';
  if(sku){const a=skuIndex.get(sku)??[];a.push(p.id);skuIndex.set(sku,a);}
  const colors=p.colors==null?[]:p.colors;
  if(!Array.isArray(colors)||colors.some(c=>!name(c))||new Set(colors.map(c=>c.normalize('NFC'))).size!==colors.length)return fail('invalid_colors');
  const primary=p.colorVariants==null?new Map():parseVariants(p.colorVariants);
  const alias=p.variants==null?new Map():parseVariants(p.variants);
  if(!primary||!alias)return fail('invalid_variant_rows');
  if(primary.size&&alias.size&&(primary.size!==alias.size||[...primary].some(([k,v])=>!alias.has(k)||alias.get(k).qty!==v.qty)))return fail('conflicting_variant_aliases');
  const mapped=primary.size?primary:alias;
  if(colors.length&&!mapped.size)return fail('variant_counts_missing_no_estimate');
  if(colors.length&&(mapped.size!==colors.length||colors.some(c=>!mapped.has(c.normalize('NFC')))))return fail('variant_mapping_mismatch');
  if(mapped.size){
   const sum=[...mapped.values()].reduce((n,v)=>n+v.qty,0);
   if(!Number.isSafeInteger(sum)||p.stock!==sum)return fail('variant_total_mismatch');
   for(const [variantKey,v] of mapped)rows.push({productId:p.id,sku,variantKey,color:v.color,recorded:v.qty});
  }else rows.push({productId:p.id,sku,variantKey:'',color:'',recorded:p.stock});
 }
 return {ok:true,rows,ambiguousSkus:[...skuIndex].filter(([,values])=>values.length!==1).map(([key])=>key)};
}
// Explicit zero is valid. Missing count is not zero. A worksheet is never
// permitted to choose a product by its mutable name or ambiguous SKU.
export function validateLegacyCounts(projection,counts){
 if(!projection?.ok||!Array.isArray(counts)||!counts.length)return fail('invalid_count_sheet');
 const index=new Map(projection.rows.map(r=>[JSON.stringify([r.productId,r.variantKey]),r])),seen=new Set(),out=[];
 for(const c of counts){
  if(!c||typeof c.productId!=='string'||typeof c.variantKey!=='string'||!integer(c.counted))return fail('invalid_explicit_count');
  const k=JSON.stringify([c.productId,c.variantKey.normalize('NFC')]),r=index.get(k);
  if(!r||seen.has(k))return fail('unknown_or_duplicate_count_row');
  seen.add(k);out.push({productId:r.productId,variantKey:r.variantKey,recorded:r.recorded,counted:c.counted,delta:c.counted-r.recorded});
 }
 return {ok:true,rows:out};
}
