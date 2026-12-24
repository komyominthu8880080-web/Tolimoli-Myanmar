// TEST-only promotion simulation. No real coupon, checkout, finance, wallet, stock or notification writes.
export const COUPON_SCOPE='qa-independent-coupon-ownership-v1';
const rehearsalScope='tolimoli-business-rehearsal-v1';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const qaReleaseSQL=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${rehearsalScope}')
 AND EXISTS(SELECT 1 FROM qa_init_progress WHERE step=3)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha
 WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0
 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;

const sampleValues=Object.freeze({'discount-500':500,'discount-1000':1000,'delivery-1500':1500});
export const RULES=Object.freeze({days:7,dayCap:5000,campaignCap:35000,maxDrawsDaily:20,maxAward:1500,minSubtotal:20000,validDays:7});
const DAY_MS=86400000, DAY_SHIFT=23400000;
const dayFor=now=>new Date(now+DAY_SHIFT).toISOString().slice(0,10);
const dayStart=now=>Math.floor((now+DAY_SHIFT)/DAY_MS)*DAY_MS-DAY_SHIFT;
const readySQL=`(${qaReleaseSQL}) AND (SELECT count(*) FROM qa_coupon_ownership_scope)=1 AND EXISTS(SELECT 1 FROM qa_coupon_ownership_scope WHERE singleton=1 AND marker='${COUPON_SCOPE}')`;
const schema=[
 ['qa_coupon_ownership_scope',`CREATE TABLE IF NOT EXISTS qa_coupon_ownership_scope(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='${COUPON_SCOPE}'))`],
 ['qa_coupon_ownership_config',`CREATE TABLE IF NOT EXISTS qa_coupon_ownership_config(singleton INTEGER PRIMARY KEY CHECK(singleton=1),enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),configured INTEGER NOT NULL CHECK(configured IN(0,1)),sample_kind TEXT CHECK(sample_kind IN('discount-500','discount-1000','delivery-1500')),start_ms INTEGER,version INTEGER NOT NULL CHECK(version>=1),updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL,owner_binding TEXT NOT NULL CHECK(length(owner_binding)=64),buyer_binding TEXT CHECK(buyer_binding IS NULL OR length(buyer_binding)=64),CHECK((configured=0 AND sample_kind IS NULL AND enabled=0) OR (configured=1 AND sample_kind IS NOT NULL)),CHECK(enabled=0 OR start_ms IS NOT NULL))`],
 ['qa_coupon_ownership_audit',`CREATE TABLE IF NOT EXISTS qa_coupon_ownership_audit(version INTEGER PRIMARY KEY,enabled INTEGER NOT NULL,configured INTEGER NOT NULL,sample_kind TEXT,start_ms INTEGER,at_ms INTEGER NOT NULL,owner_binding TEXT NOT NULL)`],
 ['qa_coupon_ownership_grants',`CREATE TABLE IF NOT EXISTS qa_coupon_ownership_grants(id TEXT PRIMARY KEY CHECK(length(id)=41 AND substr(id,1,9)='QACOUPON-'),owner_binding TEXT NOT NULL CHECK(length(owner_binding)=64),day TEXT NOT NULL,theme TEXT NOT NULL,reserved INTEGER NOT NULL,policy_version INTEGER NOT NULL,at_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL CHECK(expires_ms=at_ms+604800000),CHECK((theme='discount-500' AND reserved=500) OR (theme='discount-1000' AND reserved=1000) OR (theme='delivery-1500' AND reserved=1500)),UNIQUE(owner_binding,day))`],
 ['qa_coupon_ownership_receipts',`CREATE TABLE IF NOT EXISTS qa_coupon_ownership_receipts(order_id TEXT PRIMARY KEY CHECK(length(order_id)=40 AND substr(order_id,1,8)='QAORDER-'),grant_id TEXT NOT NULL UNIQUE REFERENCES qa_coupon_ownership_grants(id),actor_binding TEXT NOT NULL,subtotal INTEGER NOT NULL CHECK(subtotal BETWEEN 20000 AND 100000000),delivery_fee INTEGER NOT NULL CHECK(delivery_fee BETWEEN 0 AND 100000000),vip INTEGER NOT NULL CHECK(vip=0),other_coupon INTEGER NOT NULL CHECK(other_coupon=0),applied INTEGER NOT NULL CHECK(applied BETWEEN 1 AND 1500),total INTEGER NOT NULL CHECK(total=subtotal+delivery_fee-applied),at_ms INTEGER NOT NULL)`],
 ['qa_coupon_ownership_config_guard',`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_config_guard BEFORE UPDATE ON qa_coupon_ownership_config BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_coupon_scope_required') END;
 SELECT CASE WHEN NEW.buyer_binding IS NOT OLD.buyer_binding AND NOT (OLD.buyer_binding IS NULL AND NEW.buyer_binding IS NOT NULL AND NEW.version=OLD.version AND NEW.enabled=OLD.enabled AND NEW.configured=OLD.configured AND NEW.sample_kind IS OLD.sample_kind AND NEW.start_ms IS OLD.start_ms AND NEW.owner_binding=OLD.owner_binding AND NEW.updated_by=OLD.updated_by AND NEW.updated_at=OLD.updated_at AND EXISTS(SELECT 1 FROM qa_coupon_ownership_grants WHERE owner_binding=NEW.buyer_binding)) THEN RAISE(ABORT,'qa_coupon_binding_immutable') END;
 SELECT CASE WHEN NEW.buyer_binding IS OLD.buyer_binding AND (NEW.version<>OLD.version+1 OR length(NEW.updated_by)<>64 OR NEW.updated_by<>OLD.owner_binding OR NEW.owner_binding<>OLD.owner_binding OR (OLD.start_ms IS NOT NULL AND NEW.sample_kind IS NOT OLD.sample_kind) OR NEW.updated_at<OLD.updated_at OR NEW.configured<OLD.configured OR (OLD.start_ms IS NOT NULL AND NEW.start_ms IS NOT OLD.start_ms) OR (OLD.start_ms IS NULL AND NEW.start_ms IS NOT NULL AND (NEW.enabled<>1 OR NEW.start_ms<>CAST((NEW.updated_at+23400000)/86400000 AS INTEGER)*86400000-23400000)) OR (NEW.enabled=1 AND NEW.updated_at>=NEW.start_ms+604800000)) THEN RAISE(ABORT,'qa_coupon_config_invalid') END;
 END`],
 ['qa_coupon_ownership_config_audit',`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_config_audit AFTER UPDATE ON qa_coupon_ownership_config WHEN NEW.version<>OLD.version BEGIN
 INSERT INTO qa_coupon_ownership_audit VALUES(NEW.version,NEW.enabled,NEW.configured,NEW.sample_kind,NEW.start_ms,NEW.updated_at,NEW.updated_by); END`],
 ['qa_coupon_ownership_grant_guard',`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_grant_guard BEFORE INSERT ON qa_coupon_ownership_grants BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_coupon_scope_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_coupon_ownership_config WHERE singleton=1 AND enabled=1 AND configured=1 AND version=NEW.policy_version AND sample_kind=NEW.theme AND (buyer_binding IS NULL OR buyer_binding=NEW.owner_binding) AND NEW.at_ms>=start_ms AND NEW.at_ms<start_ms+604800000 AND NEW.at_ms>=updated_at) THEN RAISE(ABORT,'qa_coupon_off_or_changed') END;
 SELECT CASE WHEN NEW.day<>date((NEW.at_ms+23400000)/1000,'unixepoch') THEN RAISE(ABORT,'qa_coupon_invalid_day') END;
 SELECT CASE WHEN (SELECT count(*) FROM qa_coupon_ownership_grants WHERE day=NEW.day)>=20 OR (SELECT COALESCE(sum(reserved),0) FROM qa_coupon_ownership_grants WHERE day=NEW.day)+1500>5000 OR (SELECT COALESCE(sum(reserved),0) FROM qa_coupon_ownership_grants)+1500>35000 THEN RAISE(ABORT,'qa_coupon_demo_cap') END;
 END`],
 ['qa_coupon_ownership_bind_guard',`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_bind_guard AFTER INSERT ON qa_coupon_ownership_grants WHEN (SELECT buyer_binding FROM qa_coupon_ownership_config WHERE singleton=1) IS NULL BEGIN
 UPDATE qa_coupon_ownership_config SET buyer_binding=NEW.owner_binding WHERE singleton=1 AND buyer_binding IS NULL; END`],
 ['qa_coupon_ownership_receipt_guard',`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_receipt_guard BEFORE INSERT ON qa_coupon_ownership_receipts BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_coupon_scope_required') END;
 SELECT CASE WHEN typeof(NEW.subtotal)<>'integer' OR typeof(NEW.delivery_fee)<>'integer' OR typeof(NEW.applied)<>'integer' OR typeof(NEW.total)<>'integer' OR typeof(NEW.at_ms)<>'integer' OR NOT EXISTS(SELECT 1 FROM qa_coupon_ownership_grants WHERE id=NEW.grant_id AND owner_binding=NEW.actor_binding AND reserved>0 AND NEW.at_ms>=at_ms AND NEW.at_ms<expires_ms AND NEW.applied=CASE WHEN theme='delivery-1500' THEN min(NEW.delivery_fee,reserved) ELSE reserved END) THEN RAISE(ABORT,'qa_coupon_invalid_redemption') END;
 END`],
 ...['grants','receipts','audit'].flatMap(t=>['UPDATE','DELETE'].map(action=>[`qa_coupon_ownership_immutable_${t}_${action.toLowerCase()}`,`CREATE TRIGGER IF NOT EXISTS qa_coupon_ownership_immutable_${t}_${action.toLowerCase()} BEFORE ${action} ON qa_coupon_ownership_${t} BEGIN SELECT RAISE(ABORT,'qa_coupon_receipt_immutable'); END`])),
];
export const couponMigration=[...schema.map(([,sql])=>sql),
 `INSERT INTO qa_coupon_ownership_scope VALUES(1,CASE WHEN ${qaReleaseSQL} THEN '${COUPON_SCOPE}' ELSE 'blocked' END) ON CONFLICT(singleton) DO NOTHING`,
];
const normal=q=>String(q??'').replace(/^CREATE (TABLE|TRIGGER) IF NOT EXISTS /i,'CREATE $1 ').replace(/\s+/g,' ').replace(/;$/,'').trim();
const first=(db,q,...a)=>db.prepare(q).bind(...a).first(), run=(db,q,...a)=>db.prepare(q).bind(...a).run(),all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const ok=body=>({ok:true,status:200,testOnly:true,simulation:true,financialEffect:false,...body});
const no=(status,code)=>({ok:false,status,code,testOnly:true,simulation:true,financialEffect:false});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const salt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const token=x=>typeof x==='string'&&/^QACOUPON-[a-f0-9]{32}$/.test(x),operation=x=>typeof x==='string'&&/^QAORDER-[a-f0-9]{32}$/.test(x);
export function isCouponActor(a){return a?.scope===COUPON_SCOPE&&a.identityVerified===true&&['owner','shopper'].includes(a.role)&&/^[a-f0-9]{64}$/.test(a.binding??'');}
async function schemaState(db){const rows=await all(db,"SELECT name,sql FROM sqlite_master WHERE name GLOB 'qa_coupon_ownership_*'");if(rows.length===0)return 'missing';if(rows.length!==schema.length||schema.some(([name,sql])=>normal(rows.find(r=>r.name===name)?.sql)!==normal(sql)))return 'mismatch';return (await first(db,'SELECT marker FROM qa_coupon_ownership_scope WHERE singleton=1'))?.marker===COUPON_SCOPE&&(await first(db,'SELECT version FROM qa_coupon_ownership_config WHERE singleton=1'))?.version?'ready':'mismatch';}
const readBase='SELECT g.*,c.order_id,c.applied,c.total,c.subtotal,c.delivery_fee FROM qa_coupon_ownership_grants g LEFT JOIN qa_coupon_ownership_receipts c ON c.grant_id=g.id';
function view(r,now){return r?{id:r.id,day:r.day,theme:r.theme,simulatedValue:r.reserved,expiresAt:r.expires_ms,redeemable:false,simulation:true,consumedDemoOnly:r.order_id!=null,canSimulate:r.reserved>0&&r.order_id==null&&now<r.expires_ms,expired:now>=r.expires_ms,applied:r.applied??null,receipt:r.order_id?{orderId:r.order_id,appliedSimulated:r.applied,totalSimulated:r.total,subtotal:r.subtotal,deliveryFee:r.delivery_fee,financialEffect:false}:null}:null}
const receipt=r=>({orderId:r.order_id,grantId:r.grant_id,appliedSimulated:r.applied,totalSimulated:r.total,subtotal:r.subtotal,deliveryFee:r.delivery_fee,simulation:true,consumedDemoOnly:true,financialEffect:false});
export async function boundedCouponOwnership({db,origin:callerOrigin,mode,actor,command,now}){
 if(callerOrigin!==origin||mode!=='qa-independent-coupon-only'||!isCouponActor(actor)||!Number.isSafeInteger(now)||now<0)return no(403,'qa_coupon_identity_required');
 if(!db?.prepare||!db?.batch)return no(503,'qa_coupon_database_required');
 try{
  if((await first(db,'SELECT 1 ready WHERE '+qaReleaseSQL))?.ready!==1)return no(503,'qa_coupon_rehearsal_not_ready');
  const state=await schemaState(db);
  if(state==='mismatch')return no(409,'qa_coupon_schema_mismatch');
  if(command?.type==='migrate'){
   if(!exact(command,['type','ack'])||command.ack!=='TEST COUPON OWNERSHIP ONLY')return no(400,'qa_coupon_invalid_request');
   if(actor.role!=='owner')return no(403,'qa_coupon_owner_required');
   if(state==='ready'){const owner=await first(db,'SELECT owner_binding FROM qa_coupon_ownership_config WHERE singleton=1');return owner?.owner_binding===actor.binding?ok({initialized:true,replayed:true}):no(403,'qa_coupon_owner_required');}
   try{const result=await db.batch([...couponMigration.map(q=>db.prepare(q)),db.prepare("INSERT INTO qa_coupon_ownership_config VALUES(1,0,0,NULL,NULL,1,?, ?,?,NULL) ON CONFLICT(singleton) DO NOTHING").bind(now,actor.binding,actor.binding)]);if(!Array.isArray(result)||result.length!==couponMigration.length+1||result.some(x=>x?.success!==true))throw Error('unconfirmed');}catch{if(await schemaState(db)!=='ready')return no(503,'qa_coupon_migration_unconfirmed');}
   if(await schemaState(db)!=='ready')return no(503,'qa_coupon_migration_unconfirmed');
   return (await first(db,'SELECT owner_binding FROM qa_coupon_ownership_config WHERE singleton=1'))?.owner_binding===actor.binding?ok({initialized:true}):no(403,'qa_coupon_owner_required');
  }
  if(state==='missing'&&((command?.type==='owner_status'&&actor.role==='owner')||(command?.type==='status'&&actor.role==='shopper'))&&exact(command,['type']))return ok({initialized:false,enabled:false,configured:false,rules:RULES,grant:null});
  if(state==='missing'&&actor.role==='shopper'&&command?.type==='history'&&exact(command,['type']))return ok({rows:[]});
  if(state!=='ready')return no(503,'qa_coupon_initialize_required');
  const readConfig=()=>first(db,'SELECT * FROM qa_coupon_ownership_config WHERE singleton=1');
  const config=await readConfig(),day=dayFor(now);
  if(actor.role==='owner'&&actor.binding!==config.owner_binding)return no(403,'qa_coupon_owner_required');
  const stats=await first(db,'SELECT count(*) FILTER(WHERE day=?) todayCount,COALESCE(sum(reserved) FILTER(WHERE day=?),0) todayReserved,COALESCE(sum(reserved),0) totalReserved FROM qa_coupon_ownership_grants',day,day);
  const ended=config.start_ms!==null&&now>=config.start_ms+7*DAY_MS;
  const enabled=config.enabled===1&&config.configured===1&&!ended;
  const capacity=stats.todayCount<20&&stats.todayReserved+1500<=5000&&stats.totalReserved+1500<=35000;
  const redeemed=actor.role==='owner'?(await first(db,'SELECT count(*) n FROM qa_coupon_ownership_receipts'))?.n:null;
  const wrongBuyer=actor.role==='shopper'&&config.buyer_binding!==null&&config.buyer_binding!==actor.binding;
  const overview={initialized:true,configured:config.configured===1,enabled:enabled&&!wrongBuyer,rawEnabled:config.enabled===1,sampleKind:config.sample_kind,ended,canDraw:enabled&&capacity&&!wrongBuyer,capacity,day,startAt:config.start_ms,endAt:config.start_ms===null?null:config.start_ms+7*DAY_MS,...stats,rules:RULES};
  if(command?.type==='owner_status'&&exact(command,['type']))return actor.role==='owner'?ok({...overview,redeemed,version:config.version}):no(403,'qa_coupon_owner_required');
  if(command?.type==='owner_config'||command?.type==='owner_toggle'){
   if(actor.role!=='owner')return no(403,'qa_coupon_owner_required');
   const setup=command.type==='owner_config';
   if(setup?(!exact(command,['type','expectedVersion','sampleKind'])||!Object.hasOwn(sampleValues,command.sampleKind)):(!exact(command,['type','expectedVersion','enabled'])||typeof command.enabled!=='boolean'))return no(400,'qa_coupon_invalid_config');
   if(setup&&config.start_ms!==null)return no(409,'qa_coupon_sample_locked');
   if(command.expectedVersion!==config.version)return no(409,'qa_coupon_configuration_changed');
   if(!setup&&command.enabled&&!config.configured)return no(409,'qa_coupon_configure_first');
   if(!setup&&command.enabled&&ended)return no(409,'qa_coupon_ended');
   const newEnabled=setup?config.enabled:Number(command.enabled),start=config.start_ms??(newEnabled?dayStart(now):null);
   const r=await first(db,'UPDATE qa_coupon_ownership_config SET enabled=?,configured=?,sample_kind=?,start_ms=?,version=version+1,updated_at=?,updated_by=? WHERE singleton=1 AND version=? RETURNING version',newEnabled,setup?1:config.configured,setup?command.sampleKind:config.sample_kind,start,now,actor.binding,config.version);
   return r?ok({updated:true,version:r.version}):no(409,'qa_coupon_configuration_changed');
  }
  if(actor.role!=='shopper')return no(403,'qa_coupon_shopper_required');
  const lookup=()=>first(db,readBase+' WHERE g.owner_binding=? AND g.day=?',actor.binding,day);
  if(command?.type==='status'&&exact(command,['type']))return ok({...overview,grant:view(await lookup(),now)});
  if(command?.type==='history'&&exact(command,['type']))return ok({rows:(await all(db,readBase+' WHERE g.owner_binding=? ORDER BY g.day DESC LIMIT 30',actor.binding)).map(r=>view(r,now))});
  if(wrongBuyer)return no(404,'qa_coupon_owned_grant_required');
  if(command?.type==='claim'&&exact(command,['type'])){
   const previous=await lookup();if(previous)return ok({grant:view(previous,now),replayed:true});
   if(ended)return no(409,'qa_coupon_ended');
   if(!enabled)return no(409,'qa_coupon_off');
   if(!capacity)return no(409,'qa_coupon_demo_cap');
   const theme=config.sample_kind,value=sampleValues[theme];if(!value)return no(409,'qa_coupon_configure_first');
   try{const r=await run(db,'INSERT INTO qa_coupon_ownership_grants VALUES(?,?,?,?,?,?,?,?)','QACOUPON-'+salt(),actor.binding,day,theme,value,config.version,now,now+7*DAY_MS);if(r?.success!==true)throw Error('unconfirmed');const saved=await lookup();return saved?ok({grant:view(saved,now),replayed:false}):no(503,'qa_coupon_draw_unconfirmed');}
   catch(e){const saved=await lookup();if(saved)return ok({grant:view(saved,now),replayed:true});if(/qa_coupon_demo_cap/.test(String(e?.message)))return no(409,'qa_coupon_demo_cap');const fresh=await readConfig();return fresh.buyer_binding!==null&&fresh.buyer_binding!==actor.binding?no(404,'qa_coupon_owned_grant_required'):no(409,fresh.enabled!==1?'qa_coupon_off':'qa_coupon_draw_unconfirmed');}
  }
  if(command?.type==='checkout'&&exact(command,['type','grantId','orderId','subtotal','deliveryFee','vip','otherCoupon','expectedTotal'])&&token(command.grantId)&&operation(command.orderId)){
   const {subtotal,deliveryFee,vip,otherCoupon,expectedTotal}=command;
   if(!Number.isSafeInteger(subtotal)||subtotal<20000||subtotal>100000000||!Number.isSafeInteger(deliveryFee)||deliveryFee<0||deliveryFee>100000000||vip!==false||otherCoupon!==false||!Number.isSafeInteger(expectedTotal)||expectedTotal<0||expectedTotal>200000000)return no(400,'qa_coupon_redemption_rules');
   const byOp=()=>first(db,'SELECT * FROM qa_coupon_ownership_receipts WHERE order_id=?',command.orderId);
   const replay=r=>r.actor_binding!==actor.binding?no(404,'qa_coupon_receipt_unavailable'):r.grant_id===command.grantId&&r.subtotal===subtotal&&r.delivery_fee===deliveryFee&&r.total===expectedTotal?ok({receipt:receipt(r),replayed:true}):no(409,'qa_coupon_operation_reused');
   const existing=await byOp();if(existing)return replay(existing);
   const owned=await first(db,'SELECT * FROM qa_coupon_ownership_grants WHERE id=? AND owner_binding=?',command.grantId,actor.binding);
   if(!owned)return no(404,'qa_coupon_owned_grant_required');
   if(owned.expires_ms<=now)return no(409,'qa_coupon_expired');
   const applied=owned.theme==='delivery-1500'?Math.min(deliveryFee,owned.reserved):owned.reserved;
   if(applied<=0)return no(409,'qa_coupon_no_reward');
   if(subtotal+deliveryFee-applied!==expectedTotal)return no(409,'qa_coupon_quote_changed');
   try{const r=await run(db,'INSERT INTO qa_coupon_ownership_receipts VALUES(?,?,?,?,?,?,?,?,?,?)',command.orderId,command.grantId,actor.binding,subtotal,deliveryFee,0,0,applied,expectedTotal,now);if(r?.success!==true)throw Error('unconfirmed');return ok({receipt:receipt(await byOp()),replayed:false});}
   catch{const saved=await byOp();if(saved)return replay(saved);if(await first(db,'SELECT 1 AS used FROM qa_coupon_ownership_receipts WHERE grant_id=? AND actor_binding=?',command.grantId,actor.binding))return no(409,'qa_coupon_already_used');return no(409,'qa_coupon_checkout_unconfirmed');}
  }
  if(command?.type==='recover'&&exact(command,['type','orderId'])&&operation(command.orderId)){
   const row=await first(db,'SELECT * FROM qa_coupon_ownership_receipts WHERE order_id=? AND actor_binding=?',command.orderId,actor.binding);
   return row?ok({receipt:receipt(row),replayed:true}):no(404,'qa_coupon_receipt_unavailable');
  }
  return no(400,'qa_coupon_invalid_request');
 }catch{return no(503,'qa_coupon_unconfirmed');}
}
