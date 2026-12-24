import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {groupMigrationTestHttp,TEST_ORIGIN,DEDICATED_DB_ID} from '../server/group-migration-test-http.mjs';
import {fixtureStatements,clockMs,SOURCE_COMMIT,readObjects,schemaHash,fixtureDataHash} from '../server/group-migration-rehearsal/fixture.mjs';
import {onRequest} from '../functions/_middleware.js';
const OWNER="bckZYAKHSOce2BCK4qVSvYxILhm1",now=clockMs;
const token=(over={})=>'Bearer e30.'+Buffer.from(JSON.stringify({sub:OWNER,aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test',iat:Math.floor(now/1000),auth_time:Math.floor(now/1000),exp:Math.floor(now/1000)+3600,firebase:{sign_in_provider:'password'},...over})).toString('base64url')+'.Zml4dHVyZQ';
function fixture({platform=false,lostMigration=false,earlyFault=false}={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');if(platform)sql.exec("CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value TEXT);INSERT INTO _cf_KV VALUES('platform','keep')");
 let batches=[],requests=0,lookup=0,mutationCount=0,failOnce=lostMigration;
 function stmt(q,args=[]){return {q,args,bind:(...p)=>stmt(q,p),first:async()=>{requests++;if(/^UPDATE/i.test(q))mutationCount++;return sql.prepare(q).get(...args)??null},all:async()=>{requests++;return {results:sql.prepare(q).all(...args)}},run:async()=>{requests++;mutationCount++;return sql.prepare(q).run(...args)}}}
 const db={prepare:stmt,batch:async rows=>{requests++;const first=rows[0]?.q||'',fault=rows.some(r=>r.q.includes('SET probe=1'));batches.push({first,fault,count:rows.length});if(earlyFault&&fault)throw Error('synthetic incompatible D1 before injection');const writing=rows.some(r=>!/^SELECT/i.test(r.q));
 sql.exec('BEGIN IMMEDIATE');try{const result=rows.map(r=>({success:true,results:sql.prepare(r.q).all(...r.args)}));sql.exec('COMMIT');if(writing)mutationCount++;if(failOnce&&!fault&&first.startsWith('CREATE TABLE bo_community_config')){failOnce=false;throw Error('synthetic lost response after commit');}return result;}catch(e){try{sql.exec('ROLLBACK')}catch{}throw e;}}};
 const banned=new Proxy({}, {get(){throw Error('other business binding touched')}});
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2',QA_GROUP_MIGRATION_ENABLED:'1',QA_GROUP_MIGRATION_DB_ID:DEDICATED_DB_ID,QA_GROUP_MIGRATION_DB:db,TLM_BUSINESS_DB:banned,TLM_REHEARSAL_DB:banned};
 const transport=async(u,r)=>{lookup++;assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');assert.equal(new URL(u).pathname,'/v1/accounts:lookup');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,disabled:false}]});};
 const call=(path='status',body={},opts={})=>groupMigrationTestHttp({env:{...env,...opts.env},request:new Request((opts.host||TEST_ORIGIN)+'/api/group-migration-test/'+path,{method:'POST',headers:{Origin:opts.origin||TEST_ORIGIN,'sec-fetch-site':'same-origin','Content-Type':'application/json',...(opts.authorization===null?{}:{Authorization:opts.authorization??token()})},body:JSON.stringify(body)})},{transport,clock:()=>now});
 return {sql,db,env,call,batches,requests:()=>requests,lookup:()=>lookup,writes:()=>mutationCount};
}
const ack={ack:'TEST ONLY GROUP MIGRATION REHEARSAL'};
const ok=async r=>{assert.equal(r.status,200);return r.json()};
const all=sql=>{const tables=sql.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();return JSON.stringify(tables.map(({name})=>[name,sql.prepare('SELECT * FROM "'+name.replaceAll('"','""')+'"').all()]));};
test('hard pin TEST hostname, flag, exact UUID and owner before any D1 access; other bindings inaccessible',async t=>{
 const f=fixture();t.after(()=>f.sql.close());for(const opts of [{host:'https://www.tolimolimyanmar.com'},{origin:'https://evil.example'},{env:{APP_ENV:'production'}},{env:{QA_GROUP_MIGRATION_ENABLED:'0'}},{env:{QA_GROUP_MIGRATION_DB_ID:'wrong'}},{env:{QA_GROUP_MIGRATION_DB:undefined}},{authorization:null},{authorization:token({sub:'wrong'})},{authorization:token({aud:'tolimoli-myanmar'})},{authorization:token({firebase:{sign_in_provider:'google.com'}})},{authorization:token({auth_time:Math.floor(now/1000)-4000})}]){
  const r=await f.call('status',{},opts);assert.ok([403,404].includes(r.status));}
 assert.equal(f.requests(),0);assert.equal(f.lookup(),0);
 assert.equal((await f.call('status',{sql:'SELECT *'})).status,400);assert.equal(f.requests(),0);
 assert.equal((await f.call('unknown',{})).status,404);
});
test('exact production-shaped fixture and migration, injected middle failure rolled back, all synthetic data preserved, repeat refused; one button only',async t=>{
 const f=fixture({platform:true});t.after(()=>f.sql.close());const initial=await ok(await f.call());assert.equal(initial.phase,'empty');assert.equal(f.writes(),0);
 assert.equal((await f.call('rehearse',{})).status,400);assert.equal(f.writes(),0);
 const result=await ok(await f.call('rehearse',ack));assert.deepEqual(result.phase,'complete');assert.equal(result.sourceCommit,SOURCE_COMMIT);
 for(const k of ['testOnly','fixturePreserved','faultRollbackVerified','exactMigrationVerified','duplicateRefused','defaultOff','checkoutBlocked'])assert.equal(result[k],true,k);
 assert.equal(f.batches.filter(b=>b.fault).length,1);assert.equal(f.batches.filter(b=>b.first.startsWith('CREATE TABLE bo_community_config')).length,3); // fault, exact, duplicate
 assert.equal(f.sql.prepare('SELECT enabled,version FROM bo_community_config').get().enabled,0);
 for(const name of ['bo_community_members','bo_community_requests','bo_community_posts','bo_community_receipts'])assert.equal(f.sql.prepare('SELECT count(*) n FROM '+name).get().n,0);
 assert.equal(f.sql.prepare('SELECT value FROM _cf_KV').get().value,'keep');
 const state=all(f.sql),writes=f.writes();const repeated=await ok(await f.call('rehearse',ack));assert.equal(repeated.alreadyVerified,true);assert.equal(f.writes(),writes);assert.equal(all(f.sql),state);
 const readback=await ok(await f.call());assert.equal(readback.phase,'complete');assert.equal(readback.planFingerprint,result.planFingerprint);
});
test('unknown or nonempty unrelated database rejected from metadata before initial fixture setup',async t=>{
 for(const ddl of ['CREATE TABLE unknown_sensitive(x TEXT);INSERT INTO unknown_sensitive VALUES(\'keep\')','CREATE TABLE bo_scope(x TEXT);INSERT INTO bo_scope VALUES(\'keep\')','CREATE TABLE BO_COMMUNITY_Unknown(x TEXT)']){
  const f=fixture();try{f.sql.exec(ddl);const original=all(f.sql);assert.equal((await f.call()).status,409);assert.equal((await f.call('rehearse',ack)).status,409);assert.equal(f.writes(),0);assert.equal(f.batches.length,0);assert.equal(all(f.sql),original);}finally{f.sql.close()}
 }
});
test('lost response after exact migration commit recovered through manifest and preserved fixture; no second accepted migration',async t=>{
 const f=fixture({lostMigration:true});t.after(()=>f.sql.close());const result=await ok(await f.call('rehearse',ack));assert.equal(result.phase,'complete');assert.equal(result.defaultOff,true);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_community_migration_manifest').get().n,1);
});
test('wrong platform error before injection does not report rollback PASS and no community objects survive',async t=>{
 const f=fixture({earlyFault:true});t.after(()=>f.sql.close());const result=await f.call('rehearse',ack);assert.equal(result.status,503);assert.equal((await result.json()).code,'qa_injected_rollback_unconfirmed');
 const s=await ok(await f.call());assert.equal(s.phase,'ready');assert.equal(s.faultRollbackVerified,false);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_community_*'").get().n,0);
});
test('fixture drift rejected after exact readback, no destructive cleanup or reinitialization',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await ok(await f.call('rehearse',ack));f.sql.exec("UPDATE bo_documents SET version=version+1 WHERE kind='member'");const before=all(f.sql),writes=f.writes();assert.equal((await f.call()).status,409);assert.equal((await f.call('rehearse',ack)).status,409);assert.equal(f.writes(),writes);assert.equal(all(f.sql),before);
});
test('middleware permits exact TEST static/API paths only with new binding+flag; old TEST tools preserved',async t=>{
 const f=fixture();t.after(()=>f.sql.close());let downstream=0;const call=(path,env=f.env,origin=TEST_ORIGIN,method='GET')=>onRequest({env,request:new Request(origin+path,{method}),next(){downstream++;return new Response('fixture')}});assert.equal((await call('/group-migration-test')).status,200);assert.equal((await call('/api/group-migration-test/status',f.env,TEST_ORIGIN,'POST')).status,200);assert.equal((await call('/group-migration-test', {...f.env,QA_GROUP_MIGRATION_ENABLED:'0'})).status,404);assert.equal((await call('/group-migration-test',f.env,'https://www.tolimolimyanmar.com')).status,404);assert.equal((await call('/api/group-migration-test/status')).status,404);assert.equal((await call('/group-chat-test', {...f.env,QA_GROUP_MIGRATION_ENABLED:'0'})).status,200);assert.equal((await call('/coupon-ownership-admin-test', {...f.env,QA_GROUP_MIGRATION_ENABLED:'0'})).status,200);assert.equal(downstream,4);assert.equal(f.requests(),0);
});
