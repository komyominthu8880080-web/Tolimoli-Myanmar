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
test('install offer appears only in armed authenticated inventory response, reports installed without another write',async t=>{
 const {f,env,command}=await init();t.after(()=>f.sql.close());const before=f.snapshot();
 const off=await f.api({type:'inventory_view'},{env:{...env,BUSINESS_VARIANT_GENERAL_INSTALL_READY:'0'}});assert.equal(off.status,200);assert.equal(off.data.generalInstallOffer,undefined);
 const offer=await f.api({type:'inventory_view'},{env});assert.equal(offer.data.generalInstallOffer.approvalDigest,command.approvalDigest);assert.equal(offer.data.generalInstallOffer.schemaReady,false);assert.equal(f.snapshot(),before);
 assert.equal((await f.api(command,{env})).status,200);
 const done=f.snapshot(),result=await f.api({type:'inventory_view'},{env});assert.deepEqual(result.data.generalInstallOffer,{schemaReady:true});assert.equal(f.snapshot(),done);
});
test('actual owner install-only panel remains hidden by default and calls exact installer at 390 and 1440',async t=>{
 const {readFile}=await import('node:fs/promises');const {createRequire}=await import('node:module');const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const origin='https://www.tolimolimyanmar.com',markup=(await readFile(new URL('../admin/index.html',import.meta.url),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,''),module=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');
 for(const width of [390,1440]){
  const {f,env,command}=await init();try{const old=snapshot(f),p=await browser.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(u.pathname==='/client/existing-product-ui.mjs')return route.fulfill({contentType:'text/javascript',body:module});return route.abort()});
  const sent=[];await p.exposeFunction('syntheticOwnerSend',async c=>{sent.push(c);return (await f.api(c,{env})).data});await p.goto(origin+'/admin/');
  await p.evaluate(async()=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend});const i=await syntheticOwnerSend({type:'inventory_view'});window.inv=i;window.ui.render(i.rows,i.categories,i.categoryVersion);});
  const panel=p.locator('#tlmGeneralInstallPanel');assert.equal(await panel.isVisible(),false);
  await p.evaluate(()=>window.ui.render(window.inv.rows,window.inv.categories,window.inv.categoryVersion,window.inv.generalInstallOffer));await panel.waitFor();
  const button=panel.getByRole('button',{name:'အတည်ပြု၍ စနစ်ပြင်ဆင်မည်'});assert.equal(await button.isEnabled(),false);
  await panel.locator('input[type=checkbox]').check();await button.click();await panel.getByText('အရောင်ခွဲစနစ် ပြင်ဆင်ပြီးပါပြီ။ Stock မပြောင်းပါ။ Checkout OFF ဖြစ်နေဆဲ။').waitFor();
  assert.deepEqual(sent.filter(x=>x.type==='variant_topology_general_install'),[command]);assert.equal(await generalTopologyNamespace(f.db),'installed');assert.equal(snapshot(f),old);assert.equal(errors.length,0,errors.join('\n'));await p.close();
  }finally{f.sql.close();}
 }
});
