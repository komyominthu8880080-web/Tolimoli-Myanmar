import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const html=await readFile(new URL('../admin/index.html',import.meta.url),'utf8');
const source=await readFile(new URL('../client/existing-stock-ui.mjs',import.meta.url),'utf8');
const productSource=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');
const browserPath=process.env.QA_CHROMIUM_PATH;
const rows=[
 {productId:'SYN-P',variantKey:'အကြည်',name:'Synthetic care',sku:'QA-ONLY',available:0,version:0,openingCountConfirmed:0},
 {productId:'SYN-P',variantKey:'ပန်းရောင်',name:'Synthetic care',sku:'QA-ONLY',available:0,version:0,openingCountConfirmed:0},
 {productId:'SYN-P',variantKey:'ခရမ်းရောင်',name:'Synthetic care',sku:'QA-ONLY',available:4,version:7,openingCountConfirmed:1},
 {productId:'SYN-B',variantKey:'',name:'Synthetic blank',sku:'QA-BLANK',available:0,version:1,openingCountConfirmed:0}];
async function fixture(t,width=390){
 const browser=await chromium.launch({headless:true,...(browserPath?{executablePath:browserPath}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:844}});await page.route('**/*',r=>r.request().url()==='https://www.tolimolimyanmar.com/'?r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body></body></html>'}):r.abort());await page.goto('https://www.tolimolimyanmar.com/');
 await page.evaluate(async ({html,source,rows})=>{const d=new DOMParser().parseFromString(html,'text/html');const m=d.getElementById('stockAdjustmentModal');document.body.append(m);m.style.display='block';window.commands=[];window.notices=[];window.rows=rows;window.failNext=false;window.bridge=(await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})))).installProductionStockUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,getIdToken:async()=>'synthetic-owner',transport:async(_,o)=>{const c=JSON.parse(o.body);window.commands.push(c);if(c.type==='count'&&window.failNext){window.failNext=false;throw Error('lost response');}return {json:async()=>c.type==='inventory_product_view'?{ok:true,productId:c.productId,rows:window.rows.filter(x=>x.productId===c.productId)}:{ok:true,id:c.id,events:[]}};},openModal:()=>{},onNotice:x=>window.notices.push(x)});}, {html,source,rows});return page;
}
test('mobile batch confirms only uncounted rows, including explicit Burmese zero, no implicit zeros',async t=>{
 const p=await fixture(t);await p.evaluate(()=>window.openStockAdjustmentModal('SYN-P',undefined,{batch:true}));
 const panel=p.locator('#tlmQuickCount');assert.equal(await panel.locator('input').count(),2);const save=panel.locator('button');assert.equal(await save.isDisabled(),true);await panel.getByLabel('အကြည် အရေအတွက်').fill('1');assert.equal(await save.isDisabled(),true);await panel.getByLabel('ပန်းရောင် အရေအတွက်').fill('၀');assert.equal(await save.isDisabled(),false);await save.click();await panel.getByText('သိမ်းပြီးပါပြီ။').waitFor();const commands=await p.evaluate(()=>window.commands);assert.equal(commands.length,2);assert.deepEqual(commands[0],{type:'inventory_product_view',productId:'SYN-P'});assert.deepEqual(commands[1].rows,[{productId:'SYN-P',variantKey:'အကြည်',counted:1,expectedVersion:0},{productId:'SYN-P',variantKey:'ပန်းရောင်',counted:0,expectedVersion:0}]);
});
test('fresh exact conversion receipt prefills only matching unconfirmed zero/version rows; stale receipt never prefills',async t=>{
 const p=await fixture(t,1440);await p.evaluate(()=>{window.rows=window.rows.filter(x=>x.variantKey!=='ခရမ်းရောင်');return window.openStockAdjustmentModal('SYN-P',undefined,{batch:true,suggestedCounts:[{productId:'SYN-P',variantKey:'အကြည်',counted:1,expectedVersion:0},{productId:'SYN-P',variantKey:'ပန်းရောင်',counted:0,expectedVersion:0}]});});
 assert.equal(await p.getByLabel('အကြည် အရေအတွက်').inputValue(),'1');assert.equal(await p.getByLabel('ပန်းရောင် အရေအတွက်').inputValue(),'0');assert.equal(await p.evaluate(()=>window.commands.filter(x=>x.type==='count').length),0);
 await p.evaluate(()=>{window.rows[0].version=2;return window.openStockAdjustmentModal('SYN-P',undefined,{batch:true,suggestedCounts:[{productId:'SYN-P',variantKey:'အကြည်',counted:1,expectedVersion:0},{productId:'SYN-P',variantKey:'ပန်းရောင်',counted:0,expectedVersion:0}]});});assert.equal(await p.getByLabel('အကြည် အရေအတွက်').inputValue(),'');assert.equal(await p.locator('#tlmQuickCount button').isDisabled(),true);
});
test('lost response journals exact batch and prevents a second operation; recovery replays same id',async t=>{
 const p=await fixture(t);await p.evaluate(()=>{window.failNext=true;return window.openStockAdjustmentModal('SYN-P',undefined,{batch:true});});
 await p.getByLabel('အကြည် အရေအတွက်').fill('1');await p.getByLabel('ပန်းရောင် အရေအတွက်').fill('0');await p.locator('#tlmQuickCount button').click();await p.waitForFunction(()=>window.notices.some(x=>x.includes('stock_not_confirmed')));
 await p.locator('#tlmQuickCount button').click();await p.waitForFunction(()=>window.notices.some(x=>x.includes('pending_stock_recovery_required')));assert.equal(await p.evaluate(()=>window.commands.filter(x=>x.type==='count').length),1);
 await p.evaluate(()=>window.bridge.recoverPending());const c=await p.evaluate(()=>window.commands.filter(x=>x.type==='count'));assert.deepEqual(c[0],c[1]);assert.equal(await p.evaluate(()=>localStorage.getItem('tlm-live-stock-pending-v1')),null);
});
test('blank color gets separate warning, no batch write; targeted one-color entry remains unchanged',async t=>{
 const p=await fixture(t);await p.evaluate(()=>window.openStockAdjustmentModal('SYN-B',''));assert.match(await p.locator('#tlmQuickCount').textContent(),/အရောင်အသစ်ခွဲလိုပါက/);assert.equal(await p.locator('#tlmQuickCount input').count(),0);await p.evaluate(()=>window.openStockAdjustmentModal('SYN-P','ပန်းရောင်'));assert.equal(await p.locator('#tlmQuickCount').count(),0);await p.locator('#adjActionQty').fill('0');await p.evaluate(()=>window.confirmStockAdjustment());const c=await p.evaluate(()=>window.commands.at(-1));assert.deepEqual(c.rows,[{productId:'SYN-P',variantKey:'ပန်းရောင်',counted:0,expectedVersion:0}]);
});
