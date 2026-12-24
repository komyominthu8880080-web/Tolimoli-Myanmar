// Hosted QA-only Group Chat. Separate from private Admin Chat, checkout and production.
import {BUSINESS_ORIGIN as ORIGIN,BUSINESS_SCOPE as SCOPE,releaseActive} from './release-gate.mjs';
import {businessHttp} from './business-http.mjs';
import {qaCommunitySchema,qaCommunity,QA_SCOPE,CONSENT,qaCommunityReleaseSQL} from './qa-group-chat-kernel.mjs';
const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',PROJECT='tolimoli-myanmar-test',DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2';
const apiKey='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',ownerUid='bckZYAKHSOce2BCK4qVSvYxILhm1';
const buyerUidHash='d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c',buyerEmailUidHash='d99f9a2cc7829f2eff2d2f36c5c21a3bb3cea39cfbf80700f3e23b5fa2c6e8b6';
// Bound hashes only in new database and public result. No identities or provider data are logged.
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store,max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const no=(status=404,code='test_only_unavailable')=>out(status,{ok:false,code});
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const internal=(path,body,auth)=>new Request(ORIGIN+'/api/business/'+path,{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:auth},body:JSON.stringify(body)});
const testEnv=e=>({...e,FIREBASE_AUTH_PROJECT:PROJECT,FIREBASE_WEB_API_KEY:apiKey,BUSINESS_OWNER_UID:ownerUid});
const prefix='/api/group-chat-test/';
async function readBody(r){if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)throw Error('bad');const reader=r.body.getReader(),d=new TextDecoder('utf-8',{fatal:true});let n=0,s='';for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>4096){await reader.cancel();throw Error('too_large')}s+=d.decode(x.value,{stream:true})}const c=JSON.parse(s+d.decode());if(!c||Array.isArray(c)||typeof c!=='object')throw Error('bad');return c}
async function verifyActor(request,env,options){
 const auth=request.headers.get('authorization')||'',m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(auth);
 if(!m||m[1].length>12000)return null;let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))))}catch{return null}
 if(c.aud!==PROJECT||c.iss!=='https://securetoken.google.com/'+PROJECT||typeof c.sub!=='string')return null;
 const role=c.sub===ownerUid?'owner':'shopper';
 if(role==='owner'){if(c.firebase?.sign_in_provider!=='password')return null}
 else if(c.firebase?.sign_in_provider!=='google.com'||c.email_verified!==true||typeof c.email!=='string'||await sha(c.sub)!==buyerUidHash||await sha(c.sub+String.fromCharCode(92,48)+c.email.trim().toLowerCase())!==buyerEmailUidHash)return null;
 const transport=options.transport??fetch;let observed=false;
 const lookup=async(url,init)=>{const u=new URL(url);if(u.origin!=='https://identitytoolkit.googleapis.com'||u.pathname!=='/v1/accounts:lookup'||u.searchParams.get('key')!==apiKey||init.method!=='POST'||JSON.parse(init.body).idToken!==m[1])throw Error('lookup_denied');
  const r=await transport(url,init);if(r.status!==200)return r;const j=await r.clone().json(),v=Array.isArray(j.users)&&j.users.length===1?j.users[0]:null;
  if(!v||v.localId!==c.sub||v.disabled===true)return out(403,{error:{message:'TEST_IDENTITY_ONLY'}});
  if(role==='shopper'&&(v.emailVerified!==true||typeof v.email!=='string'||await sha(v.localId+String.fromCharCode(92,48)+v.email.trim().toLowerCase())!==buyerEmailUidHash||!v.providerUserInfo?.some(p=>p?.providerId==='google.com')))return out(403,{error:{message:'TEST_GOOGLE_ONLY'}});
  observed=true;return r;};
 // Existing Firebase verifier checks actual provider, expiration and auth_time; owner via bounded read-only admin.
 const response=await businessHttp({request:internal(role==='owner'?'admin':'identity',role==='owner'?{type:'inventory_view'}:{},auth),env:testEnv(env)},{...options,transport:lookup});
 if(!observed||!response.ok)return null;const j=await response.json(),binding=await sha(SCOPE+':'+c.sub);
 if(j.ok!==true||role==='shopper'&&j.binding!==binding)return null;
 return {scope:SCOPE,role,identityVerified:true,emailVerified:role==='shopper',uid:binding};
}
const migrationTag='GROUP_CHAT_QA_SCHEMA_V1';
const markerSql="CREATE TABLE qa_comm_migration(singleton INTEGER PRIMARY KEY CHECK(singleton=1),tag TEXT NOT NULL CHECK(tag='GROUP_CHAT_QA_SCHEMA_V1'),schema_hash TEXT NOT NULL CHECK(length(schema_hash)=64),at INTEGER NOT NULL,owner_binding TEXT NOT NULL CHECK(length(owner_binding)=64))";
const markerGuard="CREATE TRIGGER qa_comm_migration_guard BEFORE INSERT ON qa_comm_migration BEGIN SELECT CASE WHEN NOT ((SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='tolimoli-business-rehearsal-v1') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))) THEN RAISE(ABORT,'release_inactive') END; END";
const statements=[markerSql,markerGuard,...qaCommunitySchema];
const guardSql=qaCommunitySchema.find(s=>s.startsWith('CREATE TRIGGER qa_comm_receipt_guard '));
const legacyGuard=guardSql.replace("NEW.action IN('configure','leave') OR ","NEW.action='configure' OR ");
const legacyStatements=statements.map(s=>s===guardSql?legacyGuard:s);
const normalize=s=>String(s??'').replace(/\s+/g,' ').trim().replace(/;$/,'');
// Buyer binding is digest of scope plus approved UID, not raw UID or email.
const buyerScopeBinding='16066fa1c990218aa868d8a039715a509de7232fb0d1c94ea25f57a39eba1b12';
const objectNames=statements.map(s=>s.match(/^CREATE (?:UNIQUE )?(?:TABLE|INDEX|TRIGGER) (qa_comm_[A-Za-z0-9_]+)/)?.[1]).filter(Boolean).sort();
async function namespace(db){return (await db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'qa_comm_%' AND type IN('table','index','trigger','view') ORDER BY name").all()).results.map(r=>r.name)}
async function installed(db,legacy=false){
 try{
  if(JSON.stringify(await namespace(db))!==JSON.stringify(objectNames))return false;
  const row=await db.prepare('SELECT tag,schema_hash,owner_binding FROM qa_comm_migration WHERE singleton=1').first(),hash=await sha(JSON.stringify(legacy?legacyStatements:statements)),ob=await sha(SCOPE+':'+ownerUid);
  if(row?.tag!==migrationTag||row.schema_hash!==hash||row.owner_binding!==ob)return false;
  const guard=await db.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='qa_comm_receipt_guard'").first();
  if(normalize(guard?.sql)!==normalize(legacy?legacyGuard:guardSql))return false;
  const acl=(await db.prepare('SELECT uid,fixture_key,role FROM qa_comm_acl ORDER BY fixture_key').all()).results;
  if(acl.length!==2||acl[0].uid!==buyerScopeBinding||acl[0].fixture_key!=='QA-A'||acl[0].role!=='shopper'||acl[1].uid!==ob||acl[1].fixture_key!=='QA-OWNER'||acl[1].role!=='owner')return false;
  return (await db.prepare('SELECT policy FROM qa_comm_config WHERE singleton=1').first())?.policy===CONSENT;
 }catch{return false}
}
async function migrate(db,actor,now){
 if(actor.role!=='owner'||actor.uid!==await sha(SCOPE+':'+ownerUid))return no(403,'owner_required');
 if(await installed(db))return out(200,{ok:true,migrated:true,testOnly:true,replayed:true});
 if(await installed(db,true)){
  // Owner-approved, atomic TEST-only upgrade. Keep membership/posts/receipts.
  // Existing schema marker is advanced only with exact matching old hash/scope.
  try{
   const oldHash=await sha(JSON.stringify(legacyStatements)),newHash=await sha(JSON.stringify(statements));
   await db.batch([
    db.prepare('DROP TRIGGER qa_comm_receipt_guard'),
    db.prepare(guardSql),
    db.prepare("UPDATE qa_comm_migration SET schema_hash=CASE WHEN schema_hash=? AND ("+qaCommunityReleaseSQL+") THEN ? ELSE '' END WHERE singleton=1").bind(oldHash,newHash)
   ]);
  }catch{if(!await installed(db))return no(503,'migration_unconfirmed');}
  return await installed(db)?out(200,{ok:true,migrated:true,testOnly:true,upgraded:true}):no(503,'migration_unconfirmed');
 }
 if((await namespace(db)).length)return no(409,'qa_namespace_conflict');
 try{
  // D1 batch atomic: any table collision/guard failure rolls back every new table.
  // Migration marker guard checks scope/release at commit; old schema/data untouched.
  const hash=await sha(JSON.stringify(statements));
  await db.batch([...statements.map(s=>db.prepare(s)),db.prepare('INSERT INTO qa_comm_acl(uid,fixture_key,role,active) VALUES(?,?,?,1)').bind(actor.uid,'QA-OWNER','owner'),db.prepare('INSERT INTO qa_comm_acl(uid,fixture_key,role,active) VALUES(?,?,?,1)').bind(buyerScopeBinding,'QA-A','shopper'),db.prepare('INSERT INTO qa_comm_migration VALUES(1,?,?,?,?)').bind(migrationTag,hash,now,actor.uid)]);
 }catch{if(!await installed(db))return no(503,'migration_unconfirmed');return out(200,{ok:true,migrated:true,testOnly:true,replayed:true})}
 if(!await installed(db))return no(503,'migration_unconfirmed');return out(200,{ok:true,migrated:true,testOnly:true,replayed:false});
}
export async function groupChatTestHttp({request,env},options={}){
 const u=new URL(request.url),db=env.TLM_REHEARSAL_DB;
 if(ORIGIN!==TEST_ORIGIN||SCOPE!==QA_SCOPE||u.origin!==TEST_ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==TEST_ORIGIN||request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==QA_SCOPE||env.REHEARSAL_DB_ID!==DB_ID||!db?.prepare||!db?.batch)return no();
 const path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';if(!['identity','migrate','command'].includes(path))return no();
 try{
  const c=await readBody(request);if(!await releaseActive(db))return no(503,'release_inactive');
  const actor=await verifyActor(request,env,options);if(!actor||!await releaseActive(db))return no(403,'test_identity_required');
  if(path==='identity'){if(!exact(c,[]))return no(400,'invalid_request');return out(200,{ok:true,testOnly:true,role:actor.role,binding:actor.uid,migrated:await installed(db)})}
  if(path==='migrate'){if(!exact(c,['ack'])||c.ack!=='TEST GROUP CHAT ONLY')return no(400,'invalid_request');return migrate(db,actor,(options.clock??Date.now)())}
  if(!await installed(db))return no(503,'migration_required');
  if(c.type==='invite'&&c.target!=='QA-A')return no(400,'fixture_only');
  const r=await qaCommunity({db,actor,command:c,enabled:true,now:(options.clock??Date.now)()});return out(r.status,r);
 }catch{return no(503,'test_unconfirmed')}
}
