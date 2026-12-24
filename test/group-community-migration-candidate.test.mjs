import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {community,COMMUNITY_POLICY} from '../server/business/community.mjs';
import {communityMigrationPlan,communityMigrationNames,inspectCommunityMigration} from '../server/business/community-migration-plan.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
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
test('plan is immutable, reviewed metadata pinned, additive and not auto-executed',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const before=snapshot(f.sql,true);
 assert.throws(()=>plan.statements.push({}));assert.throws(()=>plan.statements[0].params.push('x'));
 for(const q of plan.statements)assert.match(q.sql,/^(CREATE (?:UNIQUE )?(?:TABLE|INDEX|TRIGGER) bo_community_|INSERT INTO bo_community_)/);
 assert.ok(plan.statements.every(s=>!/^\s*(BEGIN|COMMIT|ROLLBACK|ALTER|DROP|DELETE|UPDATE)\b/i.test(s.sql)));
 await assert.rejects(communityMigrationPlan({...metadata,reviewedCommit:'main'}),/invalid_community_migration_metadata/);
 assert.deepEqual(await inspectCommunityMigration(f.db,metadata),{ok:true,state:'empty_frozen'});assert.equal(f.writes(),0);assert.equal(snapshot(f.sql,true),before);
 assert.equal(await checkoutEnabled(f.db),false);
});
test('atomic migration on actual production-shaped schema preserves every unrelated table, row, trigger and existing sequence',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const before=snapshot(f.sql);
 f.syntheticBatch();
 assert.equal(snapshot(f.sql),before);assert.deepEqual(namespace(f.sql),communityMigrationNames);
 const state=await inspectCommunityMigration(f.db,metadata);assert.equal(state.ok,true);assert.equal(state.state,'installed_fresh_off');assert.deepEqual({...state.counts},{requests:0,members:0,posts:0,reports:0,receipts:0});
 assert.equal(await checkoutEnabled(f.db),false);
 assert.deepEqual(f.sql.prepare("SELECT enabled,version,policy FROM bo_community_config").get(),Object.assign(Object.create(null),{enabled:0,version:0,policy:COMMUNITY_POLICY}));
 const full=snapshot(f.sql,true);
 assert.throws(()=>f.syntheticBatch());assert.equal(snapshot(f.sql,true),full);
 assert.throws(()=>f.sql.prepare('UPDATE bo_community_migration_manifest SET installed_at=1').run(),/immutable_community_migration_manifest/);
 assert.throws(()=>f.sql.prepare('DELETE FROM bo_community_migration_manifest').run(),/immutable_community_migration_manifest/);
 assert.equal((await inspectCommunityMigration(f.db,{...metadata,reviewedCommit:'d'.repeat(40)})).state,'manifest_mismatch');
 assert.equal(snapshot(f.sql,true),full);
});
test('preflight/commit reject active or missing fence, wrong scope and stale source pin; no partial schema survives',async t=>{
 for(const [name,mutate,p] of [
 ['active',sql=>sql.exec("UPDATE bo_release_gate SET phase='active'"),plan],
 ['archive missing',sql=>sql.exec("UPDATE bo_release_gate SET archive_verified=0"),plan],
 ['writer fence missing',sql=>sql.exec("UPDATE bo_release_gate SET writer_fence_verified=0"),plan],
 ['scope absent',sql=>sql.exec("DELETE FROM bo_scope"),plan],
 ['stale source',()=>{},await communityMigrationPlan({...metadata,archiveSha:'f'.repeat(64)})]
 ]){
  const f=fixture();try{mutate(f.sql);const before=snapshot(f.sql,true);assert.throws(()=>f.syntheticBatch(p),/community_migration_scope_or_fence_unconfirmed/,name);assert.equal(snapshot(f.sql,true),before,name);assert.deepEqual(namespace(f.sql),[],name);assert.equal(await checkoutEnabled(f.db),false);}finally{f.sql.close();}
 }
});
test('unknown namespace collision, expected object collision and injected partial batch all leave original data untouched',async t=>{
 for(const [mutate,failAt] of [[sql=>{sql.exec('CREATE TABLE bo_community_unrelated_synthetic(x TEXT); INSERT INTO bo_community_unrelated_synthetic VALUES(\'keep\')');},-1],[sql=>{sql.exec('CREATE TABLE bo_community_config(x TEXT);INSERT INTO bo_community_config VALUES(\'keep\')');},-1],[sql=>{sql.exec('CREATE TABLE BO_COMMUNITY_Unknown(x TEXT)');},-1],[()=>{},Math.floor(plan.statements.length/2)]]){
  const f=fixture();try{mutate(f.sql);const before=snapshot(f.sql,true);const names=namespace(f.sql);assert.throws(()=>f.syntheticBatch(plan,{failAt}));assert.equal(snapshot(f.sql,true),before);assert.deepEqual(namespace(f.sql),names);if(names.length)assert.equal((await inspectCommunityMigration(f.db,metadata)).state,'namespace_conflict');}finally{f.sql.close();}
 }
});
test('post-install readback rejects schema tampering and mismatched manifest without auto-repair',async t=>{
 const f=fixture();t.after(()=>f.sql.close());f.syntheticBatch();
 f.sql.exec("DROP TRIGGER bo_community_receipt_guard");const before=snapshot(f.sql,true);
 assert.deepEqual(await inspectCommunityMigration(f.db,metadata),{ok:false,state:'namespace_conflict'});assert.equal(snapshot(f.sql,true),before);assert.equal(f.writes(),0);
});
test('through actual authenticated HTTP: deployment and operational OFF independent of checkout; pause, opt-out and owner audit do not touch other records',async t=>{
 const f=fixture();t.after(()=>f.sql.close());f.syntheticBatch();
 f.sql.exec("UPDATE bo_release_gate SET phase='active'");const before=snapshot(f.sql);let n=0;
 const auth=uid=>'Bearer e30.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'password'},sub:uid,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:now/1000,auth_time:now/1000,exp:now/1000+3600})).toString('base64url')+'.Zml4dHVyZQ';
 const transport=async(url,options)=>{assert.equal(new URL(url).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(options.body).idToken.split('.')[1],'base64url'));assert.ok([owner.uid,buyer.uid,other.uid].includes(c.sub));return Response.json({users:[{localId:c.sub,emailVerified:true}]});};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner.uid,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:f.db};
 const call=(uid,c,route='community')=>businessHttp({request:new Request(BUSINESS_ORIGIN+'/api/business/'+route,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'sec-fetch-site':'same-origin','content-type':'application/json',...(uid?{authorization:auth(uid)}:{})},body:JSON.stringify(c)}),env},{clock:()=>now,transport});
 const write=(type,extra={})=>({type,op:'OP-'+String(++n).padStart(32,'0'),...extra});
 const body=async response=>{assert.equal(response.status,200);return response.json()};
 assert.equal((await call(buyer.uid,{type:'status'})).status,404);
 env.BUSINESS_COMMUNITY_READY='1';
 assert.equal((await call(null,{type:'status'})).status,401);
 assert.equal((await body(await call(buyer.uid,{type:'status'}))).enabled,false);
 assert.equal((await call(buyer.uid,write('request'))).status,503);
 assert.notEqual((await call(buyer.uid,write('configure',{enabled:true,version:0}))).status,200);
 assert.equal((await call(buyer.uid,{},'checkout')).status,503);
 assert.equal((await body(await call(owner.uid,write('configure',{enabled:true,version:0})))).enabled,1);
 await body(await call(buyer.uid,write('request')));
 const pending=(await body(await call(owner.uid,{type:'requests'}))).rows;
 assert.equal(pending.length,1);assert.ok(!('uid' in pending[0]));
 await body(await call(owner.uid,write('invite',{request:pending[0].id})));
 assert.notEqual((await call(other.uid,write('join',{consent:COMMUNITY_POLICY}))).status,200);
 await body(await call(buyer.uid,write('join',{consent:COMMUNITY_POLICY})));
 const posted=await body(await call(buyer.uid,write('submit',{text:'SYNTHETIC Group message'})));
 const page={type:'feed',after:0,limit:20};assert.equal((await body(await call(buyer.uid,page))).rows.length,0);
 await body(await call(owner.uid,write('moderate',{post:posted.post,version:0,decision:'approved'})));
 assert.equal((await body(await call(buyer.uid,page))).rows.length,1);
 assert.notEqual((await call(other.uid,page)).status,200);
 await body(await call(owner.uid,write('configure',{enabled:false,version:1})));
 assert.equal((await body(await call(buyer.uid,page))).rows.length,0);
 assert.equal((await call(buyer.uid,write('submit',{text:'Disabled'}))).status,503);
 const leave=write('leave');await body(await call(buyer.uid,leave));assert.equal((await body(await call(buyer.uid,leave))).replayed,true);
 assert.equal(f.sql.prepare('SELECT text FROM bo_community_posts WHERE post_id=?').get(posted.post).text,'[removed]');
 assert.equal((await body(await call(buyer.uid,{type:'status'}))).member,false);
 const audit=f.sql.prepare("SELECT role,action,payload,result,uid FROM bo_community_receipts ORDER BY at,op").all();
 assert.deepEqual(audit.filter(r=>r.role==='owner').map(x=>x.action),['configure','invite','moderate','configure']);
 assert.ok(audit.every(r=>r.payload===null&&/^[a-f0-9]{64}$/.test(r.uid)&&!r.result.includes('SYNTHETIC Group message')));
 assert.equal((await inspectCommunityMigration(f.db,metadata)).state,'installed_paused');
 assert.equal(await checkoutEnabled(f.db),false);
 assert.equal((await call(buyer.uid,{},'checkout')).status,503);
 assert.equal(snapshot(f.sql),before);
});
