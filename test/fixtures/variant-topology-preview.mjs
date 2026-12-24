// SYNTHETIC PREVIEW ONLY. This module lives under test/fixtures, not the
// storefront runtime; never mount it, publish its SQL, or run against Live.
// The real catalog_edit guard remains unchanged. A later production design
// needs independently approved retired-variant and return mapping policy.
import {BUSINESS_SCOPE,assertActor,releaseActive} from '../../server/business/release-gate.mjs';
const MODE='synthetic-variant-topology-preview-v1',OWNER='synthetic-variant-owner';
const O=x=>({ok:true,...x}),F=code=>({ok:false,code});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0,qty=x=>integer(x)&&x<=1000000;
const hex=x=>Array.from(x,b=>b.toString(16).padStart(2,'0')).join('');
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const sha=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(x))))));
const skuKey=x=>typeof x==='string'?x.trim().normalize('NFC').toLocaleLowerCase('en-US'):'';
const colorName=x=>typeof x==='string'&&x===x.trim()&&x===x.normalize('NFC')&&x.length>=1&&x.length<=120&&!/[\p{Cc}\p{Cf}]/u.test(x);
const confirmShape=x=>x===null||exact(x,['receiptId','counted'])&&typeof x.receiptId==='string'&&/^OP-[a-f0-9]{32}$/.test(x.receiptId)&&qty(x.counted);
const commandShape=c=>exact(c,['id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','expectedBlankQty','expectedRecount','colors','historicalReviews','confirmPhysicalCounts','confirmNoAutomaticHistoricalMapping'])&&typeof c.id==='string'&&/^OP-[a-f0-9]{32}$/.test(c.id)&&id(c.productId)&&typeof c.expectedSKU==='string'&&c.expectedSKU.trim()===c.expectedSKU&&c.expectedSKU.length>0&&c.expectedSKU.length<=120&&integer(c.expectedMetadataVersion)&&integer(c.expectedStockVersion)&&qty(c.expectedBlankQty)&&confirmShape(c.expectedRecount)&&c.confirmPhysicalCounts===true&&c.confirmNoAutomaticHistoricalMapping===true&&Array.isArray(c.colors)&&c.colors.length>=1&&c.colors.length<=20&&c.colors.every(r=>exact(r,['name','counted'])&&colorName(r.name)&&qty(r.counted))&&new Set(c.colors.map(r=>r.name.toLocaleLowerCase('en-US'))).size===c.colors.length&&Array.isArray(c.historicalReviews)&&c.historicalReviews.length<=500&&c.historicalReviews.every(r=>exact(r,['orderId','reviewHash','confirmedClosedNoFurtherReturn'])&&id(r.orderId)&&typeof r.reviewHash==='string'&&/^[a-f0-9]{64}$/.test(r.reviewHash)&&r.confirmedClosedNoFurtherReturn===true)&&new Set(c.historicalReviews.map(r=>r.orderId)).size===c.historicalReviews.length;
export const syntheticScopeSQL=`CREATE TABLE qa_variant_topology_scope(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='${MODE}'),owner_uid TEXT NOT NULL CHECK(owner_uid='${OWNER}'))`;
export const syntheticOwner=Object.freeze({scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:OWNER});
const syntheticGate=`EXISTS(SELECT 1 FROM qa_variant_topology_scope WHERE singleton=1 AND marker='${MODE}' AND owner_uid='${OWNER}')`;
const release=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const off="EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0)";
const recount=p=>`coalesce((SELECT json_object('receiptId',receipt_id,'counted',counted) FROM bo_stock_recount_confirmed WHERE product_id=${p} AND variant_key=''),'null')`;
// Deliberately bounded to synthetic test only. The projection excludes top-level
// customer, phone/address, payment evidence, owner evidence and money fields.
// Recheck byte-identical snapshot in the atomic trigger, including original
// and effective demand, historical source items, closure versions and received.
const historySQL=`SELECT coalesce(json_group_array(json_object(
 'id',id,'historical',historical,'items',json(items),'status',status,'returnReview',returnReview,'orderStatus',orderStatus,'orderVersion',orderVersion,'activeReceived',json(activeReceived),'receiptDemand',json(receiptDemand),'overrideDemand',json(overrideDemand),'legacyVersion',legacyVersion,'legacyStatus',legacyStatus,'legacyResolution',legacyResolution,'legacyPaymentReview',legacyPaymentReview,'legacyReturnReview',legacyReturnReview,'legacyReturnStatus',legacyReturnStatus,'legacyDemand',json(legacyDemand),'legacyReceived',json(legacyReceived)
 )),'[]') AS snapshot FROM (
 SELECT o.id,o.historical,json_extract(o.body,'$.items') items,json_extract(o.body,'$.status') status,json_extract(o.body,'$.returnFinancialReview') returnReview,
 s.status orderStatus,s.version orderVersion,s.received activeReceived,r.demand receiptDemand,x.demand overrideDemand,l.version legacyVersion,json_extract(l.state,'$.status') legacyStatus,json_extract(l.state,'$.historicalResolution') legacyResolution,json_extract(l.state,'$.paymentReview') legacyPaymentReview,json_extract(l.state,'$.returnFinancialReview') legacyReturnReview,json_extract(l.state,'$.returnStatus') legacyReturnStatus,json_extract(l.state,'$.demand') legacyDemand,json_extract(l.state,'$.received') legacyReceived
 FROM bo_orders o LEFT JOIN bo_order_state s ON s.id=o.id LEFT JOIN bo_receipts r ON r.id=o.id LEFT JOIN bo_order_demand_override x ON x.id=o.id LEFT JOIN bo_legacy_state l ON l.id=o.id ORDER BY o.id
 )`;
export const syntheticTopologySchema=[
 syntheticScopeSQL,
 `CREATE TABLE qa_variant_topology_receipts(op TEXT PRIMARY KEY,uid TEXT NOT NULL,product_id TEXT NOT NULL UNIQUE,fingerprint TEXT NOT NULL,metadata_version INTEGER NOT NULL,product_body TEXT NOT NULL CHECK(json_valid(product_body)),stock_version INTEGER NOT NULL,blank_qty INTEGER NOT NULL,prior_recount TEXT NOT NULL CHECK(json_valid(prior_recount)),history_snapshot TEXT NOT NULL CHECK(json_valid(history_snapshot)),review_refs TEXT NOT NULL CHECK(json_valid(review_refs)),draft_colors TEXT NOT NULL CHECK(json_valid(draft_colors)),at INTEGER NOT NULL CHECK(at>0))`,
 `CREATE TABLE qa_variant_retired_blank(product_id TEXT PRIMARY KEY,variant_key TEXT NOT NULL CHECK(variant_key=''),old_qty INTEGER NOT NULL,old_version INTEGER NOT NULL,old_product_body TEXT NOT NULL CHECK(json_valid(old_product_body)),old_recount TEXT NOT NULL CHECK(json_valid(old_recount)),conversion_op TEXT NOT NULL UNIQUE REFERENCES qa_variant_topology_receipts(op))`,
 `CREATE TRIGGER qa_variant_topology_guard BEFORE INSERT ON qa_variant_topology_receipts BEGIN
 SELECT CASE WHEN NOT (${syntheticGate}) OR NEW.uid<>'${OWNER}' OR NOT (${release}) OR NOT (${off}) THEN RAISE(ABORT,'synthetic_scope_or_checkout_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='product' AND key=NEW.product_id AND version=NEW.metadata_version AND body=NEW.product_body AND coalesce(json_extract(body,'$.stockArchived'),0)=0) OR (SELECT count(*) FROM bo_documents WHERE kind='product' AND upper(trim(json_extract(body,'$.sku')))=upper(trim(json_extract(NEW.product_body,'$.sku'))))<>1 THEN RAISE(ABORT,'catalog_changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM bo_stock WHERE product_id=NEW.product_id)<>1 OR NOT EXISTS(SELECT 1 FROM bo_stock WHERE product_id=NEW.product_id AND variant_key='' AND qty=NEW.blank_qty AND version=NEW.stock_version) OR ${recount('NEW.product_id')}<>NEW.prior_recount THEN RAISE(ABORT,'stock_or_count_changed') END;
 SELECT CASE WHEN (${historySQL})<>NEW.history_snapshot THEN RAISE(ABORT,'order_evidence_changed') END;
 SELECT CASE WHEN json_type(NEW.draft_colors)<>'array' OR json_array_length(NEW.draft_colors) NOT BETWEEN 1 AND 20 OR EXISTS(SELECT 1 FROM json_each(NEW.draft_colors) WHERE json_type(value,'$.name')<>'text' OR length(trim(json_extract(value,'$.name'))) NOT BETWEEN 1 AND 120 OR trim(json_extract(value,'$.name'))<>json_extract(value,'$.name') OR json_type(value,'$.counted')<>'integer' OR json_extract(value,'$.counted') NOT BETWEEN 0 AND 1000000) OR (SELECT count(DISTINCT lower(json_extract(value,'$.name'))) FROM json_each(NEW.draft_colors))<>json_array_length(NEW.draft_colors) THEN RAISE(ABORT,'invalid_color_counts') END;
 SELECT CASE WHEN (NEW.prior_recount='null' AND NEW.blank_qty<>0) OR (NEW.prior_recount<>'null' AND (json_extract(NEW.prior_recount,'$.counted')<>NEW.blank_qty OR (SELECT sum(json_extract(value,'$.counted')) FROM json_each(NEW.draft_colors))<>NEW.blank_qty)) THEN RAISE(ABORT,'count_reconciliation_required') END;
 END`,
 `CREATE TRIGGER qa_variant_topology_apply AFTER INSERT ON qa_variant_topology_receipts BEGIN
 INSERT INTO qa_variant_retired_blank VALUES(NEW.product_id,'',NEW.blank_qty,NEW.stock_version,NEW.product_body,NEW.prior_recount,NEW.op);
 -- Only synthetic active projection is retired. Old opening movements,
 -- stock movements, order receipts, original items and count receipts stay.
 DELETE FROM bo_stock_recount_confirmed WHERE product_id=NEW.product_id AND variant_key='';
 DELETE FROM bo_stock WHERE product_id=NEW.product_id AND variant_key='';
 UPDATE bo_documents SET body=json_set(body,'$.colors',json((SELECT json_group_array(json_extract(value,'$.name')) FROM json_each(NEW.draft_colors)))),version=version+1 WHERE kind='product' AND key=NEW.product_id;
 -- Never allocate old aggregate Stock. Explicit draft counts are audited,
 -- but every new variant starts uncounted at zero; use count separately.
 INSERT INTO bo_stock(product_id,variant_key,qty,version) SELECT NEW.product_id,json_extract(value,'$.name'),0,0 FROM json_each(NEW.draft_colors);
 END`,
 ...['qa_variant_topology_receipts','qa_variant_retired_blank'].flatMap(table=>['UPDATE','DELETE'].map(action=>`CREATE TRIGGER ${table}_no_${action.toLowerCase()} BEFORE ${action} ON ${table} BEGIN SELECT RAISE(ABORT,'immutable_synthetic_topology_audit'); END`))
];
const validLine=x=>obj(x)&&qty(x.qty)&&x.qty>0;
const historicalClosed=r=>integer(r.legacyVersion)&&r.legacyReturnReview===0&&(
 (r.legacyResolution===1&&['settled','returned_closed'].includes(r.legacyStatus)&&r.legacyPaymentReview==='historical_owner_confirmed'&&Array.isArray(r.legacyDemand)&&r.legacyDemand.length===0&&Array.isArray(r.legacyReceived)&&r.legacyReceived.length===0)||
 (r.legacyResolution!==1&&r.legacyStatus==='returned_closed'&&r.legacyReturnStatus==='complete'&&Array.isArray(r.legacyDemand)&&r.legacyDemand.every(x=>validLine(x)&&id(x.productId)&&typeof x.variantKey==='string')&&Array.isArray(r.legacyReceived)&&r.legacyReceived.every(x=>obj(x)&&id(x.productId)&&typeof x.variantKey==='string'&&qty(x.sellable)&&qty(x.damaged))&&fullReturn(r.legacyDemand,r.legacyReceived))
);
function fullReturn(demand,received){
 const seen=new Set();for(const d of demand){const k=JSON.stringify([d.productId,d.variantKey]);if(seen.has(k))return false;seen.add(k);const lines=received.filter(x=>x.productId===d.productId&&x.variantKey===d.variantKey);if(lines.length!==1||lines[0].sellable+lines[0].damaged!==d.qty)return false;}return demand.length>0&&demand.length===received.length;
}
export async function reviewSyntheticHistory(snapshot,{productId,sku}){
 if(!Array.isArray(snapshot)||snapshot.length>5000)return F('historical_evidence_unconfirmed');
 const required=[],blockers=[];
 for(const r of snapshot){
  if(!obj(r)||!id(r.id)||![0,1].includes(r.historical)||!Array.isArray(r.items)||!r.items.length||r.items.length>100){blockers.push({orderId:r?.id??null,code:'unmapped_order_items'});continue;}
  let target=false,ambiguous=false;
  for(const line of r.items){
   if(!validLine(line)||!id(line.id)){ambiguous=true;continue;}
   const bySKU=skuKey(line.sku)!==''&&skuKey(line.sku)===skuKey(sku);
   if(line.id===productId||bySKU){target=true;if(line.id!==productId||(line.sku!=null&&line.sku!==''&&line.sku!==sku)||!(line.color==null||line.color===''))ambiguous=true;}
  }
  for(const [lines,requiredKind] of [[r.receiptDemand,r.historical===0],[r.overrideDemand,false],[r.legacyDemand,r.legacyVersion!==null]]){
   if(lines===null&&!requiredKind)continue;if(!Array.isArray(lines)||lines.length>100){ambiguous=true;continue;}
   for(const d of lines){if(!validLine(d)||!id(d.productId)||typeof d.variantKey!=='string'){ambiguous=true;continue;}if(d.productId===productId){target=true;if(d.variantKey!=='')ambiguous=true;}}
  }
  for(const [lines,requiredKind] of [[r.activeReceived,r.historical===0],[r.legacyReceived,r.legacyVersion!==null]]){
   if(lines===null&&!requiredKind)continue;if(!Array.isArray(lines)||lines.length>100){ambiguous=true;continue;}
   for(const d of lines){if(!obj(d)||!id(d.productId)||typeof d.variantKey!=='string'||!qty(d.sellable)||!qty(d.damaged)){ambiguous=true;continue;}if(d.productId===productId){target=true;if(d.variantKey!=='')ambiguous=true;}}
  }
  if(ambiguous){blockers.push({orderId:r.id,code:'ambiguous_order_variant_mapping'});continue;}
  if(!target)continue;
  // Settled/delivered active orders still support return intake. Raw historical
  // labels alone prove nothing; authoritative terminal closure must exist.
  const closed=r.historical===1?historicalClosed(r):r.orderStatus==='cancelled'&&integer(r.orderVersion)&&r.returnReview!==1;
  if(!closed){blockers.push({orderId:r.id,code:'unresolved_order_or_return_obligation'});continue;}
  required.push({orderId:r.id,reviewHash:await sha(r),confirmedClosedNoFurtherReturn:true});
 }
 return blockers.length?{ok:false,code:'historical_mapping_required',blockers,requiredHistoricalReviews:required}:O({requiredHistoricalReviews:required});
}
async function gate(db,actor){
 if(!assertActor(actor,'owner')||actor.uid!==OWNER||!db?.prepare)return false;
 const r=await db.prepare(`SELECT 1 ready WHERE ${syntheticGate} AND ${off}`).first();return r?.ready===1&&await releaseActive(db);
}
async function prior(db,id){return db.prepare('SELECT uid,fingerprint,metadata_version,draft_colors,product_id FROM qa_variant_topology_receipts WHERE op=?').bind(id).first()}
function result(row,replayed){return O({syntheticOnly:true,replayed,productId:row.product_id,metadataVersion:row.metadata_version+1,recountRequired:true,draftCounts:JSON.parse(row.draft_colors).map(c=>({productId:row.product_id,variantKey:c.name,counted:c.counted,expectedVersion:0}))})}
async function prepare(db,c){
 const p=await db.prepare("SELECT version,body FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();if(!p||p.version!==c.expectedMetadataVersion)return F('catalog_changed');
 const body=JSON.parse(p.body);
 if(body.id!==c.productId||body.sku!==c.expectedSKU||body.stockArchived===true||![body.colors,body.variants,body.colorVariants].every(v=>v==null||Array.isArray(v)&&v.length===0))return F('uncolored_topology_unconfirmed');
 const skuRows=await db.prepare("SELECT count(*) n FROM bo_documents WHERE kind='product' AND upper(trim(json_extract(body,'$.sku')))=upper(trim(?))").bind(c.expectedSKU).first();if(skuRows?.n!==1)return F('duplicate_sku_review_required');
 const rows=(await db.prepare('SELECT variant_key,qty,version FROM bo_stock WHERE product_id=? ORDER BY variant_key').bind(c.productId).all()).results;
 if(rows.length!==1||rows[0].variant_key!==''||rows[0].qty!==c.expectedBlankQty||rows[0].version!==c.expectedStockVersion)return F('stock_or_count_changed');
 const current=await db.prepare(`SELECT ${recount('?')} AS snapshot`).bind(c.productId).first();
 if(!current||JSON.stringify(stable(JSON.parse(current.snapshot)))!==JSON.stringify(stable(c.expectedRecount)))return F('stock_or_count_changed');
 const draftTotal=c.colors.reduce((n,r)=>n+r.counted,0);if(c.expectedRecount===null?c.expectedBlankQty!==0:c.expectedRecount.counted!==c.expectedBlankQty||draftTotal!==c.expectedBlankQty)return F('count_reconciliation_required');
 const h=await db.prepare(historySQL).first();if(!h||typeof h.snapshot!=='string'||h.snapshot.length>5000000)return F('historical_evidence_unconfirmed');
 const history=await reviewSyntheticHistory(JSON.parse(h.snapshot),{productId:c.productId,sku:c.expectedSKU});
 if(!history.ok)return history;
 const sort=x=>x.slice().sort((a,b)=>a.orderId.localeCompare(b.orderId));
 if(JSON.stringify(stable(sort(c.historicalReviews)))!==JSON.stringify(stable(sort(history.requiredHistoricalReviews))))return {ok:false,code:'historical_review_required',requiredHistoricalReviews:history.requiredHistoricalReviews};
 return O({productBody:p.body,recountSnapshot:current.snapshot,historySnapshot:h.snapshot});
}
// Test-only owner operation; no route or live migration executor. beforeWrite
// deliberately simulates a concurrent writer just before guarded atomic insert.
export async function syntheticConvert({db,mode,actor,command:c,now=Date.now(),beforeWrite}={}){
 if(mode!==MODE||!Number.isSafeInteger(now)||now<=0||!commandShape(c))return F('invalid_synthetic_request');
 try{
  if(!await gate(db,actor))return F('synthetic_scope_or_checkout_changed');
  const fingerprint=await sha(c),old=await prior(db,c.id);if(old)return old.uid===actor.uid&&old.fingerprint===fingerprint?result(old,true):F('operation_reused');
  if(await db.prepare('SELECT op FROM qa_variant_topology_receipts WHERE product_id=?').bind(c.productId).first())return F('already_converted');
  const prep=await prepare(db,c);if(!prep.ok)return prep;
  if(beforeWrite)await beforeWrite();
  try{await db.prepare('INSERT INTO qa_variant_topology_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(c.id,actor.uid,c.productId,fingerprint,c.expectedMetadataVersion,prep.productBody,c.expectedStockVersion,c.expectedBlankQty,prep.recountSnapshot,prep.historySnapshot,JSON.stringify(c.historicalReviews),JSON.stringify(c.colors),now).run();}
  catch(e){const row=await prior(db,c.id);if(row)return row.uid===actor.uid&&row.fingerprint===fingerprint?result(row,true):F('operation_reused');for(const code of ['synthetic_scope_or_checkout_changed','catalog_changed','stock_or_count_changed','order_evidence_changed','invalid_color_counts','count_reconciliation_required'])if(String(e?.message??'').includes(code))return F(code);return F('conversion_unconfirmed');}
  const row=await prior(db,c.id);return row?result(row,false):F('conversion_unconfirmed');
 }catch{return F('conversion_unconfirmed')}
}
export const syntheticMode=MODE;

export async function inspectSyntheticTopology({db,mode,actor,productId}={}){
 if(mode!==MODE||!id(productId)||!await gate(db,actor))return F('synthetic_scope_or_checkout_changed');
 const p=await db.prepare("SELECT version,body FROM bo_documents WHERE kind='product' AND key=?").bind(productId).first();
 if(!p)return F('catalog_changed');
 const body=JSON.parse(p.body);
 const stocks=(await db.prepare("SELECT s.variant_key,s.qty,s.version,c.receipt_id,c.counted FROM bo_stock s LEFT JOIN bo_stock_recount_confirmed c ON c.product_id=s.product_id AND c.variant_key=s.variant_key WHERE s.product_id=? ORDER BY s.variant_key").bind(productId).all()).results;
 const receipt=await db.prepare('SELECT op,metadata_version,draft_colors,review_refs FROM qa_variant_topology_receipts WHERE product_id=?').bind(productId).first();
 const retired=await db.prepare('SELECT old_qty,old_version,old_recount,conversion_op FROM qa_variant_retired_blank WHERE product_id=?').bind(productId).first();
 const h=await db.prepare(historySQL).first();
 const prior=!receipt&&stocks.length===1&&stocks[0].receipt_id?{receiptId:stocks[0].receipt_id,counted:stocks[0].counted}:null;
 const history=receipt?null:await reviewSyntheticHistory(JSON.parse(h.snapshot),{productId,sku:body.sku});
 return O({syntheticOnly:true,checkout:'OFF',productId,sku:body.sku,name:body.name,metadataVersion:p.version,stocks,prior,history,receipt:receipt?{op:receipt.op,oldMetadataVersion:receipt.metadata_version,draft:JSON.parse(receipt.draft_colors),reviewRefs:JSON.parse(receipt.review_refs)}:null,retired:retired?{...retired,old_recount:JSON.parse(retired.old_recount)}:null});
}
