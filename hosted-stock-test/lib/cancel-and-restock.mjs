// Test candidate. The caller must verify authentication and pass server-derived actor data.
// Do not point this at live inventory or use it alongside Firebase's legacy stock writers.
const known = ['return_already_applied','order_changed','stock_mapping_missing','physical_return_required','return_intake_exists'];
export async function cancelAndRestock({db, actor, orderId, expectedVersion, received=false, now=Date.now()}){
  if(actor?.role!=='owner')return {status:403,ok:false,code:'owner_required'};
  if(typeof actor.uid!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(actor.uid)||
     typeof orderId!=='string'||!/^QA-[A-Za-z0-9_-]{1,80}$/.test(orderId)||
     !Number.isSafeInteger(expectedVersion)||expectedVersion<0||
     !Number.isSafeInteger(now)||now<=0)return {status:400,ok:false,code:'invalid_test_cancel'};
  const receipt=() => db.prepare('SELECT order_id, expected_version, received FROM return_receipts WHERE order_id=?').bind(orderId).first();
  const replay = existing => existing && existing.expected_version === expectedVersion && existing.received === Number(received)
    ? {status:200,ok:true,orderId,replayed:true}
    : {status:409,ok:false,code:'return_already_applied'};
  try{
    const previous = await receipt();
    if(previous)return replay(previous);
    const result=await db.prepare('INSERT INTO return_receipts (order_id,expected_version,actor_uid,at_ms,received) VALUES (?,?,?,?,?)')
      .bind(orderId,expectedVersion,actor.uid,now,Number(received)).run();
    // D1 includes trigger changes; SQLite may count only the receipt row.
  if(!result.success||!Number.isSafeInteger(result.meta?.changes)||result.meta.changes<1)throw Error('unconfirmed_write');
    return {status:200,ok:true,orderId,replayed:false};
  }catch(error){
    // A transport error can occur after the commit. Only an existing receipt confirms the outcome.
    try{const persisted=await receipt();if(persisted)return replay(persisted);}catch{}
    const detail=String(error?.message||'');
    const code=known.find(x=>detail.includes(x));
    return code?{status:409,ok:false,code}:{status:503,ok:false,code:'return_not_confirmed'};
  }
}