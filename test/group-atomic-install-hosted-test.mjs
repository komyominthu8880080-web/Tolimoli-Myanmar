import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {readFile} from 'node:fs/promises';
import {groupAtomicInstallTestHttp,TEST_ORIGIN,DEDICATED_DB_ID,ATOMIC_SOURCE_SHA,atomicQaConfig} from '../server/group-atomic-install-test-http.mjs';
import {clockMs,SOURCE_COMMIT} from '../server/group-atomic-install-rehearsal/fixture.mjs';
import {onRequest} from '../functions/_middleware.js';
import {communityMigrationNames} from '../server/group-atomic-install-rehearsal/production-source/community-migration-plan.mjs';
const OWNER='bckZYAKHSOce2BCK4qVSvYxILhm1',now=clockMs,DB_ID=DEDICATED_DB_ID,oldId='295626e2-9f5c-4dc1-99ab-32a5bcbfb4ad';
const token=(over={})=>'Bearer e30.'+Buffer.from(JSON.stringify({sub:OWNER,aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test',iat:now/1000,auth_time:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:'password'},...over})).toString('base64url')+'.Zml4dHVyZQ';
function fixture({platform=false,earlyFault=false,interruptAfterCommit=false}={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');if(platform)sql.exec("CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value TEXT);INSERT INTO _cf_KV VALUES('platform','keep')");
 let batches=[],requests=0,lookup=0,writes=0,pending=interruptAfterCommit;
 function stmt(q,args=[]){return {q,args,bind:(...p)=>stmt(q,p),first:async()=>{requests++;if(/^UPDATE/i.test(q))writes++;return sql.prepare(q).get(...args)??null},all:async()=>{requests++;return {results:sql.prepare(q).all(...args)}},run:async()=>{requests++;writes++;return sql.prepare(q).run(...args)}}}
 const db={prepare:stmt,batch:async rows=>{
  requests++;const first=rows[0]?.q||'',fault=rows.some(r=>r.q.includes('SET probe=1')),installer=first.startsWith('CREATE TABLE bo_community_install_fence'),write=rows.some(r=>!/^SELECT/i.test(r.q));
  batches.push({first,fault,installer,count:rows.length,write});
  if(earlyFault&&fault)throw Error('synthetic incompatible D1 before injection');
  sql.exec('BEGIN IMMEDIATE');try{
   const result=rows.map(r=>({success:true,results:/^SELECT/i.test(r.q)?sql.prepare(r.q).all(...r.args):(sql.prepare(r.q).run(...r.args),[])}));
   sql.exec('COMMIT');if(write)writes++;
   if(pending&&installer&&!fault){pending=false;throw Error('synthetic connection dropped after actual commit');}
   return result;
  }catch(e){if(sql.isTransaction)sql.exec('ROLLBACK');throw e;}
 }};
 const banned={prepare(){throw Error('unexpected existing/live DB read')},batch(){throw Error('unexpected existing/live DB write')}};
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2',QA_COMMUNITY_ATOMIC_ENABLED:'1',QA_COMMUNITY_ATOMIC_DB_ID:DB_ID,QA_COMMUNITY_ATOMIC_DB:db,TLM_REHEARSAL_DB:banned,TLM_BUSINESS_DB:banned,QA_GROUP_MIGRATION_DB:banned};
 const transport=async(u,r)=>{lookup++;assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,disabled:false}]});};
 const call=(path='status',body={},opts={})=>groupAtomicInstallTestHttp({env:{...env,...opts.env},request:new Request((opts.host??TEST_ORIGIN)+'/api/group-atomic-install-test/'+path,{method:'POST',headers:{Origin:opts.origin??TEST_ORIGIN,'sec-fetch-site':'same-origin','Content-Type':'application/json',...(opts.authorization===null?{}:{Authorization:opts.authorization??token()})},body:JSON.stringify(body)})},{transport,clock:()=>now});
 return {sql,db,env,call,batches,requests:()=>requests,lookup:()=>lookup,writes:()=>writes};
}
const ack={ack:'TEST ONLY GROUP ATOMIC INSTALL REHEARSAL'};
const ok=async r=>{assert.equal(r.status,200);return r.json()};
const all=sql=>JSON.stringify(sql.prepare("SELECT name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY name").all().map(x=>[/^CREATE TABLE/.test(x.sql??'')?sql.prepare('SELECT * FROM "'+x.name.replaceAll('"','""')+'"').all():null,x]));
test('exact new pin and production installer copy fingerprint',async()=>{
 const f=fixture();try{assert.equal(atomicQaConfig(f.env),true);assert.equal(DEDICATED_DB_ID,'251a5884-c269-4284-b894-5bd8dd64767a');
 assert.equal(atomicQaConfig({...f.env,QA_COMMUNITY_ATOMIC_DB_ID:oldId}),false);
 const source=await readFile(new URL('../server/group-atomic-install-rehearsal/production-source/community-schema-install.mjs',import.meta.url));assert.equal(createHash('sha256').update(source).digest('hex'),ATOMIC_SOURCE_SHA);
 }finally{f.sql.close();}
});
test('host/method/pin/flag/binding/owner deny before any D1 read, no raw SQL, old QA DB inaccessible',async t=>{
 const f=fixture();t.after(()=>f.sql.close());
 for(const opts of [{host:'https://www.tolimolimyanmar.com'},{origin:'https://evil.example'},{env:{APP_ENV:'production'}},{env:{QA_COMMUNITY_ATOMIC_ENABLED:'0'}},{env:{QA_COMMUNITY_ATOMIC_DB_ID:'wrong'}},{env:{QA_COMMUNITY_ATOMIC_DB:undefined}},{env:{QA_COMMUNITY_ATOMIC_DB:f.env.QA_GROUP_MIGRATION_DB}},{pin:oldId,env:{QA_COMMUNITY_ATOMIC_DB_ID:oldId}},{authorization:null},{authorization:token({sub:'wrong'})},{authorization:token({aud:'tolimoli-myanmar'})},{authorization:token({firebase:{sign_in_provider:'google.com'}})},{authorization:token({auth_time:now/1000-4000})}]){
  const r=await f.call('status',{},opts);assert.ok([403,404].includes(r.status));}
 assert.equal(f.requests(),0);assert.equal(f.lookup(),0);assert.equal((await f.call('status',{sql:'SELECT *'})).status,400);assert.equal(f.requests(),0);assert.equal((await f.call('other',{})).status,404);
});
test('exact wrapper + injected real rollback + successful batch lost response recovered + repeat no batch; fixture/checkout/active phase preserved',async t=>{
 const f=fixture({platform:true});t.after(()=>f.sql.close());assert.equal((await ok(await f.call())).phase,'empty');assert.equal(f.writes(),0);
 assert.equal((await f.call('rehearse',{})).status,400);assert.equal(f.writes(),0);
 const r=await ok(await f.call('rehearse',ack));assert.equal(r.phase,'complete');assert.equal(r.sourceCommit,SOURCE_COMMIT);assert.equal(r.installerFingerprint,ATOMIC_SOURCE_SHA);
 for(const k of ['testOnly','fixturePreserved','faultRollbackVerified','exactMigrationVerified','lostResponseRecovered','duplicateRefused','defaultOff','checkoutBlocked','releaseRestored'])assert.equal(r[k],true,k);
 assert.deepEqual(f.batches.filter(x=>x.installer).map(x=>[x.fault,x.count]),[[true,35],[false,34]]);
 assert.equal(f.sql.prepare('SELECT enabled,version FROM bo_community_config').get().enabled,0);
 assert.equal(f.sql.prepare('SELECT phase FROM bo_release_gate').get().phase,'active');
 assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
 assert.deepEqual(f.sql.prepare("SELECT name FROM sqlite_master WHERE lower(name) GLOB 'bo_community_*' ORDER BY name").all().map(x=>x.name),communityMigrationNames);
 assert.equal(f.sql.prepare("SELECT value FROM _cf_KV").get().value,'keep');
 const before=all(f.sql),writes=f.writes();assert.equal((await ok(await f.call('rehearse',ack))).alreadyVerified,true);assert.equal(f.writes(),writes);assert.equal(all(f.sql),before);
 assert.equal((await ok(await f.call())).phase,'complete');
});
test('wrong platform error cannot claim expected fault proof; old active fixture and no community objects preserved',async t=>{
 const f=fixture({earlyFault:true});t.after(()=>f.sql.close());const r=await f.call('rehearse',ack);assert.equal(r.status,503);assert.equal((await r.json()).code,'qa_injected_rollback_unconfirmed');
 const s=await ok(await f.call());assert.equal(s.phase,'ready');assert.equal(s.faultRollbackVerified,false);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_community_*'").get().n,0);assert.equal(f.sql.prepare('SELECT phase FROM bo_release_gate').get().phase,'active');
});
test('actual commit response interrupted before wrapper observes success: resume durable manifest, no additional write batch',async t=>{
 const f=fixture({interruptAfterCommit:true});t.after(()=>f.sql.close());assert.equal((await f.call('rehearse',ack)).status,503);
 const s=await ok(await f.call());assert.equal(s.phase,'rollback_verified');assert.equal(s.defaultOff,true);
 const r=await ok(await f.call('rehearse',ack));assert.equal(r.phase,'complete');assert.equal(r.lostResponseRecovered,true);
 assert.deepEqual(f.batches.filter(x=>x.installer).map(x=>[x.fault,x.count]),[[true,35],[false,34]]);
});
test('unknown tables/old Group evidence and fixture drift fail closed without altering data',async t=>{
 for(const ddl of ['CREATE TABLE unknown_sensitive(x TEXT); INSERT INTO unknown_sensitive VALUES(\'keep\')','CREATE TABLE bo_community_config(x TEXT); INSERT INTO bo_community_config VALUES(\'keep\')','CREATE TABLE BO_COMMUNITY_Unknown(x TEXT);']){
 const f=fixture();try{f.sql.exec(ddl);const before=all(f.sql);assert.equal((await f.call()).status,409);assert.equal((await f.call('rehearse',ack)).status,409);assert.equal(f.writes(),0);assert.equal(all(f.sql),before);}finally{f.sql.close();}}
 const f=fixture();try{await ok(await f.call('rehearse',ack));f.sql.exec("UPDATE bo_documents SET version=version+1 WHERE kind='member'");const before=all(f.sql),writes=f.writes();assert.equal((await f.call()).status,409);assert.equal((await f.call('rehearse',ack)).status,409);assert.equal(f.writes(),writes);assert.equal(all(f.sql),before);}finally{f.sql.close();}
});
test('middleware exact new gate; old Group migration route still distinct and available',async t=>{
 const f=fixture();t.after(()=>f.sql.close());let downstream=0;
 const call=(path,env=f.env,origin=TEST_ORIGIN,method='GET')=>onRequest({env,request:new Request(origin+path,{method}),next(){downstream++;return new Response('fixture')}});
 assert.equal((await call('/group-atomic-install-test')).status,200);assert.equal((await call('/api/group-atomic-install-test/status',f.env,TEST_ORIGIN,'POST')).status,200);assert.equal((await call('/group-atomic-install-test',{...f.env,QA_COMMUNITY_ATOMIC_DB_ID:oldId})).status,404);
 assert.equal((await call('/group-atomic-install-test',f.env,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await call('/group-migration-test',{...f.env,QA_GROUP_MIGRATION_ENABLED:'1',QA_GROUP_MIGRATION_DB_ID:oldId,QA_GROUP_MIGRATION_DB:f.db})).status,200);assert.equal(downstream,3);assert.equal(f.requests(),0);
});
