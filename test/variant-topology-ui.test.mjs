import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {startVariantPreview} from './variant-topology-ui/server.mjs';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const path=process.env.QA_CHROMIUM_PATH;
const api=(base,path,body,extra={})=>fetch(base+'/api/'+path,{method:'POST',headers:{origin:new URL(base).origin,'content-type':'application/json',...extra},body:JSON.stringify(body)});
test('actual loopback boundary refuses guest, cross-origin, unknown route and token reuse',async t=>{
 const s=await startVariantPreview();t.after(()=>s.close());
 assert.equal((await api(s.url,'inspect',{scenario:'safe'})).status,401);
 assert.equal((await api(s.url,'login',{token:s.ownerToken},{origin:'https://invalid.example'})).status,403);
 assert.equal((await api(s.url,'login',{token:'0'.repeat(64)})).status,403);
 const login=await api(s.url,'login',{token:s.ownerToken});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
 assert.equal((await api(s.url,'login',{token:s.ownerToken})).status,403);
 const status=await api(s.url,'inspect',{scenario:'safe'},{cookie});assert.equal(status.status,200);assert.equal((await status.json()).checkout,'OFF');
 assert.equal((await api(s.url,'inspect',{scenario:'unknown'},{cookie})).status,400);
 assert.equal((await api(s.url,'activateCheckout',{scenario:'safe'},{cookie})).status,400);
 assert.equal((await api(s.url,'count',{scenario:'safe',id:'OP-'+'1'.repeat(32),name:'Red',counted:2,expectedVersion:0},{cookie})).status,409);
 assert.equal((await api(s.url,'logout',{},{cookie})).status,200);assert.equal((await api(s.url,'inspect',{scenario:'safe'},{cookie})).status,401);
});
for(const width of [390,1440])test('real Chromium owner workflow at '+width+'px',async t=>{
 const s=await startVariantPreview();t.after(()=>s.close());const browser=await chromium.launch({headless:true,...(path?{executablePath:path}:{}),args:['--no-sandbox']});t.after(()=>browser.close());const p=await browser.newPage({viewport:{width,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>assert.equal(new URL(r.url()).origin,new URL(s.url).origin));
 await p.goto(s.url);await p.locator('#token').fill(s.ownerToken);await p.locator('#sign-in').click();await p.locator('#identity').waitFor();assert.match(await p.locator('#identity').innerText(),/SKU: SKU-1/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.locator('#scenario').selectOption('pending');await p.getByText('HIST-PENDING · unresolved_order_or_return_obligation').waitFor();assert.equal(await p.locator('#convert').isDisabled(),true);
 await p.locator('#scenario').selectOption('closed');await p.locator('.review').waitFor();assert.equal(await p.locator('.review').count(),1);
 async function fill(){await p.getByLabel('အရောင်အမည်').nth(0).fill('Red');await p.getByLabel('အရောင်အမည်').nth(1).fill('Blue');await p.getByLabel('အရေအတွက်',{exact:true}).nth(0).fill('2');await p.getByLabel('အရေအတွက်',{exact:true}).nth(1).fill('0');await p.locator('#physical').check();await p.locator('#no-map').check();}
 await fill();await p.locator('#convert').click();assert.match(await p.locator('#status').innerText(),/အတည်ပြုချက်/);assert.equal(await p.locator('#result').isVisible(),false);
 await p.locator('.review').check();await p.locator('#convert').click();await p.locator('#audit').getByText(/Conversion receipt:/).waitFor();assert.match(await p.locator('#audit').innerText(),/Checkout OFF/);assert.equal((await p.locator('#counts .card > p').allTextContents()).filter(x=>x.startsWith('Stock 0')).length,2);
 await p.locator('#counts button').first().click();await p.getByText(/Count receipt:/).waitFor();await p.locator('#counts button').click();await p.waitForFunction(()=>document.querySelectorAll('#counts button').length===0);assert.equal((await p.locator('#counts').innerText()).match(/Count receipt:/g).length,2);
 await p.reload();await p.locator('#identity').waitFor();await p.locator('#scenario').selectOption('closed');await p.locator('#audit').getByText(/Conversion receipt:/).waitFor({timeout:10000});assert.equal((await p.locator('#counts').innerText()).match(/Count receipt:/g).length,2);
 await p.locator('#scenario').selectOption('safe');await p.locator('#edit').waitFor();await fill();await p.locator('#convert').click();await p.locator('#audit').getByText(/Conversion receipt:/).waitFor();assert.match(await p.locator('#audit').innerText(),/Checkout OFF/);
 assert.equal(errors.length,0);
});
