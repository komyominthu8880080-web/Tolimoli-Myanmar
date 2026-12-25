import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,op} from './variant-topology-production-candidate.test.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN,legacyReleaseSQL,sealedReleaseSQL,sealedReleaseParams,releaseActive} from '../server/business/release-gate.mjs';
import {releaseSealSchema,releaseSealInsert,installReleaseSeal} from '../server/business/release-gate-seal.mjs';
const legacy=f=>f.sql.prepare(legacyReleaseSQL).get(BUSINESS_SCOPE)?.ready===1;
const target=f=>({sourceSha:'a'.repeat(64),movementCount:f.counts.length});
const opening=f=>JSON.stringify(f.sql.prepare("SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key").all());
const rows=f=>JSON.stringify(f.sql.prepare("SELECT * FROM bo_stock ORDER BY product_id,variant_key").all());
test('release seal: 423 opening rows, one durable proof, same inventory and old order data; no movement scan in runtime plan',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());const baseline=f.snapshot(),orig=opening(f),stock=rows(f);
 assert.equal(await releaseActive(f.db),true);assert.equal(f.counts.length,423);
 await installReleaseSeal(f.db,target(f));
 assert.equal(opening(f),orig);assert.equal(rows(f),stock);
 const after=JSON.parse(f.snapshot()).filter(x=>x[0]!=='bo_release_proof_v1');assert.deepEqual(after,JSON.parse(baseline));
 assert.equal(f.sql.prepare('SELECT movement_count FROM bo_release_proof_v1').get().movement_count,423);
 let queries=[];const db={prepare(sql){queries.push(sql);return f.db.prepare(sql)}};
 for(let i=0;i<3;i++)assert.equal(await releaseActive(db),legacy(f));
 assert.equal(queries.length,3);assert.ok(queries.every(q=>q===sealedReleaseSQL));
 const plan=f.sql.prepare('EXPLAIN QUERY PLAN '+sealedReleaseSQL).all(...sealedReleaseParams).map(x=>x.detail).join('\n');
 assert.doesNotMatch(plan,/bo_opening_movements/);assert.match(plan,/SEARCH p USING INTEGER PRIMARY KEY/);
 console.log('Local query plan (not billed Cloudflare metrics):\n'+plan);
 await assert.rejects(()=>installReleaseSeal(f.db,target(f)));
});
test('release seal: rejects INSERT/REPLACE, UPDATE and DELETE against proof and both sealed opening tables',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,target(f));
 const baseline=f.snapshot();
 for(const sql of [
 "INSERT INTO bo_opening_movements VALUES('unexpected','',1)",
 "INSERT OR REPLACE INTO bo_opening_movements VALUES('SYN-P1','',999)",
 "UPDATE bo_opening_movements SET opening_qty=1",
 "DELETE FROM bo_opening_movements",
 "INSERT OR REPLACE INTO bo_opening_receipt SELECT * FROM bo_opening_receipt",
 "UPDATE bo_opening_receipt SET counts='[]'",
 "DELETE FROM bo_opening_receipt",
 "INSERT OR REPLACE INTO bo_release_proof_v1 SELECT * FROM bo_release_proof_v1",
 "UPDATE bo_release_proof_v1 SET movement_count=1",
 "DELETE FROM bo_release_proof_v1",
 ]) assert.throws(()=>f.sql.exec(sql),/sealed_opening_evidence|immutable_release_proof|release_proof_unconfirmed|immutable_opening/);
 assert.equal(f.snapshot(),baseline);assert.equal(await releaseActive(f.db),true);
});
test('release seal: invalid or frozen gate and wrong count fail atomically without partial installation',async()=>{
 for(const bad of ["UPDATE bo_release_gate SET phase='frozen'","UPDATE bo_release_gate SET archive_verified=0","UPDATE bo_release_gate SET writer_fence_verified=0","UPDATE bo_release_gate SET source_sha='"+'d'.repeat(64)+"'","INSERT INTO bo_opening_movements VALUES('unexpected','',0)","DELETE FROM bo_scope"]){
 const f=fixture();try{f.sql.exec(bad);const baseline=f.snapshot();assert.equal(legacy(f),false);await assert.rejects(()=>installReleaseSeal(f.db,target(f)));assert.equal(f.snapshot(),baseline);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_release_proof_v1*'").get().n,0);assert.equal(await releaseActive(f.db),false)}finally{f.sql.close()}
 }
});
test('release seal: every readiness call rechecks current scope, phase, flags and source, including freeze during API read',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,target(f));
 for(const [change,restore] of [
 ["UPDATE bo_release_gate SET phase='frozen'","UPDATE bo_release_gate SET phase='active'"],
 ["UPDATE bo_release_gate SET archive_verified=0","UPDATE bo_release_gate SET archive_verified=1"],
 ["UPDATE bo_release_gate SET writer_fence_verified=0","UPDATE bo_release_gate SET writer_fence_verified=1"],
 ["UPDATE bo_release_gate SET source_sha='"+'e'.repeat(64)+"'","UPDATE bo_release_gate SET source_sha='"+'a'.repeat(64)+"'"],
 ["DELETE FROM bo_scope","INSERT INTO bo_scope VALUES('tolimoli-business-live-v1')"]
 ]){f.sql.exec(change);assert.equal(await releaseActive(f.db),legacy(f));assert.equal(await releaseActive(f.db),false);f.sql.exec(restore);assert.equal(await releaseActive(f.db),true);}
 let n=0;
 const db={prepare(q){const p=f.db.prepare(q);if(q!==sealedReleaseSQL)return p;return {bind(...args){const inner=p.bind(...args);return {async first(){if(++n===2)f.sql.exec("UPDATE bo_release_gate SET phase='frozen'");return inner.first()}}}}},batch:f.db.batch};
 const response=await f.api({type:'inventory_product_view',productId:'SYN-P4'},{env:{...f.env,TLM_BUSINESS_DB:db}});
 assert.equal(response.status,503);assert.equal(response.data.code,'release_not_active');assert.ok(n>=2);
});
test('release seal: actual owner Stock count/recovery/scoped inventory; unchanged old write trigger and Checkout OFF',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,target(f));
 const old=opening(f);const command={type:'count',id:op(8172),rows:[{productId:'SYN-P4',variantKey:'',counted:2,expectedVersion:1}]};
 assert.equal((await f.api(command)).status,200);
 assert.equal((await f.api(command)).status,200);
 assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id='SYN-P4'").get().qty,2);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_admin_receipts WHERE id=?").get(command.id).n,1);
 const inventory=await f.api({type:'inventory_product_view',productId:'SYN-P4'});assert.equal(inventory.status,200);assert.equal(inventory.data.rows[0].available,2);
 assert.equal((await f.api({type:'inventory_product_view',productId:'SYN-P4'},{token:null})).status,401);
 assert.equal(opening(f),old);assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
 f.sql.exec("UPDATE bo_release_gate SET phase='frozen'");assert.equal((await f.api({...command,id:op(8173)})).status,503);
});
test('release seal: empty proof falls back, arbitrary database failure propagates, no broad error suppression',async t=>{
 const f=fixture();t.after(()=>f.sql.close());for(const s of releaseSealSchema)f.sql.exec(s);assert.equal(await releaseActive(f.db),true);
 await assert.rejects(()=>releaseActive({prepare(){throw Error('D1 quota exceeded')}}),/D1 quota exceeded/);
 f.sql.prepare(releaseSealInsert).run(target(f).sourceSha,target(f).movementCount);assert.equal(await releaseActive(f.db),true);
});

test('release seal: dropping an immutable guard falls back to the original full check, not a stale seal',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,target(f));
 f.sql.exec("DROP TRIGGER bo_release_proof_v1_bo_opening_movements_insert");
 f.sql.exec("INSERT INTO bo_opening_movements VALUES('unexpected','',0)");
 assert.equal(legacy(f),false);assert.equal(await releaseActive(f.db),false);
});

test('release seal: exact reviewed target required, Checkout ON and same-count incorrect opening mapping cannot be sealed',async()=>{
 for(const kind of ['wrong-target','wrong-count','checkout-on','wrong-mapping']){
  const f=fixture();try{
   const expected=target(f);
   if(kind==='wrong-target')expected.sourceSha='a'.repeat(63)+'b';
   if(kind==='wrong-count')expected.movementCount++;
   if(kind==='checkout-on'){const count=await f.call({type:'count',id:op(9998),rows:f.counts.map(c=>({productId:c.productId,variantKey:c.variantKey,counted:0,expectedVersion:1}))});assert.equal(count.ok,true);f.sql.exec("UPDATE bo_stock_opening_mode SET checkout_enabled=1");}
   if(kind==='wrong-mapping'){f.sql.exec("DROP TRIGGER bo_opening_movement_no_update");f.sql.exec("UPDATE bo_opening_movements SET opening_qty=1 WHERE product_id='SYN-P1'");}
   const baseline=f.snapshot();await assert.rejects(()=>installReleaseSeal(f.db,expected));
   assert.equal(f.snapshot(),baseline);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_release_proof_v1*'").get().n,0);
  }finally{f.sql.close();}
 }
});

test('release seal: actual public storefront browse remains available, Checkout remains blocked, frozen release fails closed',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());
 const request=(path,body)=>new Request(BUSINESS_ORIGIN+'/api/business/'+path,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'content-type':'application/json'},body:JSON.stringify(body)});
 const before=await f.http(request('browse',{after:''}));assert.equal(before.status,200);const baseline=await before.json();
 await installReleaseSeal(f.db,target(f));
 const after=await f.http(request('browse',{after:''}));assert.equal(after.status,200);assert.deepEqual(await after.json(),baseline);
 const unavailable=await f.http(request('catalog',{after:''}));assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).code,'physical_recount_required');
 f.sql.exec("UPDATE bo_release_gate SET phase='frozen'");assert.equal((await f.http(request('browse',{after:''}))).status,503);
});
