const fault=(status,code)=>({status,body:{success:false,code}});
export async function packing({db,actor,input,now}){
 if(!['owner','packing'].includes(actor?.role))return fault(403,'test_packing_required');
 const {type,id,version}=input;
 if(type==='packing_queue'&&Object.keys(input).length!==1)return fault(400,'invalid_packing_request');
 if(type==='pack'&&(Object.keys(input).length!==3||typeof id!=='string'||!/^QA-STK-[A-Za-z0-9-]{1,65}$/.test(id)||
  !Number.isSafeInteger(version)||version<0||version>=Number.MAX_SAFE_INTEGER))return fault(400,'invalid_packing_request');
 if(!Number.isSafeInteger(now)||now<=0)return fault(400,'invalid_packing_request');
 try{
  const marker=await db?.prepare('SELECT marker FROM rqa_tlm_stock_scope LIMIT 2').all();
  if(marker?.results?.length!==1||marker.results[0].marker!=='tolimoli-release-qa-v1')return fault(503,'stock_preview_not_configured');
  if(type==='packing_queue'){
   const queue=(await db.prepare("SELECT id,status,version FROM rqa_return_orders WHERE status='pending' AND id LIKE 'QA-STK-%' ORDER BY rowid LIMIT 50").all()).results;
   return {status:200,body:{success:true,queue}};
  }
  const read=()=>db.prepare('SELECT expected_version,actor_uid FROM rqa_release_pack_receipts WHERE order_id=?').bind(id).first();
  const ok=replayed=>({status:200,body:{success:true,orderId:id,replayed}});
  const replay=r=>r.expected_version===version&&r.actor_uid===actor.uid?ok(true):fault(409,'packing_order_changed');
  const before=await read();if(before)return replay(before);
  try{
   const r=await db.prepare('INSERT INTO rqa_release_pack_receipts(order_id,expected_version,actor_uid,at_ms) VALUES(?,?,?,?)').bind(id,version,actor.uid,now).run();
   if(!r.success||!Number.isSafeInteger(r.meta?.changes)||r.meta.changes<1)throw Error('unconfirmed_pack');
   return ok(false);
  }catch(e){
   const after=await read();return after?replay(after):String(e?.message).includes('packing_order_changed')?fault(409,'packing_order_changed'):fault(503,'pack_not_confirmed');
  }
 }catch{return fault(503,'pack_not_confirmed');}
}
