import {adminBatch, rowsFor} from './admin-batch.mjs';
const idOK=id=>typeof id==='string'&&/^QA-STK-XLS-[A-Za-z0-9-]{1,61}$/.test(id);
const timeout=15*60*1000;
const err=(status,code)=>({status,body:{success:false,code}});
const exact=(x,keys)=>Object.keys(x).length===keys.length&&keys.every(key=>Object.hasOwn(x,key));
const preview=(id,row,replayed)=>({status:200,body:{success:true,draftId:id,expiresAt:row.created_at_ms+timeout,
 changes:JSON.parse(row.before_json),replayed}});
export async function stockSheet({db,actor,input,key,now}){
 if(actor?.role!=='owner'||!/^[A-Za-z0-9_-]{8,128}$/.test(actor.uid||''))return err(403,'test_owner_required');
 const {type,id,rows}=input;
 if(!idOK(id)||id!==key||!Number.isSafeInteger(now)||now<=0||now>Number.MAX_SAFE_INTEGER-timeout)return err(400,'invalid_sheet_key');
 if(type==='stock_sheet_preview'?!exact(input,['type','id','rows']):type!=='stock_sheet_confirm'||!exact(input,['type','id']))return err(400,'invalid_sheet');
 const find=()=>db.prepare('SELECT actor_uid,rows_json,before_json,created_at_ms FROM rqa_release_stock_sheet_drafts WHERE draft_id=?').bind(id).first();
 try{
  const marker=await db?.prepare('SELECT marker FROM rqa_tlm_stock_scope LIMIT 2').all();
  if(marker?.results?.length!==1||marker.results[0].marker!=='tolimoli-release-qa-v1')return err(503,'stock_preview_not_configured');
  const prior=await find();
  if(type==='stock_sheet_confirm'){
   if(!prior||prior.actor_uid!==actor.uid)return err(404,'sheet_not_found');
   const existing=await adminBatch({db,actor,input:{type:'batch_lookup',id},now});
   if(existing.status===200)return existing.body.batch?.kind==='stock_import'?{...existing,body:{...existing.body,replayed:true}}:err(409,'sheet_id_reused');
   if(existing.status!==404)return existing;
   if(prior.created_at_ms>now||now-prior.created_at_ms>=timeout)return err(409,'sheet_expired');
   return adminBatch({db,actor,key,now,input:{type:'stock_import',id,rows:JSON.parse(prior.rows_json)}});
  }
  const canonical=rowsFor('stock_import',rows);
  if(!canonical)return err(400,'invalid_sheet');
  const intent=JSON.stringify(canonical);
  const replay=row=>row.actor_uid===actor.uid&&row.rows_json===intent?preview(id,row,true):err(409,'sheet_id_reused');
  if(prior)return replay(prior);
  const changes=[];
  for(const row of canonical){
   const stock=await db.prepare('SELECT qty,version FROM rqa_return_stock WHERE product_id=? AND variant_id=?')
    .bind(row.productId,row.variantId).first();
   if(!stock||stock.version!==row.version||Math.abs(row.counted-stock.qty)>1000000)return err(409,'stock_snapshot_changed');
   changes.push({...row,before:stock.qty,delta:row.counted-stock.qty});
  }
  const before_json=JSON.stringify(changes);
  try{
   const r=await db.prepare('INSERT INTO rqa_release_stock_sheet_drafts(draft_id,actor_uid,rows_json,before_json,created_at_ms) VALUES(?,?,?,?,?)')
    .bind(id,actor.uid,intent,before_json,now).run();
   if(!r.success||!Number.isSafeInteger(r.meta?.changes)||r.meta.changes<1)throw Error('draft_write_unconfirmed');
   return preview(id,{before_json,created_at_ms:now},false);
  }catch{
   const saved=await find();
   return saved?replay(saved):err(503,'sheet_not_confirmed');
  }
 }catch{return err(503,'sheet_not_confirmed');}
}
