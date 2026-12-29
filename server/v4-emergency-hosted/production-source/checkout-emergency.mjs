// TEST-ONLY candidate; no automatic schema installation or production enablement.
import {BUSINESS_SCOPE,assertActor,releaseActive} from './release-gate.mjs';
const P='bo_checkout_emergency_v1',O=P+'_ops';
const active=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const fail=(status,code)=>({ok:false,status,code});
const success=(v)=>({ok:true,status:200,...v});
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const op=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
const ver=x=>Number.isSafeInteger(x)&&x>=0&&x<1000000000;
export const emergencyReceiptGuard=`CREATE TRIGGER ${P}_receipt_guard BEFORE INSERT ON bo_receipts BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_stock_opening_mode m JOIN ${P} s ON s.singleton=1 AND s.owner_uid=m.owner_uid WHERE m.singleton=1 AND m.checkout_enabled=1 AND s.paused=0) THEN RAISE(ABORT,'checkout_emergency_paused') END; END`;
export const emergencySchema=[
 `CREATE TABLE ${P}(singleton INTEGER PRIMARY KEY CHECK(singleton=1),owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),paused INTEGER NOT NULL CHECK(paused IN(0,1)),version INTEGER NOT NULL CHECK(typeof(version)='integer' AND version BETWEEN 0 AND 1000000000),last_op TEXT)`,
 `CREATE TABLE ${O}(id TEXT PRIMARY KEY,owner_uid TEXT NOT NULL,expected_version INTEGER NOT NULL CHECK(typeof(expected_version)='integer' AND expected_version BETWEEN 0 AND 999999999),paused INTEGER NOT NULL CHECK(paused IN(0,1)),at_ms INTEGER NOT NULL CHECK(typeof(at_ms)='integer' AND at_ms>0),UNIQUE(expected_version))`,
 `CREATE TRIGGER ${P}_initial_guard BEFORE INSERT ON ${P} BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM ${P}) OR NEW.paused<>1 OR NEW.version<>0 OR NEW.last_op IS NOT NULL OR NOT EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0 AND owner_uid=NEW.owner_uid) OR NOT (${active}) THEN RAISE(ABORT,'emergency_install_not_confirmed') END; END`,
 `CREATE TRIGGER ${P}_state_update BEFORE UPDATE ON ${P} BEGIN SELECT CASE WHEN NEW.singleton<>OLD.singleton OR NEW.owner_uid<>OLD.owner_uid OR NEW.version<>OLD.version+1 OR NEW.paused=OLD.paused OR NEW.last_op IS NULL OR NOT EXISTS(SELECT 1 FROM ${O} o WHERE o.id=NEW.last_op AND o.owner_uid=OLD.owner_uid AND o.expected_version=OLD.version AND o.paused=NEW.paused) THEN RAISE(ABORT,'emergency_state_unconfirmed') END; END`,
 `CREATE TRIGGER ${P}_state_delete BEFORE DELETE ON ${P} BEGIN SELECT RAISE(ABORT,'immutable_emergency_state'); END`,
 `CREATE TRIGGER ${P}_op_guard BEFORE INSERT ON ${O} BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM ${O} WHERE id=NEW.id) OR NOT EXISTS(SELECT 1 FROM ${P} s WHERE s.singleton=1 AND s.owner_uid=NEW.owner_uid AND s.version=NEW.expected_version AND s.paused<>NEW.paused) OR NOT (${active}) OR (NEW.paused=0 AND NOT EXISTS(SELECT 1 FROM bo_stock_opening_mode m WHERE m.singleton=1 AND m.checkout_enabled=1 AND m.owner_uid=NEW.owner_uid)) THEN RAISE(ABORT,'emergency_command_unconfirmed') END; END`,
 `CREATE TRIGGER ${P}_op_apply AFTER INSERT ON ${O} BEGIN UPDATE ${P} SET paused=NEW.paused,version=version+1,last_op=NEW.id WHERE singleton=1 AND version=NEW.expected_version AND owner_uid=NEW.owner_uid; SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'emergency_command_unconfirmed') END; END`,
 `CREATE TRIGGER ${P}_op_no_update BEFORE UPDATE ON ${O} BEGIN SELECT RAISE(ABORT,'immutable_emergency_receipt'); END`,
 `CREATE TRIGGER ${P}_op_no_delete BEFORE DELETE ON ${O} BEGIN SELECT RAISE(ABORT,'immutable_emergency_receipt'); END`,
 emergencyReceiptGuard
];
export const emergencyInitialInsert=`INSERT INTO ${P}(singleton,owner_uid,paused,version,last_op) VALUES(1,(SELECT owner_uid FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0),1,0,NULL)`;
const namespace=new Map(emergencySchema.map(q=>[/^CREATE (?:TABLE|TRIGGER) (\w+)/.exec(q)[1],q]));
export async function emergencySchemaReady(db){
 try{const rows=(await db.prepare("SELECT name,sql FROM sqlite_master WHERE name GLOB 'bo_checkout_emergency_v1*' AND type IN('table','trigger') ORDER BY name").all()).results;return rows.length===namespace.size&&rows.every(x=>namespace.get(x.name)===x.sql);}catch{return false}
}
export async function emergencyCheckoutStatus(db){
 try{
  // Exact receipt guard required. The separately reviewed installer verifies all ten objects.
  const r=await db.prepare(`SELECT s.paused,s.version,m.checkout_enabled physicalActivated, EXISTS(SELECT 1 FROM sqlite_master WHERE name='${P}_receipt_guard' AND type='trigger' AND sql=?) guard FROM ${P} s JOIN bo_stock_opening_mode m ON m.singleton=1 AND m.owner_uid=s.owner_uid WHERE s.singleton=1`).bind(emergencyReceiptGuard).first();
  if(!r||![0,1].includes(r.paused)||![0,1].includes(r.physicalActivated)||r.guard!==1||!ver(r.version))return {ready:false,checkoutEnabled:false};
  return {ready:true,paused:r.paused===1,version:r.version,physicalActivated:r.physicalActivated===1,checkoutEnabled:r.physicalActivated===1&&r.paused===0};
 }catch{return {ready:false,checkoutEnabled:false}}
}
export async function emergencyCheckoutEnabled(db){
 try{const r=await db.prepare(`SELECT 1 enabled FROM ${P} s JOIN bo_stock_opening_mode m ON m.singleton=1 AND m.owner_uid=s.owner_uid WHERE s.singleton=1 AND s.paused=0 AND m.checkout_enabled=1 AND EXISTS(SELECT 1 FROM sqlite_master WHERE name='${P}_receipt_guard' AND type='trigger' AND sql=?)`).bind(emergencyReceiptGuard).first();return r?.enabled===1;}catch{return false}
}
export async function emergencyCheckoutControl({db,actor,command:c,now=Date.now()}){
 if(!assertActor(actor,'owner'))return fail(403,'owner_required');
 if(!await releaseActive(db))return fail(503,'release_not_active');
 if(c?.type==='checkout_emergency_status'&&exact(c,['type'])){
  if(!await emergencySchemaReady(db))return fail(503,'checkout_emergency_schema_unconfirmed');
  const v=await emergencyCheckoutStatus(db);return v.ready?success(v):fail(503,'checkout_emergency_unconfirmed');
 }
 const readback=c?.type==='checkout_emergency_recover';
 if(!exact(c,['type','id','expectedVersion','paused',...(readback?[]:['confirm'])])||(!readback&&c.type!=='checkout_emergency_set')||!op(c.id)||!ver(c.expectedVersion)||typeof c.paused!=='boolean'||(!readback&&c.confirm!==true)||!Number.isSafeInteger(now)||now<=0)return fail(400,'checkout_emergency_confirmation_required');
 if(!await emergencySchemaReady(db))return fail(503,'checkout_emergency_schema_unconfirmed');
 const prior=()=>db.prepare(`SELECT id,owner_uid,expected_version,paused FROM ${O} WHERE id=?`).bind(c.id).first();
 const recovery=async(row,replayed)=>{
  if(!row)return fail(503,'checkout_emergency_unconfirmed');
  if(row.owner_uid!==actor.uid||row.paused!==Number(c.paused)||row.expected_version!==c.expectedVersion)return fail(409,'checkout_emergency_id_reused');
  const state=await emergencyCheckoutStatus(db);
  if(!state.ready||state.version<row.expected_version+1)return fail(503,'checkout_emergency_unconfirmed');
  return success({id:row.id,appliedVersion:row.expected_version+1,appliedPaused:row.paused===1,replayed,...state});
 };
 try{
  const r=await prior();if(r)return recovery(r,true);if(readback)return fail(404,'checkout_emergency_operation_not_found');
  const v=await emergencyCheckoutStatus(db);if(!v.ready)return fail(503,'checkout_emergency_unconfirmed');
  if(v.version!==c.expectedVersion||v.paused===c.paused||(!c.paused&&!v.physicalActivated))return fail(409,'checkout_emergency_version_or_recount_changed');
  try{const w=await db.prepare(`INSERT INTO ${O}(id,owner_uid,expected_version,paused,at_ms) VALUES(?,?,?,?,?)`).bind(c.id,actor.uid,c.expectedVersion,Number(c.paused),now).run();
   if(w?.success!==true)return fail(503,'checkout_emergency_unconfirmed');
  }catch(e){const persisted=await prior();if(persisted)return recovery(persisted,true);return fail(409,'checkout_emergency_write_not_confirmed')}
  return recovery(await prior(),false);
 }catch{return fail(503,'checkout_emergency_unconfirmed')}
}

