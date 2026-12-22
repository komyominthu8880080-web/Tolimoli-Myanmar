// Test owner-only commands. No real production product or customer records.
const id=x=>typeof x==='string'&&/^QA-STK-[A-Za-z0-9-]{1,65}$/.test(x);
const prod=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,80}$/.test(x);
const variant=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{0,60}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const qty=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=(status,code)=>({status,body:{success:false,code}});
const ok=(data,replayed=false)=>({status:200,body:{success:true,...data,replayed}});
export async function stockAdminPaths({db,actor,input,key,now}){
 if(actor?.role!=='owner')return fail(403,'owner_required');
 if(input.type==='count_readiness'){
  if(!exact(input,['type']))return fail(400,'invalid_count_request');
  try {
   const marker=await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all();
   if(marker.results.length!==1||marker.results[0].marker!=='tolimoli-release-qa-v1')return fail(503,'stock_preview_not_configured');
   const rows=(await db.prepare(`SELECT i.product_id,i.variant_id,i.qty AS available,i.version,i.matched,
   COALESCE((SELECT SUM(l.qty) FROM return_lines l JOIN return_orders o ON o.id=l.order_id
   WHERE l.product_id=i.product_id AND l.variant_id=i.variant_id AND o.status IN ('pending','packed')
   AND NOT EXISTS(SELECT 1 FROM release_dispatch_receipts d WHERE d.order_id=o.id)),0) AS reserved_not_dispatched
   FROM stock_ledger_integrity i ORDER BY i.product_id,i.variant_id`).all()).results;
   return ok({rows,matched:rows.length>0&&rows.every(r=>r.matched===1),countRule:'count_sellable_available_only_exclude_reserved_and_damaged'});
  }catch{return fail(503,'count_readiness_unavailable');}
 }
 if(!id(input.id)||key!==input.id||!version(input.version)||!Number.isSafeInteger(now)||now<=0)return fail(400,'invalid_admin_command');
 const old=async()=>{const m=await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all();return m.results.length===1&&m.results[0].marker==='tolimoli-release-qa-v1';};
 try {
  if(!await old())return fail(503,'stock_preview_not_configured');
  if(input.type==='dispatch'){
   if(!exact(input,['type','id','version']))return fail(400,'invalid_dispatch');
   const find=()=>db.prepare('SELECT * FROM release_dispatch_receipts WHERE order_id=?').bind(input.id).first();
   const replay=r=>r.expected_version===input.version&&r.actor_uid===actor.uid?ok({orderId:input.id,version:input.version+1,dispatched:true},true):fail(409,'request_id_reused');
   const prior=await find();if(prior)return replay(prior);
   try{
    const r=await db.prepare('INSERT INTO release_dispatch_receipts VALUES(?,?,?,?)').bind(input.id,input.version,actor.uid,now).run();
    if(!r.success||r.meta?.changes<1)throw Error('unconfirmed_write');
    return ok({orderId:input.id,version:input.version+1,dispatched:true});
   }catch(e){const p=await find();if(p)return replay(p);return String(e.message).includes('dispatch_order_changed')?fail(409,'dispatch_order_changed'):fail(503,'dispatch_not_confirmed');}
  }
  if(input.type==='catalog_metadata'){
   if(!exact(input,['type','id','productId','version','title','supplier'])||!prod(input.productId)||typeof input.title!=='string'||!input.title.trim()||input.title.trim().length>120||typeof input.supplier!=='string'||input.supplier.length>120)return fail(400,'invalid_catalog_metadata');
   const title=input.title.trim(),supplier=input.supplier.trim();
   const find=()=>db.prepare('SELECT * FROM catalog_metadata_receipts WHERE op_id=?').bind(input.id).first();
   const replay=r=>r.product_id===input.productId&&r.expected_version===input.version&&r.title===title&&r.supplier===supplier&&r.actor_uid===actor.uid?ok({receiptId:input.id,productId:input.productId,version:input.version+1},true):fail(409,'request_id_reused');
   const p=await find();if(p)return replay(p);
   try{
    const r=await db.prepare('INSERT INTO catalog_metadata_receipts VALUES(?,?,?,?,?,?,?)').bind(input.id,input.productId,input.version,title,supplier,actor.uid,now).run();
    if(!r.success||r.meta?.changes<1)throw Error('unconfirmed_write');
    return ok({receiptId:input.id,productId:input.productId,version:input.version+1});
   }catch(e){const p=await find();if(p)return replay(p);return String(e.message).includes('catalog_changed')?fail(409,'catalog_changed'):fail(503,'metadata_not_confirmed');}
  }
  if(input.type!=='return_intake'||!exact(input,['type','id','orderId','version','rows'])||!id(input.orderId)||!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>12)return fail(400,'invalid_return_intake');
  const rows=[],seen=new Set();
  for(const x of input.rows){
   if(!exact(x,['productId','variantId','sellable','damaged'])||!prod(x.productId)||!variant(x.variantId)||!qty(x.sellable)||!qty(x.damaged)||x.sellable+x.damaged===0)return fail(400,'invalid_return_intake');
   const k=x.productId+'/'+x.variantId;if(seen.has(k))return fail(400,'duplicate_return_line');seen.add(k);rows.push({productId:x.productId,variantId:x.variantId,sellable:x.sellable,damaged:x.damaged});
  }
  rows.sort((a,b)=>(a.productId+'/'+a.variantId).localeCompare(b.productId+'/'+b.variantId));
  const raw=JSON.stringify(rows);
  const find=()=>db.prepare('SELECT * FROM return_intakes WHERE op_id=?').bind(input.id).first();
  const replay=r=>r.order_id===input.orderId&&r.expected_version===input.version&&r.rows_json===raw&&r.actor_uid===actor.uid?ok({receiptId:input.id,orderId:input.orderId,rows,version:input.version+1},true):fail(409,'request_id_reused');
  const p=await find();if(p)return replay(p);
  try{
   const r=await db.prepare('INSERT INTO return_intakes VALUES(?,?,?,?,?,?)').bind(input.id,input.orderId,input.version,actor.uid,now,raw).run();
   if(!r.success||r.meta?.changes<1)throw Error('unconfirmed_write');
   return ok({receiptId:input.id,orderId:input.orderId,rows,version:input.version+1});
  }catch(e){const p=await find();if(p)return replay(p);const code=['order_changed','return_quantity_exceeds_order','stock_ledger_unmatched'].find(x=>String(e.message).includes(x));return code?fail(409,code):fail(503,'intake_not_confirmed');}
 }catch{return fail(503,'admin_command_not_confirmed');}
}
