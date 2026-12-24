import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {variantTopologyTestHttp,TEST_ORIGIN,variantTestConfig} from '../server/variant-topology-test-http.mjs';import {DEDICATED_DB_ID,NOW,colors,readObjects,schemaHash,expectedSchemaHash,expectedMigratedSchemaHash,fixtureStatements} from '../server/variant-topology-rehearsal/fixture.mjs';
const owner='bckZYAKHSOce2BCK4qVSvYxILhm1',epoch=Math.floor(NOW/1000);
export const testToken=(x={})=>'e30.'+Buffer.from(JSON.stringify({sub:owner,aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test',iat:epoch,auth_time:epoch,exp:epoch+3600,firebase:{sign_in_provider:'password'},...x})).toString('base64url')+'.Zml4dHVyZQ';
const op=n=>'OP-'+String(n).padStart(32,'0');
const D1_LIMITS={length:2200000,sqlLength:100000,column:100,exprDepth:100,compoundSelect:5,vdbeOp:25000,functionArg:127,attach:0,likePatternLength:50,variableNumber:100,triggerDepth:10};
export function fixture({earlyFault=false,platform=false,depthWrongFault=false,lostDepth=false,strict=true}={}){
 const sql=new DatabaseSync(':memory:',strict?{limits:D1_LIMITS}:{});sql.exec('PRAGMA foreign_keys=ON');if(platform)sql.exec("CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value TEXT);INSERT INTO _cf_KV VALUES('platform','keep')");
 let requests=0,loseDepth=lostDepth;const batches=[];
 const run=(q,args)=>{const before=performance.now(),r=sql.prepare(q).all(...args),read=/^\s*(SELECT|WITH)/i.test(q);return {success:true,results:r,meta:{rows_read:read?Math.max(1,r.length):0,rows_written:read?0:Number(sql.prepare('SELECT changes() n').get().n),duration:performance.now()-before}}};
 const stmt=(q,args=[])=>({q,args,bind:(...p)=>stmt(q,p),all:async()=>{requests++;return run(q,args)},run:async()=>{requests++;return run(q,args)}});
 const db={prepare:stmt,batch:async rows=>{requests++;const fault=rows.some(r=>r.q.includes('SET probe=1')),depth=rows.some(r=>r.q==='DROP TRIGGER qa_restricted_variant_guard'),depthFault=depth&&rows.some(r=>r.q.includes('qa_variant_depth_migration_evidence VALUES')&&r.args[1]===0);batches.push({fault,depth,depthFault,length:rows.length});if(earlyFault&&fault||depthWrongFault&&depthFault)throw Error('unrelated error');sql.exec('BEGIN IMMEDIATE');try{const r=rows.map(x=>run(x.q,x.args));sql.exec('COMMIT');if(loseDepth&&depth&&!depthFault){loseDepth=false;throw Error('synthetic lost depth response');}return r;}catch(e){try{sql.exec('ROLLBACK')}catch{}throw e;}}};
 const forbidden=new Proxy({}, {get(){throw Error('other DB touched')}});
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2',QA_VARIANT_TOPOLOGY_ENABLED:'1',QA_VARIANT_TOPOLOGY_DB_ID:DEDICATED_DB_ID,QA_VARIANT_TOPOLOGY_DB:db,QA_GROUP_MIGRATION_DB:forbidden,TLM_REHEARSAL_DB:forbidden,TLM_BUSINESS_DB:forbidden};
 const transport=async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');assert.equal(new URL(u).pathname,'/v1/accounts:lookup');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,disabled:false}]})};
 const http=request=>variantTopologyTestHttp({request,env},{transport,clock:()=>NOW});
 const call=async(path,body={},opts={})=>{const r=await variantTopologyTestHttp({env:{...env,...opts.env},request:new Request((opts.host||TEST_ORIGIN)+'/api/variant-topology-test/'+path,{method:'POST',headers:{Origin:opts.origin||TEST_ORIGIN,'sec-fetch-site':'same-origin','Content-Type':'application/json',...(opts.authorization===null?{}:{Authorization:'Bearer '+(opts.authorization??testToken())})},body:JSON.stringify(body)})},{transport,clock:()=>NOW});return {status:r.status,data:await r.json()}};
 return {sql,db,env,call,http,batches,requests:()=>requests};
}
const setup={ack:'TEST ONLY VARIANT TOPOLOGY'},depthAck={ack:'TEST ONLY VARIANT DEPTH MIGRATION'};
const snapshot=sql=>JSON.stringify(sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name<>'qa_variant_depth_migration_evidence' ORDER BY name").all().map(({name})=>[name,sql.prepare('SELECT * FROM '+name).all()]));
const convert=(scenario='safe',id=op(1))=>({scenario,id,metadataVersion:2,stockVersion:1,colors,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true});
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.data.ok,true);return r.data};
test('exact TEST scope and dedicated UUID, disabled default and verified owner before database access',async t=>{
 const f=fixture();t.after(()=>f.sql.close());
 for(const opts of [{host:'https://www.tolimolimyanmar.com'},{origin:'https://wrong.test'},{env:{QA_VARIANT_TOPOLOGY_ENABLED:undefined}},{env:{QA_VARIANT_TOPOLOGY_DB_ID:'wrong'}},{env:{QA_VARIANT_TOPOLOGY_DB:undefined}},{env:{QA_GROUP_MIGRATION_DB:f.db}},{authorization:null},{authorization:testToken({sub:'other'})},{authorization:testToken({aud:'tolimoli-myanmar'})},{authorization:testToken({firebase:{sign_in_provider:'google.com'}})}])assert.ok([403,404].includes((await f.call('status',{},opts)).status));
 assert.equal(f.requests(),0);assert.equal((await f.call('status',{sql:'SELECT *'})).status,400);assert.equal(f.requests(),0);
});
test('unknown DB and wrong injected failure refuse without mutation',async t=>{
 const f=fixture();t.after(()=>f.sql.close());f.sql.exec("CREATE TABLE unrelated(x);INSERT INTO unrelated VALUES(1)");assert.equal((await f.call('setup',setup)).status,409);assert.equal(f.sql.prepare('SELECT x FROM unrelated').get().x,1);
 const g=fixture({earlyFault:true});t.after(()=>g.sql.close());assert.equal((await g.call('setup',setup)).data.code,'qa_atomic_rollback_unconfirmed');assert.equal((await readObjects(g.db)).length,0);
});
test('actual production-shaped 336/423/456 representative fixture; rollback, repeat, owner review, blocked history, conversion, distinct counts and receipt recovery',async t=>{
 const f=fixture({platform:true});t.after(()=>f.sql.close());
 assert.equal(ok(await f.call('status')).phase,'empty');const ready=ok(await f.call('setup',setup));assert.deepEqual(ready.fixture,{products:336,stockRows:423,orders:456});assert.equal(ready.rollbackVerified,true);assert.equal(ready.checkout,'OFF');assert.equal(ready.needsDepthMigration,true);assert.equal(await schemaHash(await readObjects(f.db)),expectedSchemaHash);assert.equal(f.batches.filter(x=>x.fault).length,1);
 assert.equal((await f.call('setup',setup)).data.code,'qa_setup_repeat_refused');assert.equal(f.sql.prepare('SELECT value FROM _cf_KV').get().value,'keep');
 assert.equal((await f.call('review',{scenario:'safe'})).data.code,'qa_depth_migration_required');assert.equal((await f.call('convert',convert())).data.code,'qa_depth_migration_required');const beforeDepth=snapshot(f.sql);const migrated=ok(await f.call('migrate-depth',depthAck));assert.equal(migrated.needsDepthMigration,false);assert.equal(migrated.depthRollbackVerified,true);assert.equal(await schemaHash(await readObjects(f.db)),expectedMigratedSchemaHash);assert.equal(snapshot(f.sql),beforeDepth);assert.equal(f.batches.filter(b=>b.depthFault).length,1);assert.equal(ok(await f.call('migrate-depth',depthAck)).alreadyMigrated,true);
 const a=ok(await f.call('review',{scenario:'safe'}));assert.equal(a.eligible,true,JSON.stringify(a));
 for(const s of ['pending','closed']){const b=ok(await f.call('review',{scenario:s}));assert.equal(b.eligible,false);assert.ok(b.blockers.includes('any_order_or_return_reference'));assert.equal((await f.call('convert',convert(s,op(s==='pending'?3:4)))).status,409)}
 const c=ok(await f.call('convert',convert()));assert.equal(c.state.converted,true);assert.ok(c.state.stock.every(x=>x.qty===0&&!x.countReceipt));assert.equal(c.state.receipt,op(1));assert.equal(c.state.checkout,'OFF');
 assert.equal((await f.call('count',{id:op(5),name:colors[0].name,counted:2,expectedVersion:0})).status,400);
 for(const [i,row] of colors.entries()){const r=ok(await f.call('count',{id:op(10+i),name:row.name,counted:row.counted,expectedVersion:0}));assert.equal(r.state.checkout,'OFF');}
 const final=ok(await f.call('status'));assert.equal(final.allCounted,true);assert.equal(final.protectedPreserved,true);assert.equal(final.stock.reduce((n,x)=>n+x.qty,0),1);assert.equal(new Set(final.stock.map(x=>x.countReceipt)).size,3);assert.equal(final.metrics.known,true);
 const replay=ok(await f.call('count',{id:op(10),name:colors[0].name,counted:1,expectedVersion:0}));assert.equal(replay.replayed,true);
 assert.equal((await f.call('count',{id:op(20),name:colors[0].name,counted:1,expectedVersion:0})).data.code,'count_unavailable');
 assert.equal(ok(await f.call('convert',convert())).replayed,true);
});
test('unexpected trigger/schema is refused before any conversion receipt, archive or stock mutation',async t=>{
 const f=fixture();t.after(()=>f.sql.close());ok(await f.call('setup',setup));ok(await f.call('migrate-depth',depthAck));f.sql.exec("CREATE TRIGGER qa_unexpected_fault BEFORE INSERT ON bo_stock WHEN NEW.product_id='P1' BEGIN SELECT RAISE(ABORT,'unknown'); END");
 assert.equal((await f.call('convert',convert())).status,409);assert.equal(f.sql.prepare("SELECT count(*) n FROM qa_restricted_variant_retired").get().n,0);assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_admin_receipts").get().n,0);assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id='P1' AND variant_key=''").get().qty,0);
});

test('migration rejects unknown fault, old fixture mutation and unauthenticated request; lost safe response recovers without reset',async t=>{
 const f=fixture({depthWrongFault:true});t.after(()=>f.sql.close());ok(await f.call('setup',setup));const before=snapshot(f.sql);
 assert.equal((await f.call('migrate-depth',depthAck,{authorization:null})).status,403);
 assert.equal((await f.call('migrate-depth',{})).status,400);
 assert.equal((await f.call('migrate-depth',depthAck)).data.code,'qa_depth_rollback_unconfirmed');
 assert.equal(snapshot(f.sql),before);assert.equal(await schemaHash(await readObjects(f.db)),expectedSchemaHash);
 const g=fixture({lostDepth:true});t.after(()=>g.sql.close());ok(await g.call('setup',setup));const old=snapshot(g.sql);const r=ok(await g.call('migrate-depth',depthAck));assert.equal(r.needsDepthMigration,false);assert.equal(snapshot(g.sql),old);assert.equal(ok(await g.call('migrate-depth',depthAck)).alreadyMigrated,true);
 const h=fixture();t.after(()=>h.sql.close());ok(await h.call('setup',setup));h.sql.exec("UPDATE bo_stock SET qty=1 WHERE product_id='P1' AND variant_key=''");const bad=snapshot(h.sql);assert.equal((await h.call('migrate-depth',depthAck)).status,409);assert.equal(snapshot(h.sql),bad);assert.equal(await schemaHash(await readObjects(h.db)),expectedSchemaHash);
});
import {legacyRestrictedGuardSQL} from '../server/variant-topology-rehearsal/legacy-restricted-guard.mjs';
import {restrictedVariantPreviewSchema,planRestrictedVariant} from '../server/variant-topology-rehearsal/production-source/restricted-variant-preview.mjs';
import {BUSINESS_SCOPE} from '../server/variant-topology-rehearsal/production-source/release-gate.mjs';
function guardQuery(ddl){
 const begin=ddl.indexOf('WITH t(pid,sku,mv,sv,oldBody) AS (SELECT '),end=ddl.indexOf(') SELECT CASE WHEN ',begin),last=ddl.lastIndexOf(' FROM t); END');
 assert.ok(begin>=0&&end>begin&&last>end);
 return 'WITH t(pid,sku,mv,sv,oldBody) AS (SELECT ?,?,?,?,?'+ddl.slice(end,last+7);
}
const oldQ=guardQuery(legacyRestrictedGuardSQL),nextQ=guardQuery(restrictedVariantPreviewSchema.find(x=>x.startsWith('CREATE TRIGGER qa_restricted_variant_guard ')));
const qFor=(sql,p='P1')=>{const body=sql.prepare('SELECT body FROM bo_documents WHERE key=?').get(p).body;return [p,'SKU-'+p.slice(1),2,1,body]};
test('exact old query and trigger reproduce actual limit, equivalent new flags and actual trigger execute under every D1 limit',async t=>{
 const f=fixture();t.after(()=>f.sql.close());ok(await f.call('setup',setup));assert.equal(f.sql.limits.exprDepth,100);assert.equal(f.sql.limits.compoundSelect,5);
 assert.throws(()=>f.sql.prepare(oldQ).all(...qFor(f.sql)),/Expression tree is too large/);
 const command={type:'variant_topology_convert',id:op(90),productId:'P1',expectedSKU:'SKU-1',expectedMetadataVersion:2,expectedStockVersion:1,colors,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true},actor={scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:'synthetic-variant-owner'};
 assert.deepEqual(Object.values(f.sql.prepare(nextQ).get(...qFor(f.sql))),[1,1,1,1,1,1,1]);
 // Actual Admin planner result is valid now, but old atomic trigger is not.
 const raw=(q,args=[])=>({first:async()=>f.sql.prepare(q).get(...args),bind:(...p)=>raw(q,p)});const {plan,result}=await planRestrictedVariant({db:{prepare:q=>raw(q)},actor,enabled:true,command});
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const args=[command.id,actor.uid,JSON.stringify(canonical(command)),JSON.stringify(plan),JSON.stringify(result),NOW];
 assert.throws(()=>f.sql.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').run(...args),/Expression tree is too large/);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts').get().n,0);
 const resultM=ok(await f.call('migrate-depth',depthAck));assert.equal(resultM.needsDepthMigration,false);
 f.sql.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').run(...args);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock WHERE product_id='P1' AND qty=0").get().n,3);
});
test('unrestricted old/new flags equivalent for known and malformed nested order, gift, admin-plan body/received/demand/legacy variants',async()=>{
 const variants=[
 null,{id:'bad',items:[{id:'P4',qty:1,isCombo:true,bundleItems:[{name:'unknown'},{id:'P5',color:''}]}]},
 {id:'bad',items:[{id:'P4',qty:1,isCombo:true,bundleItems:[{id:'P4'},{id:'P4'}]}]},
 {id:'bad',items:[{id:'P4',qty:1,color:''}],focGift:{name:'unknown'}},
 {id:'target',items:[{id:'SYN-COMBO',qty:1,isCombo:true,bundleItems:[{id:'P1'},{id:'P4'}]}]},
 {id:'good',items:[{id:'SYN-COMBO',qty:1,isCombo:true,bundleItems:[{id:'P4'},{id:'P5'}]}],focGift:{id:'P6',qty:1}},
 {admin:{orders:[{id:'X',version:0,beforeStatus:'pending',status:'pending',body:{items:[{id:'P4',qty:1,color:''}]},received:[],newDemand:[{productId:'P4',variantKey:'',qty:1}]}]}},
 {admin:{orders:[{id:'X',body:{items:[{id:'P4',qty:1,color:''}]},received:[{productId:'UNKNOWN',variantKey:'',sellable:1,damaged:0}]}]}},
 {admin:{orders:[{id:'X',body:{items:[{id:'P4',qty:1,color:''}]},received:[],newDemand:[{productId:'UNKNOWN',variantKey:'',qty:1}]}]}},
 {admin:{legacy:{state:{demand:[{productId:'UNKNOWN',variantKey:'',qty:1}],received:[]}}}}
 ];
 for(const v of variants){const a=fixture({strict:false});try{ok(await a.call('setup',setup));if(v?.admin){const plan={stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],...v.admin};a.sql.exec("DROP TRIGGER bo_admin_apply;DROP TRIGGER bo_admin_integration_apply;DROP TRIGGER bo_legacy_admin_apply;DROP TRIGGER bo_legacy_admin_guard");a.sql.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').run(op(75),'SYNTHETIC','{"type":"test"}',JSON.stringify(plan),'{}',NOW);}else if(v){a.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('ADDED',JSON.stringify(v));}
 const old=a.sql.prepare(oldQ).get(...qFor(a.sql)),n=a.sql.prepare(nextQ).get(...qFor(a.sql));assert.deepEqual(n,old,JSON.stringify(v));
 }finally{a.sql.close();}}
});

import {onRequest as middleware} from '../functions/_middleware.js';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
test('middleware keeps dedicated flag/UUID default denied and does not interfere with existing Group TEST route',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const invoke=(path,env=f.env,method='GET')=>middleware({request:new Request(TEST_ORIGIN+path,{method}),env,next:()=>new Response('next')});
 assert.equal((await invoke('/variant-topology-test')).status,200);assert.equal((await invoke('/variant-topology-test',{...f.env,QA_VARIANT_TOPOLOGY_ENABLED:undefined})).status,404);assert.equal((await invoke('/api/variant-topology-test/count',f.env,'GET')).status,404);assert.equal((await invoke('/api/variant-topology-test/unknown',f.env,'POST')).status,404);
 const groupEnv={...f.env,QA_GROUP_MIGRATION_ENABLED:'1',QA_GROUP_MIGRATION_DB_ID:'295626e2-9f5c-4dc1-99ab-32a5bcbfb4ad',QA_GROUP_MIGRATION_DB:{prepare(){throw Error('group DB read')},batch(){throw Error('group DB read')}}};
 assert.equal((await invoke('/group-migration-test',groupEnv)).status,200);
});
for(const width of [390,1440])test('hosted TEST page real Chromium '+width+'px with mock TEST Firebase and actual SQLite D1 adapter',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const b=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>b.close());const p=await b.newPage({viewport:{width,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const assets={'/variant-topology-test':['variant-topology-test.html','text/html'], '/variant-topology-test-assets/app.mjs':['variant-topology-test-assets/app.mjs','text/javascript'], '/variant-topology-test-assets/style.css':['variant-topology-test-assets/style.css','text/css']};
 await p.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname==='/v1/accounts:signInWithPassword'){return r.fulfill({json:{idToken:testToken()},headers:{'access-control-allow-origin':TEST_ORIGIN}})}
 if(u.origin!==TEST_ORIGIN)return r.abort();if(assets[u.pathname]){const [file,type]=assets[u.pathname];return r.fulfill({body:await readFile(new URL('../public/'+file,import.meta.url)),contentType:type});}
 if(u.pathname.startsWith('/api/variant-topology-test/')){const resp=await f.http(new Request(q.url(),{method:q.method(),headers:q.headers(),body:q.postData()}));return r.fulfill({status:resp.status,body:await resp.text(),headers:Object.fromEntries(resp.headers)})}
 return r.abort();});
 await p.goto(TEST_ORIGIN+'/variant-topology-test');await p.locator('#owner-email').fill('synthetic@example.test');await p.locator('#owner-password').fill('synthetic fixture only');await p.locator('#owner-login').click();await p.locator('#setup').waitFor();
 await p.locator('#ack').check();await p.locator('#init').click();await p.locator('#migration').waitFor({timeout:20000});await p.locator('#depth-ack').check();await p.locator('#depth-run').click();await p.locator('#workflow').waitFor({timeout:20000});
 await p.locator('#scenario').selectOption('pending');await p.locator('#review').click();await p.getByText(/ပြောင်းလို့မရ · any_order_or_return_reference/).waitFor();assert.equal(await p.locator('#edit').isVisible(),false);
 await p.locator('#scenario').selectOption('closed');await p.locator('#review').click();await p.getByText(/ပြောင်းလို့မရ · any_order_or_return_reference/).waitFor();
 await p.locator('#scenario').selectOption('safe');await p.locator('#review').click();await p.locator('#edit').waitFor();
 for(const [i,c] of colors.entries()){await p.getByLabel('အရောင်အမည်').nth(i).fill(c.name);await p.getByLabel('အရေအတွက်',{exact:true}).nth(i).fill(String(c.counted));}
 await p.locator('#physical').check();await p.locator('#no-map').check();await p.locator('#convert').click();await p.locator('#audit').getByText(/Conversion receipt:/).waitFor();
 for(const c of colors){const d=p.locator('#counts .card').filter({has:p.getByText(c.name,{exact:true})});await d.locator('button').click();await d.getByText(/Count receipt:/).waitFor();}
 await p.locator('#refresh').click();await p.getByText('TEST အခြေအနေ ပြန်စစ်ပြီးပါပြီ။').waitFor();assert.equal((await p.locator('#counts').innerText()).match(/Count receipt:/g).length,3);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.equal(errors.length,0);
});
