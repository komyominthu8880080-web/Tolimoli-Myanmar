import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {community,COMMUNITY_POLICY} from '../server/business/community.mjs';
import {communityMigrationPlan,communityMigrationNames,inspectCommunityMigration} from '../server/business/community-migration-plan.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
import {communityInstallDigest,communityInstallOffer,communityInstallStatus,installCommunitySchema} from '../server/business/community-schema-install.mjs';
// Synthetic-only: no D1 binding, production credentials, real accounts, or remote I/O.
const now=1797984000000,archiveSha='a'.repeat(64),reviewedCommit='b'.repeat(40),approvalDigest='c'.repeat(64);
const metadata={archiveSha,reviewedCommit,approvalDigest,at:now};
const plan=await communityMigrationPlan(metadata);
const owner={scope:BUSINESS_SCOPE,uid:'synthetic-owner',role:'owner',identityVerified:true},shopper=uid=>({scope:BUSINESS_SCOPE,uid,role:'shopper',identityVerified:true,emailVerified:true});
const buyer=shopper('synthetic-buyer'),other=shopper('synthetic-other');
const namespace=db=>db.prepare("SELECT name FROM sqlite_master WHERE lower(name) GLOB 'bo_community_*' ORDER BY name").all().map(x=>x.name);
const ident=s=>'"'+String(s).replaceAll('"','""')+'"';
function snapshot(sql,includeCommunity=false){
 const objects=sql.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name").all().filter(x=>includeCommunity||!x.name.startsWith('bo_community_'));
 const tables=objects.filter(x=>x.type==='table').map(x=>[x.name,sql.prepare('SELECT * FROM '+ident(x.name)).all().map(r=>JSON.stringify(r)).sort()]);
 const sequence=sql.prepare('SELECT name,seq FROM sqlite_sequence ORDER BY name').all().filter(x=>includeCommunity||!x.name.startsWith('bo_community_'));
 return JSON.stringify({objects,tables,sequence});
}
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema])sql.exec(q);
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 const doc=(kind,key,version,body)=>sql.prepare('INSERT INTO bo_documents VALUES(?,?,?,?)').run(kind,key,version,JSON.stringify(body));
 doc('product','P1',3,{id:'P1',name:'SYNTHETIC Product',sku:'SYN-1',price:24000});
 doc('member','M1',4,{name:'SYNTHETIC member',walletCredit:7000,points:30,manualTier:'Gold',orderCount:5,totalSpent:90000});
 doc('coupon','C1',5,{code:'SYN-C1',used:2,limit:10,val:1000});
 doc('config','shop_stock_config',6,{minOrderAmount:0});
 const archived={id:'SYN-ARCHIVE-1',status:'Pending',customer:'SYNTHETIC receiver',total:24000};
 sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run(archived.id,JSON.stringify(archived));
 sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run('P1','');
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',archiveSha,1,1);
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(archiveSha,'[]');
 sql.prepare('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)').run('zero_pending',0,owner.uid,now-100);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(archiveSha,owner.uid,now-90,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');
 sql.prepare('INSERT INTO bo_member_identities VALUES(?,?,1)').run(buyer.uid,'M1');
 sql.prepare('INSERT INTO bo_guest_sessions VALUES(?,?,?,0)').run('d'.repeat(64),'guest_'+'e'.repeat(32),now+10000);
 // Existing unrelated direct private Chat; seed as active business, then deliberate
 // synthetic maintenance freeze. No production identity or data is used.
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 sql.prepare("INSERT INTO bo_chat_threads VALUES(?,?,'open',?,0)").run('SYN-PRIVATE-THREAD',buyer.uid,now-70);
 sql.prepare("INSERT INTO bo_chat_messages(id,thread_id,author_uid,sender,text,at_ms) VALUES(?,?,?,'user',?,?)").run('SYN-PRIVATE-MESSAGE','SYN-PRIVATE-THREAD',buyer.uid,'SYNTHETIC private inquiry',now-60);
 sql.exec("UPDATE bo_release_gate SET phase='frozen'");
 let writes=0;function statement(q,args=[]){return {first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>{writes++;return sql.prepare(q).run(...args)},bind(...p){return statement(q,p)}}}
 const db={prepare:statement,batch:async()=>{throw Error('No remote D1 batch in TEST');}};
 // This is the SQLite model of Cloudflare D1's atomic prepared-statement batch.
 // Deliberately only callable in this in-memory fixture; never exported.
 function syntheticBatch(p=plan,{failAt=-1}={}){sql.exec('BEGIN IMMEDIATE');try{for(const [i,s] of p.statements.entries()){if(i===failAt)throw Error('synthetic injected failure');sql.prepare(s.sql).run(...s.params);}sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}
 return {sql,db,syntheticBatch,writes:()=>writes};
}

const dbid='01234567-89ab-cdef-0123-456789abcdef';
async function armed(f,overrides={}){
 f.sql.exec("UPDATE bo_release_gate SET phase='active'");
 const packet={ownerUid:owner.uid,databaseId:dbid,sourceSha:archiveSha,backupSha:'b'.repeat(64),reviewedCommit:'d'.repeat(40),bookmarkSha:'e'.repeat(64),day:new Date(now).toISOString().slice(0,10),approvedAt:now-200,...overrides};
 const digest=await communityInstallDigest(packet);
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner.uid,FIREBASE_WEB_API_KEY:'A'.repeat(40),BUSINESS_UI_READY:'1',BUSINESS_COMMUNITY_INSTALL_READY:'1',BUSINESS_COMMUNITY_INSTALL_DB_ID:dbid,BUSINESS_COMMUNITY_INSTALL_PACKET:JSON.stringify(packet),BUSINESS_COMMUNITY_INSTALL_DIGEST:digest,TLM_BUSINESS_DB:f.db};
 let batches=0;let failAt=-1,lost=false,beforeBatch=null;
 function statement(q,args=[]){return {q,args,first:async()=>f.sql.prepare(q).get(...args)??null,all:async()=>({results:f.sql.prepare(q).all(...args)}),run:async()=>f.sql.prepare(q).run(...args),bind(...p){return statement(q,p)}}}
 f.db.prepare=statement;
 f.db.batch=async rows=>{batches++;if(beforeBatch){beforeBatch();beforeBatch=null;}f.sql.exec('BEGIN IMMEDIATE');try{for(const [i,r] of rows.entries()){if(i===failAt)throw Error('synthetic failure');f.sql.prepare(r.q).run(...r.args)}f.sql.exec('COMMIT');}catch(e){f.sql.exec('ROLLBACK');throw e;}if(lost)throw Error('lost response');return rows.map(()=>({success:true}));};
 const command={type:'community_schema_install',approvalDigest:digest,confirmInstall:true};
 const input={db:f.db,actor:owner,env,command,now};
 const metadata={archiveSha:packet.sourceSha,reviewedCommit:packet.reviewedCommit,approvalDigest:digest,at:packet.approvedAt};
 return {env,input,metadata,command,batches:()=>batches,setFault:i=>{failAt=i;},setLost:()=>{lost=true;},beforeBatch:f=>{beforeBatch=f;}};
}
test('exact owner-only one-batch internal freeze/install/reactivate, all unrelated rows+schema unchanged, community and checkout OFF, repeat only readback',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const a=await armed(f);const before=snapshot(f.sql);
 assert.deepEqual(await communityInstallOffer(a.input),{schemaReady:false,approvalDigest:a.command.approvalDigest});
 assert.deepEqual(await communityInstallStatus({...a.input,command:{type:'community_schema_install_status'}}),{ok:true,status:200,schemaReady:false,approvalDigest:a.command.approvalDigest});
 const r=await installCommunitySchema(a.input);assert.equal(r.ok,true);assert.equal(a.batches(),1);assert.equal(snapshot(f.sql),before);
 assert.equal(f.sql.prepare('SELECT phase FROM bo_release_gate').get().phase,'active');
 assert.equal(await checkoutEnabled(f.db),false);
 assert.deepEqual(namespace(f.sql),communityMigrationNames);
 assert.equal((await inspectCommunityMigration(f.db,a.metadata)).state,'installed_fresh_off');
 const after=snapshot(f.sql,true);const r2=await installCommunitySchema(a.input);
 assert.equal(r2.alreadyInstalled,true);assert.equal(a.batches(),1);assert.equal(snapshot(f.sql,true),after);
});
test('default flags, actor, exact command/packet/date/DB/source/approval binding all denied before any batch',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const a=await armed(f);const before=snapshot(f.sql,true);
 const rejects=[{actor:buyer},{actor:{...owner,uid:'other-owner'}},{env:{...a.env,BUSINESS_COMMUNITY_INSTALL_READY:undefined}},{env:{...a.env,BUSINESS_COMMUNITY_READY:'1'}},{env:{...a.env,APP_ENV:'preview'}},{env:{...a.env,BUSINESS_UI_READY:'0'}},{command:{...a.command,arbitrarySQL:'DELETE FROM bo_orders'}},{command:{...a.command,confirmInstall:false}},{command:{...a.command,approvalDigest:'f'.repeat(64)}},{env:{...a.env,BUSINESS_COMMUNITY_INSTALL_DB_ID:'wrong'}},{now:now+7200001}];
 for(const x of rejects){assert.equal((await installCommunitySchema({...a.input,...x})).ok,false);assert.equal(a.batches(),0);}
 assert.equal(snapshot(f.sql,true),before);assert.equal(await communityInstallOffer({...a.input,actor:buyer}),null);
});
test('injected fault before and after frozen phase and before final release assertion rolls all state back; no retained fence or partial tables',async t=>{
 for(const fault of [0,2,3,5,12,24,29,30,31,32,33]){
  const f=fixture();try{const a=await armed(f);const before=snapshot(f.sql,true);a.setFault(fault);
   const r=await installCommunitySchema(a.input);assert.equal(r.ok,false,'fault '+fault);assert.equal(a.batches(),1);assert.equal(snapshot(f.sql,true),before);assert.equal(f.sql.prepare('SELECT phase FROM bo_release_gate').get().phase,'active');assert.deepEqual(namespace(f.sql),[]);
  }finally{f.sql.close();}
 }
});
test('committed response lost is recovered by exact durable readback, no automatic repeat',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const a=await armed(f);const before=snapshot(f.sql);a.setLost();
 const r=await installCommunitySchema(a.input);assert.equal(r.ok,true);assert.equal(a.batches(),1);assert.equal(snapshot(f.sql),before);
 assert.equal((await inspectCommunityMigration(f.db,a.metadata)).state,'installed_fresh_off');
 assert.equal((await communityInstallStatus({...a.input,command:{type:'community_schema_install_status'}})).schemaReady,true);
});
test('unknown namespace, stale source and external freeze or namespace introduced just before atomic batch fail closed, race state preserved',async t=>{
 for(const mutation of [
  f=>f.sql.exec("CREATE TABLE BO_COMMUNITY_UNKNOWN(x TEXT)"),
  f=>f.sql.exec("UPDATE bo_release_gate SET phase='frozen'"),
  f=>f.sql.prepare("UPDATE bo_release_gate SET source_sha=?").run('f'.repeat(64)),
  f=>f.sql.exec("UPDATE bo_release_gate SET writer_fence_verified=0"),
 ]){
  const f=fixture();try{const a=await armed(f);let after;a.beforeBatch(()=>{mutation(f);after=snapshot(f.sql,true);});
   assert.equal((await installCommunitySchema(a.input)).ok,false);assert.equal(a.batches(),1);assert.equal(snapshot(f.sql,true),after);
  }finally{f.sql.close();}
 }
});
test('actual owner-authenticated admin HTTP schema install; buyer, arbitrary SQL, cross origin, expired token and missing gate denied',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const a=await armed(f);
 const auth=(uid,time=now/1000)=>'Bearer e30.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'password'},sub:uid,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:now/1000,auth_time:time,exp:now/1000+3600})).toString('base64url')+'.Zml4dHVyZQ';
 const transport=async(url,options)=>{const c=JSON.parse(Buffer.from(JSON.parse(options.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,emailVerified:true}]});};
 const call=(uid,c,opts={})=>businessHttp({request:new Request((opts.origin??BUSINESS_ORIGIN)+'/api/business/admin',{method:'POST',headers:{origin:opts.origin??BUSINESS_ORIGIN,'sec-fetch-site':'same-origin','content-type':'application/json',authorization:auth(uid,opts.time)},body:JSON.stringify(c)}),env:opts.env??a.env},{clock:()=>now,transport});
 for(const r of [await call(buyer.uid,a.command),await call(owner.uid,{...a.command,sql:'DROP TABLE bo_orders'}),await call(owner.uid,a.command,{origin:'https://other.example'}),await call(owner.uid,a.command,{time:now/1000-3601}),await call(owner.uid,a.command,{env:{...a.env,BUSINESS_COMMUNITY_INSTALL_READY:'0'}})])assert.notEqual(r.status,200);
 assert.equal(a.batches(),0);
 const st=await call(owner.uid,{type:'community_schema_install_status'});assert.equal(st.status,200);assert.equal((await st.json()).schemaReady,false);
 const r=await call(owner.uid,a.command);assert.equal(r.status,200);assert.equal((await r.json()).checkout,'OFF');assert.equal(a.batches(),1);
 assert.equal((await inspectCommunityMigration(f.db,a.metadata)).state,'installed_fresh_off');
});

test('owner UI is hidden until explicit armed inventory offer and only invokes fixed install action; failed action checks exact read-only status',async()=>{
 const {readFile}=await import('node:fs/promises');const ui=await readFile(new URL('../original/admin-runtime.mjs',import.meta.url),'utf8');
 assert.match(ui,/groupInstallPanel\.hidden=true/);assert.match(ui,/renderGroupInstall\(inventory\.communityInstallOffer\?\?null\)/);assert.match(ui,/!groupInstallAck\.checked/);
 assert.equal((ui.match(/type:\s*'community_schema_install'/g)||[]).length,1);assert.equal((ui.match(/type:\s*'community_schema_install_status'/g)||[]).length,1);assert.match(ui,/function logout\(\)\{renderGroupInstall\(null\)/);
});

test('Free-plan HTTP boundary provides only the fixed reviewed Live D1 ID when duplicate variable is absent; exact digest unchanged',async()=>{
 const {communityInstallRuntimeEnv,REVIEWED_LIVE_COMMUNITY_DATABASE_ID}=await import('../server/business/community-install-runtime-env.mjs');
 const f=fixture();try{
  const a=await armed(f,{databaseId:REVIEWED_LIVE_COMMUNITY_DATABASE_ID});delete a.env.BUSINESS_COMMUNITY_INSTALL_DB_ID;
  const cfg=communityInstallRuntimeEnv(a.env);
  assert.equal(cfg.BUSINESS_COMMUNITY_INSTALL_DB_ID,REVIEWED_LIVE_COMMUNITY_DATABASE_ID);
  assert.equal(cfg.BUSINESS_COMMUNITY_INSTALL_DIGEST,a.env.BUSINESS_COMMUNITY_INSTALL_DIGEST);
  const before=snapshot(f.sql);
  assert.equal((await installCommunitySchema({...a.input,env:cfg})).ok,true);
  assert.equal(snapshot(f.sql),before);assert.equal(a.batches(),1);
  for(const overrides of [{BUSINESS_COMMUNITY_INSTALL_READY:'0'},{BUSINESS_COMMUNITY_INSTALL_PACKET:'{}'},{BUSINESS_COMMUNITY_INSTALL_DB_ID:'unrelated-qa'},{BUSINESS_COMMUNITY_INSTALL_PACKET:JSON.stringify({databaseId:'01234567-89ab-cdef-0123-456789abcdef'})}]){const base={...a.env,...overrides};assert.equal(communityInstallRuntimeEnv(base),base);}
 }finally{f.sql.close()}
});
