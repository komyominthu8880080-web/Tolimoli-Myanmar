// Owner-only read model / health gate for the isolated stock writer.
export async function stockLedger({db,actor,input}){
 const fail=(status,code)=>({status,body:{success:false,code}});
 if(actor?.role!=='owner')return fail(403,'owner_required');
 if(Object.keys(input).some(k=>!['type','productId','variantId'].includes(k))||('productId' in input)!==('variantId' in input))return fail(400,'invalid_ledger_request');
 if('productId' in input&&(!/^QA-[A-Za-z0-9_-]{1,80}$/.test(input.productId)||typeof input.variantId!=='string'||!/^[A-Za-z0-9_-]{0,60}$/.test(input.variantId)))return fail(400,'invalid_ledger_request');
 try{
  const marker=await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all();
  if(marker.results.length!==1||marker.results[0].marker!=='tolimoli-release-qa-v1')return fail(503,'stock_preview_not_configured');
  const integrity=(await db.prepare('SELECT * FROM stock_ledger_integrity ORDER BY product_id,variant_id').all()).results;
  const movements='productId' in input?(await db.prepare('SELECT * FROM stock_movements WHERE product_id=? AND variant_id=? ORDER BY version DESC LIMIT 100').bind(input.productId,input.variantId).all()).results:[];
  return {status:200,body:{success:true,integrity,matched:integrity.length>0&&integrity.every(r=>r.matched===1),movements,openingIsVerifiedPhysicalCount:false}};
 }catch{return fail(503,'stock_ledger_unavailable');}
}
