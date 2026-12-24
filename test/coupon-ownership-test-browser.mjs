import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
import {fixture} from './coupon-ownership-test.test.mjs';
import {couponOwnershipTestHttp} from '../server/coupon-ownership-test-http.mjs';import {independentGoogleTestHttp} from '../server/independent-google-test-http.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://tolimoli-business-rehearsal-20261223.pages.dev',sdkBase='https://www.gstatic.com/firebasejs/13.5.1/';
const sdkApp=`export function initializeApp(c){window.stub.config=c;return {}}`;
const sdkAuth=`export const inMemoryPersistence={};export const browserPopupRedirectResolver={};export class GoogleAuthProvider{setCustomParameters(p){window.stub.prompt=p.prompt;}}export function initializeAuth(a,o){window.stub.memory=o.persistence===inMemoryPersistence;return {currentUser:null,authStateReady:async()=>{}}}export async function signInWithPopup(a){a.currentUser={emailVerified:true,getIdToken:async()=>window.stub.token};return {providerId:'google.com',user:a.currentUser}}export async function signOut(a){a.currentUser=null;window.stub.signouts++}`;
const h=await readFile(new URL('../public/_headers',import.meta.url),'utf8'),csp=h.split('\n/coupon-ownership-test\n')[1].split('\n').find(x=>x.startsWith('  Content-Security-Policy:')).slice('  Content-Security-Policy: '.length);
test('actual owner and independent Google buyer Coupon Ownership 320/390/1440, synthetic receipt recovery and logout',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [320,390,1440]){
 const f=fixture(),old=f.old(),buyer=await browser.newPage({viewport:{width,height:850}}),owner=await browser.newPage({viewport:{width,height:850}}),calls=[],errors=[];let abortSuccess=true;
 async function setup(pg){
  pg.on('pageerror',e=>errors.push(e.message));await pg.addInitScript(t=>{window.stub={token:t,signouts:0};},f.token());
  await pg.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());
   if(u.href===sdkBase+'firebase-app.js'||u.href===sdkBase+'firebase-auth.js')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:u.href.endsWith('firebase-app.js')?sdkApp:sdkAuth});
   if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('signInWithPassword'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:JSON.stringify({idToken:f.token('owner')})});
   if(u.origin!==origin)return route.abort();
   if(u.pathname.startsWith('/api/coupon-ownership-test/')||u.pathname==='/api/independent-google-test/config'){
    calls.push(u.pathname);const req=new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:q.postData()});
    const r=await (u.pathname==='/api/independent-google-test/config'?independentGoogleTestHttp({request:req,env:f.env},f.options):couponOwnershipTestHttp({request:req,env:f.env},f.options));
    if(abortSuccess&&u.pathname.endsWith('/checkout')&&r.ok){abortSuccess=false;return route.abort();}
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
   }
   const path=u.pathname==='/coupon-ownership-test'?'coupon-ownership-test.html':u.pathname==='/coupon-ownership-admin-test'?'coupon-ownership-admin-test.html':u.pathname.slice(1);
   try{return route.fulfill({status:200,headers:path==='coupon-ownership-test.html'?{'Content-Security-Policy':csp,'Cross-Origin-Opener-Policy':'same-origin-allow-popups'}:{},body:await readFile(new URL('../public/'+path,import.meta.url)),contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'});}catch{return route.abort();}
  });
 }
 try{await setup(buyer);await setup(owner);await buyer.goto(origin+'/coupon-ownership-test');await buyer.locator('#google').click();await buyer.locator('#shopper-panel').waitFor();assert.equal(await buyer.locator('#draw').isDisabled(),true);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'qa_coupon_ownership_*'").get().n,0);assert.equal(await buyer.evaluate(()=>window.stub.config.projectId),'tolimoli-shopper-auth-qa24');assert.equal(await buyer.evaluate(()=>window.stub.memory),true);assert.ok(await buyer.evaluate(()=>window.stub.signouts>0));
 await owner.goto(origin+'/coupon-ownership-admin-test');await owner.locator('#email').fill('owner-fixture@example.test');await owner.locator('#password').fill('fixture-only');await owner.locator('#owner-login').click();await owner.locator('#owner-panel').waitFor();await owner.waitForFunction(()=>!document.querySelector('#migrate').disabled);
 await owner.locator('#migrate').click();await owner.waitForFunction(()=>!document.querySelector('#configure').disabled);await owner.locator('#sample-kind').selectOption('delivery-1500');await owner.locator('#configure').click();await owner.waitForFunction(()=>!document.querySelector('#enable').disabled);assert.match(await owner.locator('#state').innerText(),/OFF/);
 await owner.locator('#enable').click();await owner.waitForFunction(()=>!document.querySelector('#disable').disabled);assert.equal(await owner.locator('#sample-kind').isDisabled(),true);
 await buyer.locator('#refresh').click();await buyer.waitForFunction(()=>!document.querySelector('#draw').disabled);await buyer.locator('#draw').click();await buyer.waitForFunction(()=>!document.querySelector('#consume').disabled);assert.equal(await buyer.locator('#draw').isDisabled(),true);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_coupon_ownership_grants').get().n,1);assert.equal(f.sql.prepare('SELECT sum(reserved) n FROM qa_coupon_ownership_grants').get().n,1500);
 await owner.locator('#disable').click();await owner.waitForFunction(()=>!document.querySelector('#enable').disabled);await buyer.locator('#refresh').click();await buyer.waitForFunction(()=>document.querySelector('#state').textContent.includes('OFF'));assert.equal(await buyer.locator('#consume').isEnabled(),true);
 await buyer.locator('#subtotal').fill('19999');await buyer.locator('#consume').click();await buyer.waitForFunction(()=>document.querySelector('#status').textContent.includes('20,000')&&!document.querySelector('#consume').disabled);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_coupon_ownership_receipts').get().n,0);
 await buyer.locator('#subtotal').fill('20000');await buyer.locator('#delivery-fee').fill('900');await buyer.locator('#vip').check();await buyer.locator('#consume').click();await buyer.waitForFunction(()=>document.querySelector('#status').textContent.includes('20,000')&&!document.querySelector('#consume').disabled);
 await buyer.locator('#vip').uncheck();assert.match(await buyer.locator('#quote').innerText(),/900 Ks.*20,000 Ks/);
 await buyer.locator('#consume').click();await buyer.waitForFunction(()=>document.querySelector('#history').textContent.includes('QAORDER-'));assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_coupon_ownership_receipts').get().n,1);assert.equal(await buyer.locator('#consume').isDisabled(),true);
 await buyer.reload();await buyer.locator('#google').click();await buyer.locator('#shopper-panel').waitFor();await buyer.waitForFunction(()=>document.querySelector('#history').textContent.includes('QAORDER-'));assert.equal(await buyer.locator('#consume').isDisabled(),true);
 assert.equal(await buyer.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');assert.equal(await owner.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');
 for(const p of [buyer,owner])assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(f.old(),old);assert.deepEqual(errors,[]);
 await buyer.locator('#logout').click();assert.equal(await buyer.locator('#history article').count(),0);await owner.locator('#logout').click();assert.equal(await owner.locator('#password').inputValue(),'');
 }catch(e){console.log('browser failure width',width,await buyer.locator('#auth-status').textContent().catch(()=>''),await owner.locator('#auth-status').textContent().catch(()=>''),errors);throw e;}finally{await buyer.close();await owner.close();f.sql.close();}
 }}finally{await browser.close();}
});
