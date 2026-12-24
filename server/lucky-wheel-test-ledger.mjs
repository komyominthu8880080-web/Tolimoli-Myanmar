// TEST-only promotion simulation. No real coupon, checkout, finance, wallet, stock or notification writes.
export const WHEEL_SCOPE='qa-campaign-wheel-v2';
const rehearsalScope='tolimoli-business-rehearsal-v1';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const qaReleaseSQL=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${rehearsalScope}')
 AND EXISTS(SELECT 1 FROM qa_init_progress WHERE step=3)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha
 WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0
 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;

export const RULES=Object.freeze({days:7,dayCap:5000,campaignCap:35000,maxDrawsDaily:20,maxAward:1500,minSubtotal:20000,validDays:7});
const DAY_MS=86400000, DAY_SHIFT=23400000;
const dayFor=now=>new Date(now+DAY_SHIFT).toISOString().slice(0,10);
const dayStart=now=>Math.floor((now+DAY_SHIFT)/DAY_MS)*DAY_MS-DAY_SHIFT;
const readySQL=`(${qaReleaseSQL}) AND (SELECT count(*) FROM qa_campaign_wheel_scope)=1 AND EXISTS(SELECT 1 FROM qa_campaign_wheel_scope WHERE singleton=1 AND marker='${WHEEL_SCOPE}')`;
const schema=[
 ['qa_campaign_wheel_scope',`CREATE TABLE IF NOT EXISTS qa_campaign_wheel_scope(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='${WHEEL_SCOPE}'))`],
 ['qa_campaign_wheel_config',`CREATE TABLE IF NOT EXISTS qa_campaign_wheel_config(singleton INTEGER PRIMARY KEY CHECK(singleton=1),enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),configured INTEGER NOT NULL CHECK(configured IN(0,1)),start_ms INTEGER,version INTEGER NOT NULL CHECK(version>=1),updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL,CHECK(enabled=0 OR (configured=1 AND start_ms IS NOT NULL)))`],
 ['qa_campaign_wheel_audit',`CREATE TABLE IF NOT EXISTS qa_campaign_wheel_audit(version INTEGER PRIMARY KEY,enabled INTEGER NOT NULL,configured INTEGER NOT NULL,start_ms INTEGER,at_ms INTEGER NOT NULL,owner_binding TEXT NOT NULL)`],
 ['qa_campaign_wheel_grants',`CREATE TABLE IF NOT EXISTS qa_campaign_wheel_grants(id TEXT PRIMARY KEY,owner_binding TEXT NOT NULL CHECK(length(owner_binding)=64),day TEXT NOT NULL,theme TEXT NOT NULL,reserved INTEGER NOT NULL,policy_version INTEGER NOT NULL,at_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL CHECK(expires_ms=at_ms+604800000),CHECK((theme='none' AND reserved=0) OR (theme='discount-500' AND reserved=500) OR (theme='discount-1000' AND reserved=1000) OR (theme='delivery-1500' AND reserved=1500)),UNIQUE(owner_binding,day))`],
 ['qa_campaign_wheel_consumed',`CREATE TABLE IF NOT EXISTS qa_campaign_wheel_consumed(operation_id TEXT PRIMARY KEY,grant_id TEXT NOT NULL UNIQUE REFERENCES qa_campaign_wheel_grants(id),actor_binding TEXT NOT NULL,subtotal INTEGER NOT NULL CHECK(subtotal BETWEEN 20000 AND 100000000),delivery_fee INTEGER NOT NULL CHECK(delivery_fee BETWEEN 0 AND 100000000),vip INTEGER NOT NULL CHECK(vip=0),other_coupon INTEGER NOT NULL CHECK(other_coupon=0),applied INTEGER NOT NULL CHECK(applied BETWEEN 1 AND 1500),at_ms INTEGER NOT NULL)`],
 ['qa_campaign_wheel_config_guard',`CREATE TRIGGER IF NOT EXISTS qa_campaign_wheel_config_guard BEFORE UPDATE ON qa_campaign_wheel_config BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NEW.version<>OLD.version+1 OR length(NEW.updated_by)<>64 OR NEW.updated_at<OLD.updated_at OR NEW.configured<OLD.configured OR (OLD.start_ms IS NOT NULL AND NEW.start_ms IS NOT OLD.start_ms) OR (OLD.start_ms IS NULL AND NEW.start_ms IS NOT NULL AND (NEW.enabled<>1 OR NEW.start_ms<>CAST((NEW.updated_at+23400000)/86400000 AS INTEGER)*86400000-23400000)) OR (NEW.enabled=1 AND NEW.updated_at>=NEW.start_ms+604800000) THEN RAISE(ABORT,'qa_wheel_config_invalid') END;
 END`],
 ['qa_campaign_wheel_config_audit',`CREATE TRIGGER IF NOT EXISTS qa_campaign_wheel_config_audit AFTER UPDATE ON qa_campaign_wheel_config BEGIN
 INSERT INTO qa_campaign_wheel_audit VALUES(NEW.version,NEW.enabled,NEW.configured,NEW.start_ms,NEW.updated_at,NEW.updated_by); END`],
 ['qa_campaign_wheel_grant_guard',`CREATE TRIGGER IF NOT EXISTS qa_campaign_wheel_grant_guard BEFORE INSERT ON qa_campaign_wheel_grants BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_campaign_wheel_config WHERE singleton=1 AND enabled=1 AND configured=1 AND version=NEW.policy_version AND NEW.at_ms>=start_ms AND NEW.at_ms<start_ms+604800000 AND NEW.at_ms>=updated_at) THEN RAISE(ABORT,'qa_wheel_off_or_changed') END;
 SELECT CASE WHEN NEW.day<>date((NEW.at_ms+23400000)/1000,'unixepoch') THEN RAISE(ABORT,'qa_wheel_invalid_day') END;
 SELECT CASE WHEN (SELECT count(*) FROM qa_campaign_wheel_grants WHERE day=NEW.day)>=20 OR (SELECT COALESCE(sum(reserved),0) FROM qa_campaign_wheel_grants WHERE day=NEW.day)+1500>5000 OR (SELECT COALESCE(sum(reserved),0) FROM qa_campaign_wheel_grants)+1500>35000 THEN RAISE(ABORT,'qa_wheel_demo_cap') END;
 END`],
 ['qa_campaign_wheel_consume_guard',`CREATE TRIGGER IF NOT EXISTS qa_campaign_wheel_consume_guard BEFORE INSERT ON qa_campaign_wheel_consumed BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_campaign_wheel_grants WHERE id=NEW.grant_id AND owner_binding=NEW.actor_binding AND reserved>0 AND NEW.at_ms>=at_ms AND NEW.at_ms<expires_ms AND NEW.applied=CASE WHEN theme='delivery-1500' THEN min(NEW.delivery_fee,reserved) ELSE reserved END) THEN RAISE(ABORT,'qa_wheel_invalid_redemption') END;
 END`],
 ...['grants','consumed','audit'].flatMap(t=>['UPDATE','DELETE'].map(action=>[`qa_campaign_wheel_immutable_${t}_${action.toLowerCase()}`,`CREATE TRIGGER IF NOT EXISTS qa_campaign_wheel_immutable_${t}_${action.toLowerCase()} BEFORE ${action} ON qa_campaign_wheel_${t} BEGIN SELECT RAISE(ABORT,'qa_wheel_receipt_immutable'); END`])),
];
export const wheelMigration=[...schema.map(([,sql])=>sql),
 `INSERT INTO qa_campaign_wheel_scope VALUES(1,CASE WHEN ${qaReleaseSQL} THEN '${WHEEL_SCOPE}' ELSE 'blocked' END) ON CONFLICT(singleton) DO NOTHING`,
 "INSERT INTO qa_campaign_wheel_config VALUES(1,0,0,NULL,1,0,'') ON CONFLICT(singleton) DO NOTHING"];
const normal=q=>String(q??'').replace(/^CREATE (TABLE|TRIGGER) IF NOT EXISTS /i,'CREATE $1 ').replace(/\s+/g,' ').replace(/;$/,'').trim();
const first=(db,q,...a)=>db.prepare(q).bind(...a).first(), run=(db,q,...a)=>db.prepare(q).bind(...a).run(),all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const ok=body=>({ok:true,status:200,testOnly:true,simulation:true,financialEffect:false,...body});
const no=(status,code)=>({ok:false,status,code,testOnly:true,simulation:true,financialEffect:false});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const salt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const token=x=>typeof x==='string'&&/^QAWHEEL-[a-f0-9]{32}$/.test(x),operation=x=>typeof x==='string'&&/^QAWOP-[a-f0-9]{32}$/.test(x);
export function isWheelActor(a){return a?.scope===WHEEL_SCOPE&&a.identityVerified===true&&['owner','shopper'].includes(a.role)&&/^[a-f0-9]{64}$/.test(a.binding??'');}
async function schemaState(db){const rows=await all(db,"SELECT name,sql FROM sqlite_master WHERE name GLOB 'qa_campaign_wheel_*'");if(rows.length===0)return 'missing';if(rows.length!==schema.length||schema.some(([name,sql])=>normal(rows.find(r=>r.name===name)?.sql)!==normal(sql)))return 'mismatch';return (await first(db,'SELECT marker FROM qa_campaign_wheel_scope WHERE singleton=1'))?.marker===WHEEL_SCOPE&&(await first(db,'SELECT version FROM qa_campaign_wheel_config WHERE singleton=1'))?.version?'ready':'mismatch';}
const readBase='SELECT g.*,c.operation_id,c.applied FROM qa_campaign_wheel_grants g LEFT JOIN qa_campaign_wheel_consumed c ON c.grant_id=g.id';
function view(r,now){return r?{id:r.id,day:r.day,theme:r.theme,simulatedValue:r.reserved,expiresAt:r.expires_ms,redeemable:false,simulation:true,consumedDemoOnly:r.operation_id!=null,canSimulate:r.reserved>0&&r.operation_id==null&&now<r.expires_ms,expired:now>=r.expires_ms,applied:r.applied??null}:null}
const receipt=r=>({operationId:r.operation_id,grantId:r.grant_id,appliedSimulated:r.applied,simulation:true,consumedDemoOnly:true,financialEffect:false});
function pick(randomByte){let n;do{n=randomByte();if(!Number.isInteger(n)||n<0||n>255)throw Error('qa_wheel_random_failed');}while(n>=200);const i=n%100;return i<40?['none',0]:i<70?['discount-500',500]:i<90?['discount-1000',1000]:['delivery-1500',1500];}
const rand=()=>crypto.getRandomValues(new Uint8Array(1))[0];
export async function boundedQaWheel({db,origin:callerOrigin,mode,actor,command,now,randomByte=rand}){
 if(callerOrigin!==origin||mode!=='qa-lucky-wheel-only'||!isWheelActor(actor)||!Number.isSafeInteger(now)||now<0)return no(403,'qa_wheel_identity_required');
 if(!db?.prepare||!db?.batch)return no(503,'qa_wheel_database_required');
 try{
  if((await first(db,'SELECT 1 ready WHERE '+qaReleaseSQL))?.ready!==1)return no(503,'qa_wheel_rehearsal_not_ready');
  const state=await schemaState(db);
  if(state==='mismatch')return no(409,'qa_wheel_schema_mismatch');
  if(command?.type==='migrate'&&exact(command,['type'])){
   if(actor.role!=='owner')return no(403,'qa_wheel_owner_required');
   if(state==='ready')return ok({initialized:true,replayed:true});
   try{const result=await db.batch(wheelMigration.map(q=>db.prepare(q)));if(!Array.isArray(result)||result.length!==wheelMigration.length||result.some(x=>x?.success!==true))throw Error('unconfirmed');}catch{if(await schemaState(db)!=='ready')return no(503,'qa_wheel_migration_unconfirmed');}
   return await schemaState(db)==='ready'?ok({initialized:true}):no(503,'qa_wheel_migration_unconfirmed');
  }
  if(command?.type==='owner_status'&&exact(command,['type'])&&actor.role==='owner'&&state==='missing')return ok({initialized:false,enabled:false,configured:false,rules:RULES});
  if(state!=='ready')return no(503,'qa_wheel_initialize_required');
  const readConfig=()=>first(db,'SELECT * FROM qa_campaign_wheel_config WHERE singleton=1');
  const config=await readConfig(),day=dayFor(now);
  const stats=await first(db,'SELECT count(*) FILTER(WHERE day=?) todayCount,COALESCE(sum(reserved) FILTER(WHERE day=?),0) todayReserved,COALESCE(sum(reserved),0) totalReserved FROM qa_campaign_wheel_grants',day,day);
  const ended=config.start_ms!==null&&now>=config.start_ms+7*DAY_MS;
  const enabled=config.enabled===1&&config.configured===1&&!ended;
  const capacity=stats.todayCount<20&&stats.todayReserved+1500<=5000&&stats.totalReserved+1500<=35000;
  const overview={initialized:true,configured:config.configured===1,enabled,rawEnabled:config.enabled===1,ended,canDraw:enabled&&capacity,capacity,day,startAt:config.start_ms,endAt:config.start_ms===null?null:config.start_ms+7*DAY_MS,...stats,rules:RULES};
  if(command?.type==='owner_status'&&exact(command,['type']))return actor.role==='owner'?ok({...overview,version:config.version}):no(403,'qa_wheel_owner_required');
  if(command?.type==='owner_config'||command?.type==='owner_toggle'){
   if(actor.role!=='owner')return no(403,'qa_wheel_owner_required');
   const setup=command.type==='owner_config';
   if(setup?!exact(command,['type','expectedVersion']):(!exact(command,['type','expectedVersion','enabled'])||typeof command.enabled!=='boolean'))return no(400,'qa_wheel_invalid_config');
   if(command.expectedVersion!==config.version)return no(409,'qa_wheel_configuration_changed');
   if(!setup&&command.enabled&&!config.configured)return no(409,'qa_wheel_configure_first');
   if(!setup&&command.enabled&&ended)return no(409,'qa_wheel_ended');
   const newEnabled=setup?config.enabled:Number(command.enabled),start=config.start_ms??(newEnabled?dayStart(now):null);
   const r=await first(db,'UPDATE qa_campaign_wheel_config SET enabled=?,configured=?,start_ms=?,version=version+1,updated_at=?,updated_by=? WHERE singleton=1 AND version=? RETURNING version',newEnabled,setup?1:config.configured,start,now,actor.binding,config.version);
   return r?ok({updated:true,version:r.version}):no(409,'qa_wheel_configuration_changed');
  }
  if(actor.role!=='shopper')return no(403,'qa_wheel_shopper_required');
  const lookup=()=>first(db,readBase+' WHERE g.owner_binding=? AND g.day=?',actor.binding,day);
  if(command?.type==='status'&&exact(command,['type']))return ok({...overview,grant:view(await lookup(),now)});
  if(command?.type==='history'&&exact(command,['type']))return ok({rows:(await all(db,readBase+' WHERE g.owner_binding=? ORDER BY g.day DESC LIMIT 30',actor.binding)).map(r=>view(r,now))});
  if(command?.type==='draw'&&exact(command,['type'])){
   const previous=await lookup();if(previous)return ok({grant:view(previous,now),replayed:true});
   if(ended)return no(409,'qa_wheel_ended');
   if(!enabled)return no(409,'qa_wheel_off');
   if(!capacity)return no(409,'qa_wheel_demo_cap');
   const [theme,value]=pick(randomByte);
   try{const r=await run(db,'INSERT INTO qa_campaign_wheel_grants VALUES(?,?,?,?,?,?,?,?)','QAWHEEL-'+salt(),actor.binding,day,theme,value,config.version,now,now+7*DAY_MS);if(r?.success!==true)throw Error('unconfirmed');const saved=await lookup();return saved?ok({grant:view(saved,now),replayed:false}):no(503,'qa_wheel_draw_unconfirmed');}
   catch(e){const saved=await lookup();if(saved)return ok({grant:view(saved,now),replayed:true});if(/qa_wheel_demo_cap/.test(String(e?.message)))return no(409,'qa_wheel_demo_cap');const fresh=await readConfig();return no(409,fresh.enabled!==1?'qa_wheel_off':'qa_wheel_draw_unconfirmed');}
  }
  if(command?.type==='redeem'&&exact(command,['type','grantId','operationId','subtotal','deliveryFee','vip','otherCoupon'])&&token(command.grantId)&&operation(command.operationId)){
   const {subtotal,deliveryFee,vip,otherCoupon}=command;
   if(!Number.isSafeInteger(subtotal)||subtotal<20000||subtotal>100000000||!Number.isSafeInteger(deliveryFee)||deliveryFee<0||deliveryFee>100000000||vip!==false||otherCoupon!==false)return no(400,'qa_wheel_redemption_rules');
   const byOp=()=>first(db,'SELECT * FROM qa_campaign_wheel_consumed WHERE operation_id=?',command.operationId);
   const replay=r=>r.actor_binding===actor.binding&&r.grant_id===command.grantId&&r.subtotal===subtotal&&r.delivery_fee===deliveryFee?ok({receipt:receipt(r),replayed:true}):no(409,'qa_wheel_operation_reused');
   const existing=await byOp();if(existing)return replay(existing);
   const owned=await first(db,'SELECT * FROM qa_campaign_wheel_grants WHERE id=? AND owner_binding=?',command.grantId,actor.binding);
   if(!owned)return no(404,'qa_wheel_owned_grant_required');
   if(owned.expires_ms<=now)return no(409,'qa_wheel_expired');
   const applied=owned.theme==='delivery-1500'?Math.min(deliveryFee,owned.reserved):owned.reserved;
   if(applied<=0)return no(409,'qa_wheel_no_reward');
   try{const r=await run(db,'INSERT INTO qa_campaign_wheel_consumed VALUES(?,?,?,?,?,?,?,?,?)',command.operationId,command.grantId,actor.binding,subtotal,deliveryFee,0,0,applied,now);if(r?.success!==true)throw Error('unconfirmed');return ok({receipt:receipt(await byOp()),replayed:false});}
   catch{const saved=await byOp();if(saved)return replay(saved);if(await first(db,'SELECT 1 AS used FROM qa_campaign_wheel_consumed WHERE grant_id=? AND actor_binding=?',command.grantId,actor.binding))return no(409,'qa_wheel_demo_already_consumed');return no(409,'qa_wheel_consume_unconfirmed');}
  }
  return no(400,'qa_wheel_invalid_request');
 }catch{return no(503,'qa_wheel_unconfirmed');}
}
