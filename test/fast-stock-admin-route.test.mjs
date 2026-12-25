import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fixture,approval,NOW} from './variant-topology-production-candidate.test.mjs';
import {generalSchema} from '../server/business/variant-topology-general.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://www.tolimolimyanmar.com';
test('exact owner Dashboard entry routes Stock color and all-color count buttons; existing historical guard and checkout OFF',async t=>{
 const f=fixture({safeExtra:2});t.after(()=>f.sql.close());
 const approval1=await f.install();let r=await f.call(f.convert(approval1));assert.equal(r.ok,true);
 await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));
 const env={...f.env,BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:approval.sourceSha,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:'c'.repeat(40),BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'4'};
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}),sent=[],errors=[];let failAfterCount=false,failScope=0;p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
 await p.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('/accounts:signInWithPassword'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({localId:approval.ownerUid,idToken:f.token().slice(7)})});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/api/business/admin'){const c=JSON.parse(q.postData());sent.push(c);if(c.type==='inventory_product_view'&&failScope>0){failScope--;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,code:'stock_read_unavailable'})});}const r=await f.api(c,{env,token:q.headers().authorization});if(c.type==='count'&&r.data.ok&&failAfterCount){failAfterCount=false;failScope=2;}return route.fulfill({status:r.status,contentType:'application/json',body:JSON.stringify(r.data)});}
  const path=u.pathname==='/admin/'?'admin/index.html':u.pathname.slice(1);if(!/^(admin|original|client|css)\//.test(path)||path.includes('..'))return route.abort();
  try{return route.fulfill({status:200,contentType:path.endsWith('.webmanifest')?'application/manifest+json':path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'image/png',body:await readFile(new URL('../'+path,import.meta.url))});}catch{return route.abort();}
 });
 await p.goto(origin+'/admin/');await p.getByLabel('Owner email').fill('qa-stock@example.com');await p.getByLabel('Owner password').fill('synthetic-fixture');await p.getByRole('button',{name:'Owner login',exact:true}).click();await p.locator('#adminModal.active').waitFor();
 await p.locator('#ownerMobileSection').selectOption('stockTab');await p.locator('#adminStockSearchInput').fill('SYN-SKU-1');
 const table=p.locator('#adminStockTableContainer');const start=sent.length;await table.getByRole('button',{name:'အရောင်အားလုံးရေတွက်မည်',exact:true}).first().click();
 const quick=p.locator('#tlmQuickCount');await quick.waitFor();assert.equal(await quick.locator('input').count(),3);
 for(const name of ['အကြည်','ပန်းရောင်','ခရမ်းရောင်'])await quick.getByLabel(name+' အရေအတွက်').fill(name==='အကြည်'?'1':'0');
 await quick.getByRole('button',{name:'အရောင်အားလုံး အတည်ပြုသိမ်းမည်'}).click();await quick.getByText('သိမ်းပြီးပါပြီ။').waitFor();
 assert.equal(f.sql.prepare("SELECT SUM(qty) n FROM bo_stock WHERE product_id='SYN-P1'").get().n,1);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='SYN-P1'").get().n,3);
 assert.equal(sent.filter(c=>c.type==='count').length,1);
 const stockCalls=sent.slice(start).filter(c=>c.type!=='logistics_view');
 assert.deepEqual(stockCalls.map(x=>x.type),['inventory_product_view','count','inventory_product_view']);
 assert.ok(stockCalls.filter(c=>c.type==='inventory_product_view').every(c=>c.productId==='SYN-P1'));
 assert.equal(await p.locator('#openingRecountStatus button').isDisabled(),true);
 assert.match(await p.locator('#openingRecountStatus').textContent(),/ဖတ်ထားသော Stock စာရင်း/);

 await p.locator('#stockAdjustmentModal [data-tlm-action="close:stockAdjustmentModal"]').click();await p.locator('#adminModal.active').waitFor();
 assert.equal(await table.getByText('✓ ရေတွက်ပြီး',{exact:true}).count(),3);
 const exportStart=sent.length;await p.getByRole('button',{name:'Stock Excel',exact:true}).click();
 await p.getByText('Stock အမှန်စာရင်းကို Refresh လုပ်ပြီးမှ Export ထုတ်ပါ။',{exact:true}).first().waitFor({state:'attached'});
 assert.equal(sent.length,exportStart);

 const clearRow=table.locator('tr').filter({has:p.getByText('အကြည်',{exact:true})});assert.match(await clearRow.textContent(),/အကြည်1/);
 const secondStart=sent.length;await clearRow.getByRole('button',{name:'အမှန်ရေတွက်မည်',exact:true}).click();
 await p.locator('#adjActionQty').fill('2');failAfterCount=true;
 await p.locator('[data-tlm-action="owner-stock-confirm"]').click();
 await p.getByText('Stock သိမ်းပြီးပါပြီ။ စာရင်းပြရန် Refresh လုပ်ပေးပါ။',{exact:true}).first().waitFor({state:'attached'});
 assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id='SYN-P1' AND variant_key='အကြည်'").get().qty,2);
 assert.equal(await p.evaluate(()=>localStorage.getItem('tlm-live-stock-pending-v1')),null);
 assert.deepEqual(sent.slice(secondStart).map(c=>c.type),['inventory_product_view','count','inventory_product_view','inventory_product_view']);
 await p.locator('#stockAdjustmentModal [data-tlm-action="close:stockAdjustmentModal"]').click();
 assert.match(await clearRow.textContent(),/Refresh လိုသည်/);
 assert.equal(await p.locator('#openingRecountStatus button').isDisabled(),true);
 const refreshStart=sent.length;await p.locator('#ownerWorkspaceRefresh').click();await p.waitForFunction(()=>!document.getElementById('ownerWorkspaceRefresh').disabled);
 assert.ok(sent.slice(refreshStart).some(x=>x.type==='inventory_view'));
 assert.match(await clearRow.textContent(),/အကြည်2/);


 await p.locator('#ownerMobileSection').selectOption('stockTab');await p.locator('#adminStockSearchInput').fill('SYN-SKU-7');
 await table.getByRole('button',{name:'အရောင်ထည့်မည်',exact:true}).click();await p.locator('#tlmRestrictedVariantPanel').waitFor();assert.equal(await p.locator('#editProductId').inputValue(),'SYN-P7');assert.equal(await p.locator('#tlmGeneralColorDraft').isVisible(),true);
 assert.equal(await p.locator('#ownerMobileSection').inputValue(),'productsTab');
 assert.equal(sent.filter(c=>c.type==='variant_topology_general_review'||c.type==='variant_topology_general_convert').length,0);
 const convertStart=sent.length;const panel=p.locator('#tlmRestrictedVariantPanel');await p.locator('#tlmGeneralColorDraft').fill('အကြည် | 1\nပန်းရောင် | 0');
 await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
 await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();
 await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).click();
 const conversionQuick=p.locator('#tlmQuickCount');await conversionQuick.waitFor();assert.equal(await conversionQuick.getByLabel('အကြည် အရေအတွက်').inputValue(),'1');assert.equal(await conversionQuick.getByLabel('ပန်းရောင် အရေအတွက်').inputValue(),'0');
 assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P7'").get().n,0);
 const conversionReads=sent.slice(convertStart).map(c=>c.type);
 assert.deepEqual(conversionReads,['variant_topology_general_review','variant_topology_general_convert','inventory_product_view','inventory_product_view']);
 await conversionQuick.getByRole('button',{name:'အရောင်အားလုံး အတည်ပြုသိမ်းမည်'}).click();await conversionQuick.getByText('သိမ်းပြီးပါပြီ။').waitFor();
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='SYN-P7'").get().n,2);
 assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P7'").get().n,1);
 assert.deepEqual(sent.slice(convertStart).map(c=>c.type),['variant_topology_general_review','variant_topology_general_convert','inventory_product_view','inventory_product_view','count','inventory_product_view']);

 assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode').get().checkout_enabled,0);
 assert.deepEqual(errors,[]);await p.close();
});
