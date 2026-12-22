// Read-only owner view over existing immutable Test receipts. No PII/financial
// amounts and no new logging write that could fail separately from the action.
const fail=(status,code)=>({status,body:{success:false,code}});
const uid=/^fixture-[a-z0-9-]{1,64}$/;
const key=/^QA-[A-Za-z0-9_:-]{1,110}$/;
const kinds=new Set(['pack','cancel','stock_adjust','bulk_cancel','stock_import']);
export async function readAuditLog({db,actor,input}){
 if(actor?.role!=='owner'||!uid.test(actor.uid))return fail(403,'test_owner_required');
 if(Object.keys(input).some(k=>!['type','limit'].includes(k))||input.type!=='audit_log'||
    (input.limit!==undefined&&(!Number.isSafeInteger(input.limit)||input.limit<1||input.limit>100)))return fail(400,'invalid_audit_request');
 try{
  const marker=(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results;
  if(marker.length!==1||marker[0].marker!=='tolimoli-release-qa-v1')return fail(503,'stock_preview_not_configured');
  const rows=(await db.prepare(`
    SELECT kind,id,actorUid,atMs,fromVersion,toVersion,delta,productId,variantId,rowsCount,beforeStatus,afterStatus FROM (
      SELECT 'pack' kind,order_id id,actor_uid actorUid,at_ms atMs,expected_version fromVersion,expected_version+1 toVersion,
        null delta,null productId,null variantId,null rowsCount,'pending' beforeStatus,'packed' afterStatus FROM release_pack_receipts
      UNION ALL SELECT 'cancel',order_id,actor_uid,at_ms,expected_version,expected_version+1,null,null,null,null,null,'cancelled' FROM return_receipts
      UNION ALL SELECT 'stock_adjust',op_id,actor_uid,at_ms,expected_version,expected_version+1,delta,product_id,variant_id,null,null,null FROM stock_adjustment_receipts
      UNION ALL SELECT kind,op_id,actor_uid,at_ms,null,null,null,null,null,json_array_length(rows_json),null,null FROM release_admin_batches
    ) ORDER BY atMs DESC,kind,id LIMIT ?`).bind(input.limit??50).all()).results;
  if(rows.some(r=>!kinds.has(r.kind)||!key.test(r.id)||!uid.test(r.actorUid)||!Number.isSafeInteger(r.atMs)||r.atMs<=0))return fail(503,'audit_not_confirmed');
  return {status:200,body:{success:true,events:rows}};
 }catch{return fail(503,'audit_not_confirmed');}
}
