// QA-only D1 wheel. Hosted synthetic grant + mock consumption, never coupons,
// checkout, orders, wallet, stock, finance, notifications or real benefits.
export const WHEEL_SCOPE='qa-lucky-wheel-v1';
const rehearsalScope='tolimoli-business-rehearsal-v1';
const themes=Object.freeze(['discount-preview','delivery-preview']);
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const qaReleaseSQL=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${rehearsalScope}')
 AND EXISTS(SELECT 1 FROM qa_init_progress WHERE step=3)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha
 WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0
 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const readySQL=`(${qaReleaseSQL}) AND (SELECT count(*) FROM qa_lucky_wheel_scope)=1 AND EXISTS(SELECT 1 FROM qa_lucky_wheel_scope WHERE singleton=1 AND marker='${WHEEL_SCOPE}')`;
const schema=[
 ['qa_lucky_wheel_scope',`CREATE TABLE IF NOT EXISTS qa_lucky_wheel_scope(singleton INTEGER PRIMARY KEY CHECK(singleton=1), marker TEXT NOT NULL CHECK(marker='${WHEEL_SCOPE}'))`],
 ['qa_lucky_wheel_config',`CREATE TABLE IF NOT EXISTS qa_lucky_wheel_config(singleton INTEGER PRIMARY KEY CHECK(singleton=1), enabled INTEGER NOT NULL CHECK(enabled IN(0,1)), configured INTEGER NOT NULL CHECK(configured IN(0,1)), max_demo_daily INTEGER NOT NULL CHECK((configured=0 AND enabled=0 AND max_demo_daily=0) OR (configured=1 AND max_demo_daily BETWEEN 1 AND 500)), version INTEGER NOT NULL CHECK(version>=1), updated_at INTEGER NOT NULL CHECK(updated_at>=0), updated_by TEXT NOT NULL)`],
 ['qa_lucky_wheel_audit',`CREATE TABLE IF NOT EXISTS qa_lucky_wheel_audit(version INTEGER PRIMARY KEY CHECK(version>=2), enabled INTEGER NOT NULL CHECK(enabled IN(0,1)), configured INTEGER NOT NULL CHECK(configured IN(0,1)), max_demo_daily INTEGER NOT NULL, at_ms INTEGER NOT NULL, owner_binding TEXT NOT NULL)`],
 ['qa_lucky_wheel_grants',`CREATE TABLE IF NOT EXISTS qa_lucky_wheel_grants(id TEXT PRIMARY KEY, owner_binding TEXT NOT NULL, day TEXT NOT NULL CHECK(length(day)=10), theme TEXT NOT NULL CHECK(theme IN ('discount-preview','delivery-preview')), campaign_version INTEGER NOT NULL, at_ms INTEGER NOT NULL, UNIQUE(owner_binding,day))`],
 ['qa_lucky_wheel_consumed',`CREATE TABLE IF NOT EXISTS qa_lucky_wheel_consumed(operation_id TEXT PRIMARY KEY, grant_id TEXT NOT NULL UNIQUE REFERENCES qa_lucky_wheel_grants(id), actor_binding TEXT NOT NULL, campaign_version INTEGER NOT NULL, at_ms INTEGER NOT NULL)`],
 ['qa_lucky_wheel_config_guard',`CREATE TRIGGER IF NOT EXISTS qa_lucky_wheel_config_guard BEFORE UPDATE ON qa_lucky_wheel_config BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NEW.version<>OLD.version+1 OR length(NEW.updated_by)<>64 OR NEW.updated_at<OLD.updated_at THEN RAISE(ABORT,'qa_wheel_config_invalid') END;
 END`],
 ['qa_lucky_wheel_config_audit',`CREATE TRIGGER IF NOT EXISTS qa_lucky_wheel_config_audit AFTER UPDATE ON qa_lucky_wheel_config BEGIN
 INSERT INTO qa_lucky_wheel_audit(version,enabled,configured,max_demo_daily,at_ms,owner_binding) VALUES(NEW.version,NEW.enabled,NEW.configured,NEW.max_demo_daily,NEW.updated_at,NEW.updated_by);
 END`],
 ['qa_lucky_wheel_grant_guard',`CREATE TRIGGER IF NOT EXISTS qa_lucky_wheel_grant_guard BEFORE INSERT ON qa_lucky_wheel_grants BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_lucky_wheel_config WHERE singleton=1 AND enabled=1 AND configured=1 AND version=NEW.campaign_version) THEN RAISE(ABORT,'qa_wheel_off_or_changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM qa_lucky_wheel_grants WHERE day=NEW.day)>=(SELECT max_demo_daily FROM qa_lucky_wheel_config WHERE singleton=1) THEN RAISE(ABORT,'qa_wheel_demo_cap') END;
 END`],
 ['qa_lucky_wheel_consume_guard',`CREATE TRIGGER IF NOT EXISTS qa_lucky_wheel_consume_guard BEFORE INSERT ON qa_lucky_wheel_consumed BEGIN
 SELECT CASE WHEN NOT (${readySQL}) THEN RAISE(ABORT,'qa_wheel_scope_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_lucky_wheel_grants WHERE id=NEW.grant_id AND owner_binding=NEW.actor_binding) THEN RAISE(ABORT,'qa_wheel_owned_grant_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qa_lucky_wheel_config WHERE singleton=1 AND enabled=1 AND configured=1 AND version=NEW.campaign_version) THEN RAISE(ABORT,'qa_wheel_off_or_changed') END;
 END`],
 ...['grants','consumed','audit'].flatMap(t=>['UPDATE','DELETE'].map(action=>[
   'qa_lucky_wheel_immutable_'+t+'_'+action.toLowerCase(),
   `CREATE TRIGGER IF NOT EXISTS qa_lucky_wheel_immutable_${t}_${action.toLowerCase()} BEFORE ${action} ON qa_lucky_wheel_${t} BEGIN SELECT RAISE(ABORT,'qa_wheel_receipt_immutable'); END`
 ])),
];
export const wheelMigration=[
 ...schema.map(([,q])=>q),
 `INSERT INTO qa_lucky_wheel_scope(singleton,marker) VALUES(1,CASE WHEN ${qaReleaseSQL} THEN '${WHEEL_SCOPE}' ELSE 'blocked' END) ON CONFLICT(singleton) DO NOTHING`,
 `INSERT INTO qa_lucky_wheel_config(singleton,enabled,configured,max_demo_daily,version,updated_at,updated_by) VALUES(1,0,0,0,1,0,'') ON CONFLICT(singleton) DO NOTHING`,
];
const normalize=q=>String(q??'').replace(/^CREATE (TABLE|TRIGGER) IF NOT EXISTS /i,'CREATE $1 ').replace(/\s+/g,' ').replace(/;$/,'').trim();
const first=(db,q,...a)=>db.prepare(q).bind(...a).first();
const run=(db,q,...a)=>db.prepare(q).bind(...a).run();
const all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const ok=(body={})=>({ok:true,status:200,testOnly:true,simulation:true,...body});
const no=(status,code)=>({ok:false,status,code,testOnly:true,simulation:true});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const salt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const token=x=>typeof x==='string'&&/^QAWHEEL-[a-f0-9]{32}$/.test(x);
const operation=x=>typeof x==='string'&&/^QAWOP-[a-f0-9]{32}$/.test(x);
const format=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yangon',year:'numeric',month:'2-digit',day:'2-digit'});
const dayFor=now=>{const p=Object.fromEntries(format.formatToParts(new Date(now)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
async function schemaState(db){
 const rows=await all(db,"SELECT name,sql FROM sqlite_master WHERE name GLOB 'qa_lucky_wheel_*'");
 if(rows.length===0)return 'missing';
 if(rows.length!==schema.length||schema.some(([name,sql])=>normalize(rows.find(r=>r.name===name)?.sql)!==normalize(sql)))return 'mismatch';
 const marker=await first(db,'SELECT marker FROM qa_lucky_wheel_scope WHERE singleton=1'),config=await first(db,'SELECT version FROM qa_lucky_wheel_config WHERE singleton=1');
 if(marker?.marker!==WHEEL_SCOPE||!Number.isSafeInteger(config?.version))return 'mismatch';
 return 'ready';
}
export function isWheelActor(a){return a?.scope===WHEEL_SCOPE&&a.identityVerified===true&&['owner','shopper'].includes(a.role)&&/^[a-f0-9]{64}$/.test(a.binding??'');}
function view(r){return r?{id:r.id,day:r.day,theme:r.theme,redeemable:false,simulation:true,consumedDemoOnly:r.consumed_operation!=null,consumeOperation:r.consumed_operation??null}:null;}
const readGrantBase="SELECT g.id,g.day,g.theme,c.operation_id AS consumed_operation FROM qa_lucky_wheel_grants g LEFT JOIN qa_lucky_wheel_consumed c ON c.grant_id=g.id";
const receiptView=r=>({operationId:r.operation_id,grantId:r.grant_id,simulation:true,consumedDemoOnly:true,financialEffect:false});
export async function boundedQaWheel({db,origin:callerOrigin,mode,actor,command,now}){
 if(callerOrigin!==origin||mode!=='qa-lucky-wheel-only'||!isWheelActor(actor)||!Number.isSafeInteger(now)||now<0)return no(403,'qa_wheel_identity_required');
 if(!db?.prepare||!db?.batch)return no(503,'qa_wheel_database_required');
 try{
  if((await first(db,'SELECT 1 ready WHERE '+qaReleaseSQL))?.ready!==1)return no(503,'qa_wheel_rehearsal_not_ready');
  const state=await schemaState(db);
  if(state==='mismatch')return no(409,'qa_wheel_schema_mismatch');
  if(command?.type==='migrate'&&exact(command,['type'])){
   if(actor.role!=='owner')return no(403,'qa_wheel_owner_required');
   if(state==='ready')return ok({initialized:true,replayed:true});
   // D1 batch executes as one transaction. Recheck QA release in scope marker's
   // CHECK within the batch; do NOT run existing init or seed.
   try{const result=await db.batch(wheelMigration.map(q=>db.prepare(q)));if(!Array.isArray(result)||result.length!==wheelMigration.length||result.some(x=>x?.success!==true))throw Error('unconfirmed');}
   catch{if(await schemaState(db)==='ready')return ok({initialized:true,replayed:true});return no(503,'qa_wheel_migration_unconfirmed');}
   return await schemaState(db)==='ready'?ok({initialized:true,replayed:false}):no(503,'qa_wheel_migration_unconfirmed');
  }
  if(command?.type==='owner_status'&&exact(command,['type'])&&actor.role==='owner'&&state==='missing')return ok({initialized:false,enabled:false,configured:false});
  if(state!=='ready')return no(503,'qa_wheel_initialize_required');
  const readConfig=()=>first(db,'SELECT * FROM qa_lucky_wheel_config WHERE singleton=1');
  const config=await readConfig(),day=dayFor(now);
  const enabled=()=>config.enabled===1&&config.configured===1;
  if(command?.type==='owner_status'&&exact(command,['type'])){
   if(actor.role!=='owner')return no(403,'qa_wheel_owner_required');
   const count=(await first(db,'SELECT count(*) n FROM qa_lucky_wheel_grants WHERE day=?',day))?.n;
   return ok({initialized:true,configured:config.configured===1,enabled:enabled(),version:config.version,maxDemoDaily:config.max_demo_daily,day,todayCount:count});
  }
  if(command?.type==='owner_config'||command?.type==='owner_toggle'){
   if(actor.role!=='owner')return no(403,'qa_wheel_owner_required');
   const configure=command.type==='owner_config';
   if(configure?(!exact(command,['type','expectedVersion','maxDemoDaily'])||!Number.isSafeInteger(command.maxDemoDaily)||command.maxDemoDaily<1||command.maxDemoDaily>500):(!exact(command,['type','expectedVersion','enabled'])||typeof command.enabled!=='boolean'))return no(400,'qa_wheel_invalid_config');
   if(!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion!==config.version)return no(409,'qa_wheel_configuration_changed');
   if(!configure&&command.enabled&&config.configured!==1)return no(409,'qa_wheel_configure_first');
   // Config edits do not turn on a campaign; explicit ON/OFF switch only.
   // D1 meta.changes includes the audit trigger's insert. Confirm the
   // conditional UPDATE using its own returned row, not total changes.
   const changed=await first(db,'UPDATE qa_lucky_wheel_config SET enabled=?,configured=?,max_demo_daily=?,version=version+1,updated_at=?,updated_by=? WHERE singleton=1 AND version=? RETURNING version',
     configure?config.enabled:Number(command.enabled),configure?1:config.configured,configure?command.maxDemoDaily:config.max_demo_daily,now,actor.binding,config.version);
   if(!changed)return no(409,'qa_wheel_configuration_changed');
   if(changed.version!==config.version+1)return no(503,'qa_wheel_unconfirmed');
   return ok({updated:true,version:changed.version});
  }
  if(actor.role!=='shopper')return no(403,'qa_wheel_shopper_required');
  const lookup=()=>first(db,readGrantBase+' WHERE g.owner_binding=? AND g.day=?',actor.binding,day);
  if(command?.type==='status'&&exact(command,['type']))return ok({initialized:true,enabled:enabled(),day,grant:view(await lookup())});
  if(command?.type==='history'&&exact(command,['type']))return ok({rows:(await all(db,readGrantBase+' WHERE g.owner_binding=? ORDER BY g.day DESC LIMIT 30',actor.binding)).map(view)});
  // When OFF, reject draw/consume calls entirely; immutable receipt recovery
  // is via status/history even if the operator turned OFF after a lost reply.
  if(command?.type==='draw'&&exact(command,['type'])){
   if(!enabled())return no(409,'qa_wheel_off');
   const previous=await lookup();if(previous)return ok({grant:view(previous),replayed:true});
   try{
    const r=await run(db,'INSERT INTO qa_lucky_wheel_grants(id,owner_binding,day,theme,campaign_version,at_ms) VALUES(?,?,?,?,?,?)','QAWHEEL-'+salt(),actor.binding,day,themes[crypto.getRandomValues(new Uint8Array(1))[0]&1],config.version,now);
    if(r?.success!==true)throw Error('unconfirmed');
    const saved=await lookup();return saved?ok({grant:view(saved),replayed:false}):no(503,'qa_wheel_draw_unconfirmed');
   }catch(e){
    const saved=await lookup(),fresh=await readConfig();
    if(fresh.enabled!==1)return no(409,'qa_wheel_off');
    if(saved)return ok({grant:view(saved),replayed:true});
    if(/qa_wheel_demo_cap/.test(String(e?.message)))return no(409,'qa_wheel_demo_cap');
    return no(409,'qa_wheel_draw_unconfirmed');
   }
  }
  if(command?.type==='redeem'&&exact(command,['type','grantId','operationId'])&&token(command.grantId)&&operation(command.operationId)){
   if(!enabled())return no(409,'qa_wheel_off');
   const byOp=()=>first(db,'SELECT operation_id,grant_id,actor_binding FROM qa_lucky_wheel_consumed WHERE operation_id=?',command.operationId);
   const replay=r=>r?.actor_binding===actor.binding&&r.grant_id===command.grantId?ok({receipt:receiptView(r),replayed:true}):no(409,'qa_wheel_operation_reused');
   const existing=await byOp();if(existing)return replay(existing);
   const owned=await first(db,'SELECT id FROM qa_lucky_wheel_grants WHERE id=? AND owner_binding=?',command.grantId,actor.binding);
   if(!owned)return no(404,'qa_wheel_owned_grant_required');
   try{
    const r=await run(db,'INSERT INTO qa_lucky_wheel_consumed(operation_id,grant_id,actor_binding,campaign_version,at_ms) VALUES(?,?,?,?,?)',command.operationId,command.grantId,actor.binding,config.version,now);
    if(r?.success!==true)throw Error('unconfirmed');
    return ok({receipt:receiptView({operation_id:command.operationId,grant_id:command.grantId}),replayed:false});
   }catch(e){
    const saved=await byOp(),fresh=await readConfig();
    if(fresh.enabled!==1)return no(409,'qa_wheel_off');
    if(saved)return replay(saved);
    if(await first(db,'SELECT 1 AS used FROM qa_lucky_wheel_consumed WHERE grant_id=? AND actor_binding=?',command.grantId,actor.binding))return no(409,'qa_wheel_demo_already_consumed');
    return no(409,'qa_wheel_consume_unconfirmed');
   }
  }
  return no(400,'qa_wheel_invalid_request');
 }catch{return no(503,'qa_wheel_unconfirmed');}
}
