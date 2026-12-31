// Additive presentation-only schema. Internal long receipt ids remain the
// sole order/payment/stock/idempotency keys. Never put an alias INSERT trigger
// on bo_receipts: a missing/failed optional display-id system cannot halt sales.
import {BUSINESS_SCOPE} from './release-gate.mjs';
const A='bo_order_public_id_v1',T='bo_order_tracking_v1';
export const canonicalOrderId=x=>typeof x==='string'&&/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(x);
export const shortOrderId=x=>typeof x==='string'&&/^ORD-\d{8}-[0-9]{4,9}$/.test(x);
export const validTrackingNumber=x=>typeof x==='string'&&(x===''||/^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(x));
const trackingValidSQL=x=>`(typeof(${x})='text' AND (length(${x})=0 OR (length(${x}) BETWEEN 1 AND 80 AND substr(${x},1,1) GLOB '[A-Za-z0-9]' AND ${x} NOT GLOB '*[^A-Za-z0-9._/-]*')))`;
const activeSQL=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const daySQL=at=>`strftime('%Y%m%d',${at}/1000,'unixepoch','+6 hours','+30 minutes')`;
const trk=(field)=>`json_extract(NEW.plan,'$.tracking.${field}')`;
const recordGuard=(oldVersion,receiptId,orderId,number,version)=>`EXISTS(SELECT 1 FROM bo_admin_receipts r WHERE r.id=${receiptId} AND json_extract(r.plan,'$.tracking.orderId')=${orderId} AND json_extract(r.plan,'$.tracking.expectedVersion')=${oldVersion} AND json_extract(r.plan,'$.tracking.trackingNumber')=${number} AND json_extract(r.plan,'$.tracking.expectedVersion')+1=${version} AND r.uid=(SELECT owner_uid FROM bo_stock_opening_mode WHERE singleton=1))`;
export const orderPresentationSchema=[
 `CREATE TABLE ${A}(order_id TEXT PRIMARY KEY REFERENCES bo_receipts(id),day TEXT NOT NULL CHECK(length(day)=8 AND day NOT GLOB '*[^0-9]*'),seq INTEGER NOT NULL CHECK(typeof(seq)='integer' AND seq BETWEEN 1 AND 999999999),display_id TEXT NOT NULL UNIQUE CHECK(display_id='ORD-'||day||'-'||printf('%04d',seq)),UNIQUE(day,seq))`,
 `CREATE TRIGGER ${A}_guard BEFORE INSERT ON ${A} BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_receipts r JOIN bo_orders o ON o.id=r.id WHERE r.id=NEW.order_id AND o.historical=0 AND NEW.day=${daySQL('r.at_ms')}) OR EXISTS(SELECT 1 FROM bo_orders WHERE id=NEW.display_id) OR EXISTS(SELECT 1 FROM ${A} WHERE order_id=NEW.order_id OR display_id=NEW.display_id OR (day=NEW.day AND seq=NEW.seq)) OR NOT (${activeSQL}) THEN RAISE(ABORT,'order_display_id_unconfirmed') END; END`,
 `CREATE TRIGGER ${A}_no_update BEFORE UPDATE ON ${A} BEGIN SELECT RAISE(ABORT,'immutable_order_display_id'); END`,
 `CREATE TRIGGER ${A}_no_delete BEFORE DELETE ON ${A} BEGIN SELECT RAISE(ABORT,'immutable_order_display_id'); END`,
 `CREATE TABLE ${T}(order_id TEXT PRIMARY KEY REFERENCES bo_receipts(id),tracking_number TEXT NOT NULL CHECK(${trackingValidSQL('tracking_number')}),version INTEGER NOT NULL CHECK(typeof(version)='integer' AND version BETWEEN 1 AND 999999999),last_receipt TEXT NOT NULL UNIQUE REFERENCES bo_admin_receipts(id))`,
 `CREATE TRIGGER ${T}_command_guard BEFORE INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.tracking')='object' BEGIN SELECT CASE WHEN NOT (${activeSQL}) OR NOT EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND owner_uid=NEW.uid) OR json_extract(NEW.intent,'$.type') IS NOT 'edit_order_tracking' OR json_type(NEW.intent,'$.confirm') IS NOT 'true' OR json_extract(NEW.intent,'$.orderId') IS NOT ${trk('orderId')} OR json_extract(NEW.intent,'$.expectedTrackingVersion') IS NOT ${trk('expectedVersion')} OR json_extract(NEW.intent,'$.trackingNumber') IS NOT ${trk('trackingNumber')} OR NOT EXISTS(SELECT 1 FROM bo_orders o JOIN bo_receipts r ON r.id=o.id JOIN bo_order_state s ON s.id=o.id WHERE o.id=${trk('orderId')} AND o.historical=0 AND s.status<>'cancelled') OR json_type(NEW.plan,'$.tracking.expectedVersion') IS NOT 'integer' OR ${trk('expectedVersion')} NOT BETWEEN 0 AND 999999998 OR ${trk('expectedVersion')}<>coalesce((SELECT version FROM ${T} WHERE order_id=${trk('orderId')}),0) OR coalesce((SELECT tracking_number FROM ${T} WHERE order_id=${trk('orderId')}),'') IS ${trk('trackingNumber')} OR NOT ${trackingValidSQL(trk('trackingNumber'))} OR json_type(NEW.plan,'$.stock') IS NOT 'array' OR json_type(NEW.plan,'$.docs') IS NOT 'array' OR json_type(NEW.plan,'$.orders') IS NOT 'array' OR json_type(NEW.plan,'$.create') IS NOT 'array' OR json_type(NEW.plan,'$.guards') IS NOT 'array' OR json_type(NEW.plan,'$.variantAdd') IS NOT 'array' OR json_array_length(NEW.plan,'$.stock') IS NOT 0 OR json_array_length(NEW.plan,'$.docs') IS NOT 0 OR json_array_length(NEW.plan,'$.orders') IS NOT 0 OR json_array_length(NEW.plan,'$.create') IS NOT 0 OR json_array_length(NEW.plan,'$.guards') IS NOT 0 OR json_array_length(NEW.plan,'$.variantAdd') IS NOT 0 OR (SELECT count(*) FROM json_each(NEW.plan))<>7 THEN RAISE(ABORT,'tracking_write_unconfirmed') END; END`,
 `CREATE TRIGGER ${T}_command_apply AFTER INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.tracking')='object' BEGIN INSERT INTO ${T}(order_id,tracking_number,version,last_receipt) VALUES(${trk('orderId')},${trk('trackingNumber')},${trk('expectedVersion')}+1,NEW.id) ON CONFLICT(order_id) DO UPDATE SET tracking_number=excluded.tracking_number,version=excluded.version,last_receipt=excluded.last_receipt; END`,
 `CREATE TRIGGER ${T}_insert_guard BEFORE INSERT ON ${T} BEGIN SELECT CASE WHEN NOT ${recordGuard('NEW.version-1','NEW.last_receipt','NEW.order_id','NEW.tracking_number','NEW.version')} OR NOT EXISTS(SELECT 1 FROM bo_orders WHERE id=NEW.order_id AND historical=0) OR NEW.version<>coalesce((SELECT version FROM ${T} WHERE order_id=NEW.order_id),0)+1 THEN RAISE(ABORT,'tracking_write_unconfirmed') END; END`,
 `CREATE TRIGGER ${T}_update_guard BEFORE UPDATE ON ${T} BEGIN SELECT CASE WHEN NEW.order_id<>OLD.order_id OR NEW.version<>OLD.version+1 OR NEW.last_receipt=OLD.last_receipt OR NOT ${recordGuard('OLD.version','NEW.last_receipt','NEW.order_id','NEW.tracking_number','NEW.version')} THEN RAISE(ABORT,'tracking_write_unconfirmed') END; END`,
 `CREATE TRIGGER ${T}_no_delete BEFORE DELETE ON ${T} BEGIN SELECT RAISE(ABORT,'immutable_order_tracking'); END`
];
// Treat any valid old short order ID as reserved, including archived IDs.
// Indexed range restricts scan to the actual order date. No history rewrite.
const legacyMax=day=>`coalesce((SELECT max(CAST(substr(o.id,14) AS INTEGER)) FROM bo_orders o WHERE o.id>='ORD-'||${day}||'-' AND o.id<'ORD-'||${day}||'.' AND length(o.id) BETWEEN 17 AND 22 AND substr(o.id,14) NOT GLOB '*[^0-9]*' AND o.id='ORD-'||${day}||'-'||printf('%04d',CAST(substr(o.id,14) AS INTEGER))),0)`;
const display=(day,seq)=>`'ORD-'||${day}||'-'||printf('%04d',${seq})`;
// A single SQL statement on the committed receipt makes same-order replay
// idempotent and concurrent new order allocation unique by day/sequence.
export const allocateOrderPublicIdSQL=`WITH target AS (SELECT r.id,${daySQL('r.at_ms')} day FROM bo_receipts r JOIN bo_orders o ON o.id=r.id WHERE r.id=? AND o.historical=0 AND NOT EXISTS(SELECT 1 FROM ${A} WHERE order_id=r.id)), numbered AS (SELECT id,day,1+max(coalesce((SELECT max(seq) FROM ${A} WHERE ${A}.day=target.day),0),${legacyMax('target.day')}) seq FROM target) INSERT INTO ${A}(order_id,day,seq,display_id) SELECT id,day,seq,${display('day','seq')} FROM numbered WHERE seq BETWEEN 1 AND 999999999 ON CONFLICT(order_id) DO NOTHING`;
// Installation backfill is one approved bounded snapshot. First-ever aliases
// assigned by receipt time then canonical ID (tie breaker); no existing alias
// can be changed. Legacy date sequences remain reserved.
export const backfillOrderPublicIdsSQL=`WITH target AS (SELECT r.id,r.at_ms,${daySQL('r.at_ms')} day FROM bo_receipts r JOIN bo_orders o ON o.id=r.id WHERE o.historical=0), numbered AS (SELECT id,day,row_number() OVER (PARTITION BY day ORDER BY at_ms,id) rn FROM target), days AS (SELECT day,${legacyMax('numbered.day')} max_old FROM numbered GROUP BY day), assigned AS (SELECT n.id,n.day,n.rn+d.max_old seq FROM numbered n JOIN days d ON d.day=n.day) INSERT INTO ${A}(order_id,day,seq,display_id) SELECT id,day,seq,${display('day','seq')} FROM assigned`;
const expected=new Map(orderPresentationSchema.map(q=>[/^CREATE (?:TABLE|TRIGGER) (\w+)/.exec(q)[1],q]));
// Atomic receipt INSERT fence: never report a tracking edit from a no-op
// generic Admin plan after a missing/altered trigger or side table.
export const orderPresentationSchemaFenceSQL="(SELECT count(*) FROM sqlite_master WHERE CASE name "+[...expected].map(()=>"WHEN ? THEN sql=?").join(" ")+" ELSE 0 END)="+expected.size+" AND (SELECT count(*) FROM sqlite_master WHERE (name GLOB 'bo_order_public_id_v1*' OR name GLOB 'bo_order_tracking_v1*') AND type IN('table','trigger'))="+expected.size;
export const orderPresentationSchemaFenceParams=[...expected].flat();
export const orderPresentationNamespaceSQL="SELECT name,sql FROM sqlite_master WHERE (name GLOB 'bo_order_public_id_v1*' OR name GLOB 'bo_order_tracking_v1*') AND type IN('table','trigger') ORDER BY name";
export async function orderPresentationSchemaReady(db){try{const rows=(await db.prepare(orderPresentationNamespaceSQL).all()).results;return rows.length===expected.size&&rows.every(r=>expected.get(r.name)===r.sql);}catch{return false;}}
export const defaultOrderPresentation=canonical=>({displayId:canonical,trackingNumber:'',trackingVersion:null,trackingReady:false});
function presentation(r){
 if(!r||!canonicalOrderId(r.id))return null;
 return {displayId:shortOrderId(r.display_id)?r.display_id:r.id,trackingNumber:validTrackingNumber(r.tracking_number)?r.tracking_number:'',trackingVersion:Number.isSafeInteger(r.version)&&r.version>=0?r.version:0,trackingReady:r.status!=='cancelled'};
}
// Call only after the shopper/admin's existing ownership authorization. This
// helper does not grant access or mint aliases on read; absence is safe.
export async function readOrderPresentations(db,ids,{verified=false}={}){
 const safe=[...new Set(Array.isArray(ids)?ids.filter(canonicalOrderId):[])].slice(0,150);
 const fallback=new Map(safe.map(id=>[id,defaultOrderPresentation(id)]));
 if(!safe.length)return fallback;
 try{
  if(!verified&&!await orderPresentationSchemaReady(db))return fallback;
  const rows=(await db.prepare(`SELECT r.id,a.display_id,t.tracking_number,coalesce(t.version,0) version,s.status FROM bo_receipts r JOIN bo_orders o ON o.id=r.id JOIN bo_order_state s ON s.id=r.id LEFT JOIN ${A} a ON a.order_id=r.id LEFT JOIN ${T} t ON t.order_id=r.id WHERE o.historical=0 AND r.id IN(SELECT value FROM json_each(?))`).bind(JSON.stringify(safe)).all()).results;
  for(const row of rows){const p=presentation(row);if(p&&fallback.has(row.id))fallback.set(row.id,p);}
 }catch{/* Missing/conflicted optional schema must not fail existing order read. */}
 return fallback;
}
export async function readOrderPresentation(db,id,options){return (await readOrderPresentations(db,[id],options)).get(id)??defaultOrderPresentation(id);}
export async function ensureOrderPresentation(db,id){
 // Called only after actual committed checkout/recovery. Do not propagate
 // allocator failure into the already successful sale or recovery receipt.
 if(!canonicalOrderId(id))return defaultOrderPresentation(id);
 try{
  if(!await orderPresentationSchemaReady(db))return defaultOrderPresentation(id);
  const old=await readOrderPresentation(db,id,{verified:true});if(old.displayId!==id)return old;
  await db.prepare(allocateOrderPublicIdSQL).bind(id).run();
  return readOrderPresentation(db,id,{verified:true});
 }catch{return defaultOrderPresentation(id);}
}
// A guessable alias is resolved exclusively inside the authenticated shopper's
// receipt set. No existence oracle, no new identity, no use as mutation key.
export async function resolveOwnedOrderId(db,uid,alias){
 if(!shortOrderId(alias)||typeof uid!=='string'||!uid||!await orderPresentationSchemaReady(db))return null;
 try{const row=await db.prepare(`SELECT r.id FROM ${A} a JOIN bo_receipts r ON r.id=a.order_id JOIN bo_orders o ON o.id=r.id WHERE a.display_id=? AND r.uid=? AND o.historical=0`).bind(alias,uid).first();return canonicalOrderId(row?.id)?row.id:null;}catch{return null;}
}

export async function verifyTrackingReceipt(db,intent,result){
 if(intent?.type!=='edit_order_tracking')return true;
 if(!result||result.orderId!==intent.orderId||result.trackingNumber!==intent.trackingNumber||result.trackingVersion!==intent.expectedTrackingVersion+1||!await orderPresentationSchemaReady(db))return false;
 const p=await readOrderPresentation(db,intent.orderId,{verified:true});
 return Number.isSafeInteger(p.trackingVersion)&&p.trackingVersion>=result.trackingVersion&&(p.trackingVersion>result.trackingVersion||p.trackingNumber===result.trackingNumber);
}
