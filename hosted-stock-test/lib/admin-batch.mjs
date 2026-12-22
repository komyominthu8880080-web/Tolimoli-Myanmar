// Internal commands for the local guarded rehearsal, never mounted in Pages.
const idPattern=/^QA-STK-[A-Za-z0-9-]{1,65}$/;
const prodPattern=/^QA-[A-Za-z0-9_-]{1,80}$/;
const variantPattern=/^[A-Za-z0-9_-]{0,60}$/;
const matches=(n,re)=>typeof n==='string'&&re.test(n);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const version=n=>int(n,0,Number.MAX_SAFE_INTEGER-1);
const exactly=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const err=(status,code)=>({status,body:{success:false,code}});
export function rowsFor(type,rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>12)return null;
 const seen=new Set(),clean=[];
 for(const row of rows){
  let ordered,key;
  if(type==='bulk_cancel'){
   if(!exactly(row,['orderId','version'])||!matches(row.orderId,idPattern)||!version(row.version))return null;
   key=row.orderId;ordered={orderId:row.orderId,version:row.version};
  }else{
   if(!exactly(row,['productId','variantId','counted','version'])||!matches(row.productId,prodPattern)||
      !matches(row.variantId,variantPattern)||!int(row.counted,0,1000000)||!version(row.version))return null;
   key=row.productId+'/'+row.variantId;ordered={productId:row.productId,variantId:row.variantId,counted:row.counted,version:row.version};
  }
  if(seen.has(key))return null;
  seen.add(key);clean.push([key,ordered]);
 }
 return clean.sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,row])=>row);
}
const makeReceipt=(id,r,replayed)=>({status:200,body:{success:true,batch:{id,kind:r.kind,rows:JSON.parse(r.rows_json).length},replayed}});
export async function adminBatch({db,actor,key,input,now}){
 if(actor?.role!=='owner'||!matches(actor.uid,/^[A-Za-z0-9_-]{8,128}$/))return err(403,'test_owner_required');
 const {id,type,rows}=input;
 if(!matches(id,idPattern)||!int(now,1,Number.MAX_SAFE_INTEGER))return err(400,'invalid_admin_batch');
 if(type==='batch_lookup'){
  if(!exactly(input,['type','id']))return err(400,'invalid_admin_batch');
 }else if(!['bulk_cancel','stock_import'].includes(type)||key!==id||!exactly(input,['type','id','rows']))return err(400,'invalid_admin_batch');
 const canonical=type==='batch_lookup'?null:rowsFor(type,rows);
 if(type!=='batch_lookup'&&!canonical)return err(400,'invalid_admin_batch');
 const intent=JSON.stringify(canonical);
 const prior=()=>db.prepare('SELECT kind,actor_uid,rows_json FROM release_admin_batches WHERE op_id=?').bind(id).first();
 const replay=r=>r.kind===type&&r.actor_uid===actor.uid&&r.rows_json===intent?makeReceipt(id,r,true):err(409,'request_id_reused');
 try{
  // A different test inventory binding can never accept admin batches.
  const marker=await db?.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all();
  if(marker?.results?.length!==1||marker.results[0].marker!=='tolimoli-release-qa-v1')return err(503,'stock_preview_not_configured');
  const existing=await prior();
  if(type==='batch_lookup')return existing?.actor_uid===actor.uid?makeReceipt(id,existing,false):err(404,'batch_not_confirmed');
  if(existing)return replay(existing);
  try{
   const result=await db.prepare('INSERT INTO release_admin_batches(op_id,kind,actor_uid,rows_json,at_ms) VALUES(?,?,?,?,?)')
    .bind(id,type,actor.uid,intent,now).run();
   if(!result.success||!int(result.meta?.changes,1,Number.MAX_SAFE_INTEGER))throw Error('unconfirmed_batch');
   return makeReceipt(id,{kind:type,rows_json:intent},false);
  }catch(e){
   const saved=await prior();
   if(saved)return replay(saved);
   const reason=['stock_snapshot_changed','stock_changed','order_changed','return_already_applied','stock_mapping_missing','physical_return_required','return_intake_exists'].find(x=>String(e?.message||'').includes(x));
   return reason?err(409,reason):err(503,'batch_not_confirmed');
  }
 }catch{return err(503,'batch_not_confirmed');}
}
