import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,approval,NOW} from './variant-topology-production-candidate.test.mjs';
import {installGeneralTopologySchema,generalInstallDigest} from '../server/business/general-topology-install.mjs';
import {generalTopologyNamespace} from '../server/business/variant-topology-general.mjs';
import {topologyNamespace} from '../server/business/variant-topology.mjs';
import {BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
const actor={scope:BUSINESS_SCOPE,role:'owner',uid:approval.ownerUid,identityVerified:true};
async function init(){const f=fixture({large:true});await f.install();const packet={ownerUid:actor.uid,sourceSha:approval.sourceSha,backupSha:'e'.repeat(64),reviewedCommit:'f'.repeat(40),bookmarkSha:'c'.repeat(64),day:new Date(NOW).toISOString().slice(0,10)},digest=await generalInstallDigest(packet);const env={...f.env,BUSINESS_VARIANT_GENERAL_INSTALL_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'0',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_GENERAL_INSTALL_PACKET:JSON.stringify(packet),BUSINESS_VARIANT_GENERAL_INSTALL_DIGEST:digest},command={type:'variant_topology_general_install',approvalDigest:digest,confirmInstall:true};const call=(extra={})=>installGeneralTopologySchema({db:f.db,actor,env,command,now:NOW,...extra});return {f,env,command,call};}
const snapshot=f=>JSON.stringify(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'bo_variant_general_*' ORDER BY name").all().map(({name})=>[name,f.sql.prepare("SELECT * FROM "+name+" ORDER BY 1").all()]));
test('general additive installation is default-off, only exact owner and same-day packet permitted; retry idempotent',async t=>{
 const {f,env,command,call}=await init();t.after(()=>f.sql.close());
 const before=f.snapshot(),old=snapshot(f);
 assert.equal((await call({env:{...env,BUSINESS_VARIANT_GENERAL_INSTALL_READY:'0'}})).status,403);
 assert.equal((await call({actor:{...actor,uid:'different'}})).status,403);
 assert.equal((await call({env:{...env,BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1'}})).status,403);
 assert.equal((await call({now:NOW+86400000})).status,409);
 assert.equal((await call({command:{...command,approvalDigest:'1'.repeat(64)}})).status,409);
 assert.equal((await call({command:{...command,confirmInstall:false}})).status,400);
 assert.equal(f.snapshot(),before);
 const result=await call();assert.equal(result.ok,true,JSON.stringify(result));assert.equal(await generalTopologyNamespace(f.db),'installed');assert.equal(await topologyNamespace(f.db),'installed');assert.equal(snapshot(f),old);
 const once=f.snapshot();assert.equal((await call()).alreadyInstalled,true);assert.equal(f.snapshot(),once);
});
test('failed DDL batch rolls back every new object; same-batch gate fence rejects concurrent checkout change',async t=>{
 const {f,call}=await init();t.after(()=>f.sql.close());const original=f.db.batch;const before=f.snapshot();
 f.db.batch=rows=>original([...rows.slice(0,4),f.db.prepare('SELECT missing_fault()'),...rows.slice(4)]);
 assert.equal((await call()).status,409);assert.equal(f.snapshot(),before);assert.equal(await generalTopologyNamespace(f.db),'empty');
 f.db.batch=rows=>{f.sql.exec("UPDATE bo_release_gate SET phase='frozen' WHERE singleton=1");return original(rows)};
 assert.equal((await call()).status,409);assert.equal(await generalTopologyNamespace(f.db),'empty');
});
test('namespace conflict untouched; no guessed repair',async t=>{
 const {f,call}=await init();t.after(()=>f.sql.close());f.sql.exec('CREATE TABLE bo_variant_general_unknown(x)');const before=f.snapshot();assert.equal((await call()).status,409);assert.equal(f.snapshot(),before);
});
test('owner HTTP route uses verified actor and exact install-only authorization',async t=>{
 const {f,env,command}=await init();t.after(()=>f.sql.close());const before=f.snapshot();
 assert.equal((await f.api(command,{env,token:null})).status,401);
 assert.equal((await f.api(command,{env,token:f.token({sub:'other-shopper'})})).status,403);
 assert.equal(f.snapshot(),before);
 const r=await f.api(command,{env});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.data.schemaReady,true);assert.equal(await generalTopologyNamespace(f.db),'installed');
});
