import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,op} from './variant-topology-production-candidate.test.mjs';
import {installReleaseSeal} from '../server/business/release-gate-seal.mjs';
const key=x=>JSON.stringify([x.productId,x.variantKey]);
const cmd=(r,counted)=>({productId:r.productId,variantKey:r.variantKey,counted,expectedVersion:r.version});
const read=async f=>(await f.api({type:'inventory_view'})).data.rows;
test('workbook: 423 synthetic rows in 22 bounded batches, exact physical counts including zero, reconciliation and unchanged historical data',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,{sourceSha:'a'.repeat(64),movementCount:f.counts.length});
 const opening=JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all());const orders=JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all());
 const before=await read(f);assert.equal(before.length,423);
 const rows=before.map((r,i)=>cmd(r,i%7===0?0:(i%35)+1));const size=20;
 for(let i=0;i<rows.length;i+=size){const p={type:'count',id:op(20000+i),rows:rows.slice(i,i+size)};const receipt=await f.api(p);assert.equal(receipt.status,200,JSON.stringify(receipt));assert.equal(receipt.data.id,p.id);const movement=receipt.data.events;assert.equal(movement.length,p.rows.filter(r=>r.counted>0).length);for(const r of movement){const target=p.rows.find(x=>key(x)===key(r));assert.equal(r.after,target.counted);}}
 const fresh=await read(f);assert.equal(fresh.length,rows.length);
 for(const r of fresh){assert.equal(r.openingCountConfirmed,1);assert.equal(r.available,rows.find(x=>key(x)===key(r)).counted);}
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),opening);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),orders);
 assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
});
test('workbook: lost response recovered by exact operation ID; multi-SKU stale display is not a failed save; zero confirmed on inventory',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const old=await read(f),p={type:'count',id:op(30000),rows:[cmd(old[2],0),cmd(old[3],5)]};
 const response=await f.api(p);assert.equal(response.status,200); // simulate lost response
 const recovered=await f.api({type:'operation_recover',id:p.id});assert.equal(recovered.status,200);assert.equal(recovered.data.id,p.id);
 const retry=await f.api(p);assert.equal(retry.status,200);assert.equal(retry.data.replayed,true);
 const changed=await f.api({...p,rows:[cmd(old[2],1),cmd(old[3],5)]});assert.equal(changed.status,409);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts WHERE id=?').get(p.id).n,1);
 const fresh=await read(f);assert.equal(fresh[2].openingCountConfirmed,1);assert.equal(fresh[2].available,0);assert.equal(fresh[3].available,5);
});
test('workbook: cross-SKU stale version rejects entire batch and duplicate key rejects',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const old=await read(f);await f.api({type:'count',id:op(40000),rows:[cmd(old[3],9)]});const snap=f.snapshot();
 const stale=await f.api({type:'count',id:op(40001),rows:[cmd(old[2],1),cmd(old[3],5)]});assert.equal(stale.status,409);assert.equal(f.snapshot(),snap);
 const duplicate=await f.api({type:'count',id:op(40002),rows:[cmd(old[2],1),cmd(old[2],1)]});assert.equal(duplicate.status,409);assert.equal(f.snapshot(),snap);
});

import {buildWorkbookPlan,makeWorkbookJournal,runWorkbookJournal} from '../client/workbook-count-ui.mjs';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const workbook=rows=>({schema:'tlm-physical-count-v1',rows:rows.map((r,i)=>({sku:r.sku,name:r.name,variantKey:r.variantKey,before:r.available,confirmed:r.openingCountConfirmed,counted:i%4===0?0:i%16+1}))});
test('workbook planning: unknown/stale/duplicate/negative and checkout-on inventory rejected; zero is explicit',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const rows=await read(f),sheet=workbook(rows);
 const inventory={ok:true,rows},plan=buildWorkbookPlan(sheet,inventory);assert.equal(plan.length,6);assert.equal(plan[0].counted,0);
 for(const bad of [{...sheet,rows:[...sheet.rows,sheet.rows[0]]},{...sheet,rows:[{...sheet.rows[0],before:9}]},{...sheet,rows:[{...sheet.rows[0],sku:'UNKNOWN'}]},{...sheet,rows:[{...sheet.rows[0],counted:-1}]},{...sheet,rows:[{...sheet.rows[0],counted:''}]}])assert.throws(()=>buildWorkbookPlan(bad,inventory));
 assert.throws(()=>buildWorkbookPlan(sheet,{ok:true,rows:rows.map(r=>({...r,openingCountConfirmed:null}))}));
});
test('workbook runner: complete full-size fixture, exact receipts, no extra inventory reads, retain journal after lost response',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,{sourceSha:'a'.repeat(64),movementCount:f.counts.length});
 const rows=await read(f),plan=buildWorkbookPlan(workbook(rows),{ok:true,rows});let n=50000,j=makeWorkbookJournal(plan,()=>op(n++)),saved=JSON.stringify(j),lost=true,reads=0;
 const send=async c=>{const r=(await f.api(c)).data;if(c.type==='inventory_view')reads++;if(lost&&c.type==='count'){lost=false;throw Error('lost')};return r};
 const persist=j=>{saved=JSON.stringify(j)};
 await assert.rejects(()=>runWorkbookJournal(j,{send,persist}),/lost/);
 assert.equal(JSON.parse(saved).batches[0].receipt,null);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts').get().n,1);
 j=JSON.parse(saved);const result=await runWorkbookJournal(j,{send,persist});assert.equal(result.count,423);assert.equal(result.confirmed,423);assert.equal(reads,1);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts').get().n,22);
 assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
});
test('actual owner Admin entry: file preview, checkbox, cross-SKU save, lost response and same operation recovery, Checkout OFF',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());await installReleaseSeal(f.db,{sourceSha:'a'.repeat(64),movementCount:f.counts.length});
 const rows=await read(f),sheet=workbook(rows.slice(0,25));const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox']});t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true}),sent=[],errors=[];let lost=true;p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
 const origin='https://www.tolimolimyanmar.com';
 await p.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('/accounts:signInWithPassword'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({localId:'synthetic-owner-only',idToken:f.token().slice(7)})});
 if(u.origin!==origin)return route.abort();
 if(u.pathname==='/api/business/admin'){const c=JSON.parse(q.postData());sent.push(c);const r=await f.api(c,{token:q.headers().authorization});if(c.type==='count'&&r.data.ok&&lost){lost=false;return route.abort();}return route.fulfill({status:r.status,contentType:'application/json',body:JSON.stringify(r.data)});}
 const path=u.pathname==='/admin/'?'admin/index.html':u.pathname.slice(1);if(!/^(admin|original|client|css)\//.test(path)||path.includes('..'))return route.abort();try{return route.fulfill({status:200,contentType:path.endsWith('.webmanifest')?'application/manifest+json':path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'image/png',body:await readFile(new URL('../'+path,import.meta.url))});}catch{return route.abort();}
 });
 await p.goto(origin+'/admin/');await p.getByLabel('Owner email').fill('qa-stock@example.com');await p.getByLabel('Owner password').fill('synthetic-fixture');await p.getByRole('button',{name:'Owner login',exact:true}).click();await p.locator('#adminModal.active').waitFor();await p.locator('#ownerMobileSection').selectOption('stockTab');
 const panel=p.locator('#tlmWorkbookCount');await panel.locator('summary').click();await panel.getByLabel('Stock ရေတွက်ဖိုင် JSON').fill(JSON.stringify(sheet));const start=sent.length;
 await panel.getByRole('button',{name:'Stock ဖိုင် တိုက်စစ်မည်',exact:true}).click();await panel.getByText(/စစ်ပြီး: 25 ကြောင်း/).waitFor();
 assert.equal(sent.slice(start).filter(c=>c.type==='count').length,0);
 const save=panel.getByRole('button',{name:'အတည်ပြု၍ Stock အစုလိုက် သိမ်းမည်'});assert.equal(await save.isDisabled(),true);await panel.getByRole('checkbox').check();await save.click();await panel.getByText(/Stock မပြီးသေးပါ/).waitFor();assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts').get().n,1);
 await panel.getByRole('button',{name:'ကျန် Stock သိမ်းဆည်းမှု ပြန်စစ်၍ ဆက်လုပ်မည်'}).click();await panel.getByText(/Stock 25 ကြောင်း.*အတည်ပြုပြီးပါပြီ/).waitFor();
 const count=sent.slice(start).filter(c=>c.type==='count');assert.equal(count.length,3);assert.deepEqual(count[0],count[1]);assert.equal(count[2].rows.length,5);assert.equal(sent.slice(start).filter(c=>c.type==='inventory_view').length,2);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts').get().n,2);
 const result=await read(f);for(const a of sheet.rows){const row=result.find(x=>x.sku===a.sku&&x.variantKey===a.variantKey);assert.equal(row.available,a.counted);assert.equal(row.openingCountConfirmed,1)}
 assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
 assert.equal(await p.locator('#openingRecountStatus button').isDisabled(),true);
 const dl=p.waitForEvent('download');await panel.getByText('အတည်ပြု Stock မှတ်တမ်း JSON ထုတ်မည်',{exact:true}).click();const downloaded=await dl;assert.match(downloaded.suggestedFilename(),/Receipt.json/);await panel.getByRole('button',{name:'မှတ်တမ်း ထုတ်ပြီးပါပြီ၊ ပြီးဆုံးမည်'}).click();assert.equal(await p.evaluate(()=>localStorage.getItem('tlm-live-workbook-count-v1')),null);assert.deepEqual(errors,[]);
});
test('opening-only command rejects new checkout mode, metadata drift and zero count confirmation drift',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const old=await read(f);const plan=buildWorkbookPlan(workbook(old),{ok:true,rows:old}),j=makeWorkbookJournal(plan,()=>op(80000)),p=j.batches[0].command;
 // A zero physical count changes confirmation without changing stock version.
 let z=await f.api({type:'count',id:op(80001),rows:[cmd(old[0],0)]});assert.equal(z.status,200);
 let snap=f.snapshot();assert.equal((await f.api(p)).status,409);assert.equal(f.snapshot(),snap);
 const fresh=await read(f),p2=makeWorkbookJournal(buildWorkbookPlan(workbook(fresh),{ok:true,rows:fresh}),()=>op(80002)).batches[0].command;
 await f.api({type:'metadata',id:op(80003),productId:fresh[1].productId,expectedMetadataVersion:fresh[1].metadataVersion,fields:{name:'SYNTHETIC edited'}});snap=f.snapshot();assert.equal((await f.api(p2)).status,409);assert.equal(f.snapshot(),snap);
 const before=await read(f);const ordinary={type:'count',id:op(80004),rows:before.map(x=>cmd(x,x.available))};assert.equal((await f.api(ordinary)).status,200);
 const pre=await read(f),next=makeWorkbookJournal(buildWorkbookPlan(workbook(pre),{ok:true,rows:pre}),()=>op(80005)).batches[0].command;
 f.sql.exec('UPDATE bo_stock_opening_mode SET checkout_enabled=1');snap=f.snapshot();assert.equal((await f.api(next)).status,409);assert.equal(f.snapshot(),snap);
});
