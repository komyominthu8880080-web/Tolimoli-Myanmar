import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,approval,NOW,op} from './variant-topology-production-candidate.test.mjs';
import {generalSchema} from '../server/business/variant-topology-general.mjs';
import {historySchema} from '../server/business/variant-topology-history.mjs';
import {reallocationSchema,proposeReallocation} from '../server/business/variant-stock-reallocation.mjs';
import {emergencySchema,emergencyInitialInsert,emergencySchemaReady} from '../server/business/checkout-emergency.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
const ok=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r};
const initial=async(p=7)=>{
 const f=fixture({safeExtra:2,reviewPending:true});
 await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));await f.db.batch(reallocationSchema.map(q=>f.db.prepare(q)));await f.db.batch([...emergencySchema,emergencyInitialInsert].map(q=>f.db.prepare(q)));
 const productId='SYN-P'+p,sku='SYN-SKU-'+p;
 ok(await f.call({type:'count',id:op(4000),rows:[{productId,variantKey:'',counted:10,expectedVersion:1}]}));
 return {f,productId,sku};
};
const proposal=async({f,productId,sku},colors=[{name:'Black',counted:6},{name:'White',counted:4},{name:'Pink',counted:0}],id=op(4001))=>{
 const p=f.sql.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").get(productId),s=f.sql.prepare("SELECT qty,version FROM bo_stock WHERE product_id=? AND variant_key=''").get(productId);
 return proposeReallocation({...approval,productId,sku,expectedMetadataVersion:p.version,expectedStockVersion:s.version,colors},p.body,id);
};
const apply=(f,p,steps=[])=>f.db.batch([f.db.prepare(p.sql).bind(...p.args),...steps,f.db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(p.intent.id,approval.ownerUid,JSON.stringify(p.intent),JSON.stringify(p.plan),JSON.stringify(p.result),NOW)]);
const rows=(f,id)=>f.sql.prepare('SELECT variant_key,qty,version FROM bo_stock WHERE product_id=? ORDER BY variant_key').all(id).map(x=>[x.variant_key,x.qty,x.version]);
const oldHistory=f=>JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all());
test('V4 positive blank stock transfer conserves stock, ledger and opening count proof',async t=>{
 const x=await initial(7);const {f,productId}=x;t.after(()=>f.sql.close());
 const before=oldHistory(f),opening=JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),prior=f.sql.prepare("SELECT * FROM bo_admin_movements WHERE receipt_id=?").all(op(4000));
 const sum=f.sql.prepare('SELECT sum(qty) n FROM bo_stock').get().n,p=await proposal(x);await apply(f,p);
 assert.deepEqual(rows(f,productId),[['Black',6,1],['Pink',0,0],['White',4,1]]);
 assert.equal(f.sql.prepare('SELECT sum(qty) n FROM bo_stock').get().n,sum);
 assert.equal(f.sql.prepare("SELECT sum(after_qty-before_qty) n FROM bo_variant_reallocation_movements WHERE receipt_id=?").get(p.intent.id).n,0);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed r JOIN bo_stock s USING(product_id,variant_key) WHERE s.product_id=?").get(productId).n,3);
 assert.deepEqual(f.sql.prepare("SELECT * FROM bo_admin_movements WHERE receipt_id=?").all(op(4000)),prior);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),opening);
 assert.equal(oldHistory(f),before);assert.equal(await checkoutEnabled(f.db),false);
 const snap=f.snapshot();await assert.rejects(()=>apply(f,p));assert.equal(f.snapshot(),snap);
 assert.throws(()=>f.sql.exec('DELETE FROM bo_variant_reallocation_retired'),/immutable_variant_topology_evidence/);
});
test('V4 wrong totals, stale versions, injected failure and dependency guards fail atomically',async t=>{
 const x=await initial();const {f,productId}=x;t.after(()=>f.sql.close());
 for(const cols of [[{name:'Black',counted:9}],[{name:'Black',counted:11}]]){const p=await proposal(x,cols),before=f.snapshot();await assert.rejects(()=>apply(f,p));assert.equal(f.snapshot(),before);}
 const p=await proposal(x);const before=f.snapshot();
 // Simulate an intervening count that changes the stock after proposal.
 ok(await f.call({type:'count',id:op(4002),rows:[{productId,variantKey:'',counted:11,expectedVersion:2}]}));
 const changed=f.snapshot();await assert.rejects(()=>apply(f,p));assert.equal(f.snapshot(),changed);assert.notEqual(changed,before);
 const fresh=await proposal(x,[{name:'Black',counted:6},{name:'White',counted:5}],op(4003));
 f.sql.exec("CREATE TRIGGER synthetic_reallocation_fail BEFORE INSERT ON bo_stock WHEN NEW.variant_key='White' BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
 const snap=f.snapshot();await assert.rejects(()=>apply(f,fresh));assert.equal(f.snapshot(),snap);f.sql.exec('DROP TRIGGER synthetic_reallocation_fail');
 // Active order reference inserted within the atomic batch must also block.
 const order={id:'SYN-NEW-V4',items:[{id:productId,sku:x.sku,name:'SYNTHETIC',qty:1,color:'',price:100}],payment:'COD',total:100,status:'Pending'};
 await assert.rejects(()=>apply(f,fresh,[f.db.prepare('INSERT INTO bo_orders VALUES(?,?,0)').bind(order.id,JSON.stringify(order))]));assert.equal(f.snapshot(),snap);
 await apply(f,fresh);assert.deepEqual(rows(f,productId),[['Black',6,1],['White',5,1]]);
});
test('V4 exact historical blank pending source remains immutable',async t=>{
 const x=await initial(2);const {f,productId}=x;t.after(()=>f.sql.close());const old=oldHistory(f),p=await proposal(x);await apply(f,p);assert.equal(oldHistory(f),old);assert.deepEqual(rows(f,productId),[['Black',6,1],['Pink',0,0],['White',4,1]]);
});

test('V4 HTTP exact owner review, total mismatch, conversion, recovery and ledger',async t=>{
 const {f,productId,sku}=await initial(2);t.after(()=>f.sql.close());const env={...f.env,BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:approval.sourceSha,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:approval.backupSha,BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:approval.reviewedCommit,BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12',BUSINESS_VARIANT_REALLOCATION_POLICY:JSON.stringify({reviewReady:true,convertReady:true,backupSha:approval.backupSha,reviewedCommit:approval.reviewedCommit,targets:[{productId,sku}]})};
 const review={type:'variant_topology_reallocation_review',productId,expectedSKU:sku,expectedMetadataVersion:1,expectedStockVersion:2,colors:[{name:'Black',counted:6},{name:'White',counted:4}]},call=(c,extra={})=>f.api(c,{env,...extra});
 assert.equal((await f.api(review)).status,403);assert.equal((await call(review,{token:null})).status,401);assert.equal((await call({...review,productId:'SYN-P7'})).status,403);
 const selfService={...env,BUSINESS_VARIANT_REALLOCATION_POLICY:JSON.stringify({...JSON.parse(env.BUSINESS_VARIANT_REALLOCATION_POLICY),targets:'all_eligible'})};
 assert.equal((await call({type:'product_view',productId:'SYN-P7'},{env:selfService})).data.reallocationReviewEnabled,true);
 assert.equal((await call(review,{env:selfService,token:f.token({sub:'another-shopper'})})).status,403);

 assert.equal((await call({...review,colors:[{name:'Black',counted:11}]})).data.code,'reallocation_total_mismatch');
 const prior=oldHistory(f),r=ok((await call(review)).data);assert.equal(r.eligible,true,JSON.stringify(r));assert.equal(r.blankQty,10);
 const c={...review,type:'variant_topology_reallocate',id:op(4100),approvedAt:r.approvedAt,approvalDigest:r.approvalDigest,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true};
 assert.equal((await call({...c,approvalDigest:'0'.repeat(64)})).data.ok,false);
 const z=ok((await call(c)).data);assert.equal(z.total,10);assert.equal(z.events.reduce((n,e)=>n+e.delta,0),0);
 assert.equal(ok((await call(c)).data).replayed,true);assert.equal(ok((await f.api({type:'operation_recover',id:c.id})).data).replayed,true);
 const ledger=ok((await call({type:'ledger_view'})).data);assert.equal(ledger.movements.filter(x=>x.ref===c.id).length,3);
 assert.equal(oldHistory(f),prior);
 const enroll={id:op(4101),type:'legacy_enroll',orderId:'SYN-PENDING',expectedVersion:-1,physicalStatus:'packed',paymentReview:'uncollected_cod',evidence:'synthetic physical check',openingTreatment:'counted_and_reserve_now',priorReturnsConfirmedNone:true};
 assert.equal((await f.call(enroll)).ok,false);
 ok(await f.call({...enroll,colorMappings:[{productId,variantKey:'Black',qty:1}],confirmLegacyColorMapping:true}));assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id=? AND variant_key='Black'").get(productId).qty,5);
 assert.equal(oldHistory(f),prior);
});
test('V4 existing positive stock can split after checkout enabled with no order dependencies',async t=>{
 const x=await initial(7);const {f,productId}=x;t.after(()=>f.sql.close());
 const uncounted=f.sql.prepare("SELECT product_id,variant_key,version FROM bo_stock WHERE product_id<>?").all(productId);
 ok(await f.call({type:'count',id:op(4200),rows:uncounted.map(r=>({productId:r.product_id,variantKey:r.variant_key,counted:0,expectedVersion:r.version}))}));
 ok(await f.call({type:'stock_recount_activate',confirmAllCounts:true}));assert.equal(await checkoutEnabled(f.db),false);ok(await f.call({type:'checkout_emergency_set',id:op(4201),expectedVersion:0,paused:false,confirm:true}));assert.equal(await checkoutEnabled(f.db),true);
 const before=f.sql.prepare('SELECT sum(qty) n FROM bo_stock').get().n,p=await proposal(x);await apply(f,p);
 assert.equal(await checkoutEnabled(f.db),true);assert.equal(f.sql.prepare('SELECT sum(qty) n FROM bo_stock').get().n,before);ok(await f.call({type:'checkout_emergency_set',id:op(4202),expectedVersion:1,paused:true,confirm:true}));assert.equal(await checkoutEnabled(f.db),false);assert.equal(f.sql.prepare('SELECT sum(qty) n FROM bo_stock').get().n,before);assert.equal(await emergencySchemaReady(f.db),true);
});
test('V4 newly created colorless product with recorded stock can use same conservation guard',async t=>{
 const {f}=await initial(7);t.after(()=>f.sql.close());
 const productId='SYN-NEW-STOCK',sku='SYN-NEW-STOCK-SKU';
 ok(await f.call({type:'create_product',id:op(4300),productId,fields:{sku,name:'SYNTHETIC product',price:1000,cost:500},colors:[]}));
 ok(await f.call({type:'count',id:op(4301),rows:[{productId,variantKey:'',counted:10,expectedVersion:0}]}));
 const p=await proposal({f,productId,sku},[{name:'Black',counted:6},{name:'White',counted:4}],op(4302));await apply(f,p);assert.deepEqual(rows(f,productId),[['Black',6,1],['White',4,1]]);
});

test('V4 mobile and desktop product form conserves count and uses exact owner HTTP',async t=>{
 const {readFile}=await import('node:fs/promises');const {createRequire}=await import('node:module');const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const origin='https://www.tolimolimyanmar.com',markup=(await readFile(new URL('../admin/index.html',import.meta.url),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,'');
 const module=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');
 for(const width of [390,1440]){
  const {f,productId,sku}=await initial(7);try{
   const env={...f.env,BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:approval.sourceSha,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:approval.backupSha,BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:approval.reviewedCommit,BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12',BUSINESS_VARIANT_REALLOCATION_POLICY:JSON.stringify({reviewReady:true,convertReady:true,backupSha:approval.backupSha,reviewedCommit:approval.reviewedCommit,targets:[{productId,sku}]})};
   const page=await browser.newPage({viewport:{width,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(u.pathname==='/client/existing-product-ui.mjs')return route.fulfill({contentType:'text/javascript',body:module});return route.abort();});
   const sent=[];await page.exposeFunction('syntheticOwnerSend',async c=>{sent.push(c);return (await f.api(c,{env})).data;});await page.goto(origin+'/admin/');
   await page.evaluate(async pid=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,onNotice:t=>window.currentNotice=t});const i=await syntheticOwnerSend({type:'inventory_view'});window.ui.render(i.rows,i.categories,i.categoryVersion);await window.ui.open(pid);},productId);
   const panel=page.locator('#tlmRestrictedVariantPanel'),draft=page.locator('#tlmGeneralColorDraft');await panel.waitFor();await draft.fill('Black | 5\nWhite | 4');
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByText('အရောင်အလိုက် စုစုပေါင်းနှင့် လက်ရှိ Stock တူရပါမည်။',{exact:false}).waitFor();
   assert.equal(sent.filter(c=>c.type==='variant_topology_reallocation_review').length,0);
   await draft.fill('Black | ၆\nWhite | ၄');await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();
   await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).click();
   await page.waitForFunction(()=>window.currentNotice?.includes('စုစုပေါင်း Stock 10 ခု မပြောင်းပါ။'),{},{timeout:15000});
   assert.deepEqual(rows(f,productId),[['Black',6,1],['White',4,1]]);assert.equal(sent.filter(c=>c.type==='variant_topology_reallocate').length,1);assert.equal(errors.length,0,errors.join('\n'));await page.close();
  }finally{f.sql.close();}
 }
});
test('V4 install-only owner authorization is additive and rolls back on failure',async t=>{
 const {reallocationInstallDigest}=await import('../server/business/reallocation-topology-install.mjs');
 const {reallocationNamespace}=await import('../server/business/variant-stock-reallocation.mjs');
 const f=fixture();t.after(()=>f.sql.close());await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));
 const packet={ownerUid:approval.ownerUid,sourceSha:approval.sourceSha,backupSha:approval.backupSha,reviewedCommit:approval.reviewedCommit,bookmarkSha:'d'.repeat(64),day:new Date(NOW).toISOString().slice(0,10)},approvalDigest=await reallocationInstallDigest(packet),env={...f.env,BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'0',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_REALLOCATION_POLICY:JSON.stringify({installPacket:packet,installDigest:approvalDigest})},c={type:'variant_topology_reallocation_install',approvalDigest,confirmInstall:true};
 const call=(c,extra={})=>f.api(c,{env,...extra});
 const snapshot=()=>JSON.stringify(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'bo_variant_reallocation_*' ORDER BY name").all().map(({name})=>[name,f.sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const before=snapshot();
 assert.equal((await f.api(c)).status,403);assert.equal((await call(c,{token:null})).status,401);assert.equal((await call(c,{env:{...env,BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1'}})).status,403);
 assert.equal((await call({...c,approvalDigest:'0'.repeat(64)})).status,409);
 assert.equal((await call({type:'inventory_view'})).data.generalInstallOffer.kind,'reallocation');
 const old=f.db.batch;f.db.batch=rows=>old([...rows.slice(0,4),f.db.prepare('SELECT synthetic_fault()'),...rows.slice(4)]);
 assert.equal((await call(c)).status,409);assert.equal(await reallocationNamespace(f.db),'empty');assert.equal(snapshot(),before);
 f.db.batch=old;assert.equal(ok((await call(c)).data).schemaReady,true);assert.equal(await reallocationNamespace(f.db),'installed');assert.equal(snapshot(),before);assert.equal(ok((await call(c)).data).alreadyInstalled,true);
});

test('integrated V4 and emergency separately approved installers coexist; synthetic file backup restores exact schemas, data and receipt guards',async t=>{
 const {backup,DatabaseSync}=await import('node:sqlite');
 const {mkdtemp,copyFile,rm,readFile}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {createHash}=await import('node:crypto');
 const {reallocationInstallDigest}=await import('../server/business/reallocation-topology-install.mjs');
 const {reallocationNamespace}=await import('../server/business/variant-stock-reallocation.mjs');
 const {emergencySchemaDigest,emergencyInstallDigest}=await import('../server/business/checkout-emergency-install.mjs');
 const f=fixture({safeExtra:2,reviewPending:true});t.after(()=>f.sql.close());
 const dir=await mkdtemp(join(tmpdir(),'tlm-synthetic-local-recovery-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));
 const packet={ownerUid:approval.ownerUid,sourceSha:approval.sourceSha,backupSha:approval.backupSha,reviewedCommit:approval.reviewedCommit,bookmarkSha:'d'.repeat(64),day:new Date(NOW).toISOString().slice(0,10)};
 const vd=await reallocationInstallDigest(packet),em={...packet,schemaSha:await emergencySchemaDigest()},ed=await emergencyInstallDigest(em);
 const baseEnv={...f.env,BUSINESS_UI_READY:'1',BUSINESS_VARIANT_TOPOLOGY_REVIEW_READY:'0',BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY:'0',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'0',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0'};
 const venv={...baseEnv,BUSINESS_VARIANT_REALLOCATION_POLICY:JSON.stringify({installPacket:packet,installDigest:vd})};
 const eenv={...baseEnv,BUSINESS_VARIANT_REALLOCATION_POLICY:'',BUSINESS_CHECKOUT_EMERGENCY_INSTALL_POLICY:JSON.stringify({installPacket:em,installDigest:ed})};
 const vc={type:'variant_topology_reallocation_install',approvalDigest:vd,confirmInstall:true},ec={type:'checkout_emergency_install',approvalDigest:ed,confirmInstall:true};
 const businessSnapshot=()=>JSON.stringify(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'bo_checkout_emergency_v1*' AND name NOT GLOB 'bo_variant_reallocation_*' ORDER BY name").all().map(({name})=>[name,f.sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const before=businessSnapshot();assert.equal((await f.api(ec,{env:{...eenv,BUSINESS_VARIANT_REALLOCATION_POLICY:venv.BUSINESS_VARIANT_REALLOCATION_POLICY}})).status,403);
 ok((await f.api(vc,{env:venv})).data);ok((await f.api(ec,{env:eenv})).data);assert.equal(businessSnapshot(),before);assert.equal(await checkoutEnabled(f.db),false);assert.equal(await reallocationNamespace(f.db),'installed');assert.equal(await emergencySchemaReady(f.db),true);
 const productId='SYN-P7',sku='SYN-SKU-7';ok(await f.call({type:'count',id:op(4800),rows:[{productId,variantKey:'',counted:10,expectedVersion:1}]}));
 const p=await proposal({f,productId,sku},[{name:'Black',counted:6},{name:'White',counted:4}],op(4801));await apply(f,p);
 const snapshot=sql=>{
  const objects=sql.prepare("SELECT name,type,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY name").all();
  const tables=objects.filter(x=>x.type==='table').map(({name})=>[name,sql.prepare('SELECT * FROM '+name).all().map(v=>JSON.stringify(v)).sort()]);
  return JSON.stringify({objects,tables});
 };
 const sha=v=>createHash('sha256').update(v).digest('hex'),expected=sha(snapshot(f.sql)),backupFile=join(dir,'backup.sqlite'),restoredFile=join(dir,'restored.sqlite');
 await backup(f.sql,backupFile);const physicalSha=sha(await readFile(backupFile));await copyFile(backupFile,restoredFile);
 // Intervening synthetic action must survive in original (no broad restore).
 ok(await f.call({type:'create_product',id:op(4802),productId:'SYN-AFTER-BACKUP',fields:{sku:'SYN-NEW-BACKUP',name:'Synthetic',price:1000,cost:500},colors:[]}));
 assert.notEqual(sha(snapshot(f.sql)),expected);const later=sha(snapshot(f.sql)),restored=new DatabaseSync(restoredFile);
 try{
  assert.equal(sha(await readFile(restoredFile)),physicalSha);assert.equal(sha(snapshot(restored)),expected);
  assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(restored.prepare("SELECT count(*) n FROM bo_orders WHERE historical=1").get().n,f.sql.prepare("SELECT count(*) n FROM bo_orders WHERE historical=1").get().n);
  assert.equal(restored.prepare("SELECT sum(qty) n FROM bo_stock").get().n,10);assert.equal(restored.prepare("SELECT paused,version FROM bo_checkout_emergency_v1").get().paused,1);
  assert.throws(()=>restored.exec("UPDATE bo_checkout_emergency_v1 SET paused=0,version=1"));assert.equal(sha(snapshot(restored)),expected);
  assert.equal(sha(snapshot(f.sql)),later);assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_documents WHERE key='SYN-AFTER-BACKUP'").get().n,1);
  console.log('LOCAL SYNTHETIC backup physical SHA256='+physicalSha+' logical SHA256='+expected+' later source SHA256='+later+' sqlite integrity=ok; original newer receipt retained; restored separate copy only');
 }finally{restored.close()}
});
