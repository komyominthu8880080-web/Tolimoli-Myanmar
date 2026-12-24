import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {independentShopTestHttp} from '../server/independent-shop-test-http.mjs';import {independentGoogleTestHttp} from '../server/independent-google-test-http.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://tolimoli-business-rehearsal-20261223.pages.dev',project='tolimoli-shopper-auth-qa24',oldProject='tolimoli-myanmar-test',scope='tolimoli-business-rehearsal-v1',dbId='5c0ad4a1-819d-40c3-987a-002508d5a7a2',sdkBase='https://www.gstatic.com/firebasejs/13.5.1/',now=1798099200000,buyerEmail='fixture-shop@example.test',buyerUid='fixture-shopper-uid',ownerUid='fixture-owner-uid',subject='98765432101234567890';
const hash=v=>createHash('sha256').update(v).digest('hex');
const token=role=>['e30',Buffer.from(JSON.stringify({aud:role==='shopper'?project:oldProject,iss:'https://securetoken.google.com/'+(role==='shopper'?project:oldProject),sub:role==='shopper'?buyerUid:ownerUid,email:role==='shopper'?buyerEmail:'owner-fixture@example.test',email_verified:true,iat:now/1000,auth_time:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:role==='shopper'?'google.com':'password',identities:role==='shopper'?{'google.com':[subject]}:{}}})).toString('base64url'),'c3ludGhldGlj'].join('.');
const sdkApp=`export function initializeApp(c){window.stub.config=c;return {}}`;
const sdkAuth=`export const inMemoryPersistence={};export const browserPopupRedirectResolver={};export class GoogleAuthProvider{setCustomParameters(p){window.stub.prompt=p.prompt;}}export function initializeAuth(a,o){window.stub.memory=o.persistence===inMemoryPersistence;return {currentUser:null,authStateReady:async()=>{}}}export async function signInWithPopup(a){a.currentUser={emailVerified:true,getIdToken:async()=>window.stub.token};return {providerId:'google.com',user:a.currentUser}}export async function signOut(a){a.currentUser=null;window.stub.signouts++}`;
const h=await readFile(new URL('../public/_headers',import.meta.url),'utf8'),csp=h.split('\n/independent-shop-test\n')[1].split('\n').find(x=>x.startsWith('  Content-Security-Policy:')).slice('  Content-Security-Policy: '.length);
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE bo_scope(marker TEXT);INSERT INTO bo_scope VALUES('tolimoli-business-rehearsal-v1');CREATE TABLE bo_release_gate(singleton INTEGER,source_sha TEXT,phase TEXT,archive_verified INTEGER,writer_fence_verified INTEGER);INSERT INTO bo_release_gate VALUES(1,'x','active',1,1);CREATE TABLE bo_opening_receipt(singleton INTEGER,source_sha TEXT,counts TEXT);INSERT INTO bo_opening_receipt VALUES(1,'x','[1]');CREATE TABLE bo_opening_movements(x INTEGER);INSERT INTO bo_opening_movements VALUES(1);CREATE TABLE bo_chat_threads(old_data TEXT);INSERT INTO bo_chat_threads VALUES('OLD PRIVATE CHAT');CREATE TABLE bo_orders(old_data TEXT);INSERT INTO bo_orders VALUES('OLD ORDER');CREATE TABLE bo_member_identities(old_data TEXT);INSERT INTO bo_member_identities VALUES('OLD VIP Wallet');CREATE TABLE bo_stock(old_data TEXT);INSERT INTO bo_stock VALUES('OLD STOCK');");
 const prep=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}}},bind:(...args)=>prep(q,args)});
 const db={prepare:prep,batch:async xs=>{sql.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId,TLM_REHEARSAL_DB:db,get TLM_BUSINESS_DB(){throw Error('production access forbidden')}},old=()=>['bo_chat_threads','bo_orders','bo_member_identities','bo_stock'].map(t=>sql.prepare('SELECT * FROM '+t).get());
 const transport=async(u,r)=>{const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url').toString());assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const g=c.firebase.sign_in_provider==='google.com';return Response.json({users:[{localId:c.sub,email:c.email,emailVerified:true,providerUserInfo:g?[{providerId:'google.com',rawId:subject}]:[{providerId:'password'}]}]});};
 return {sql,env,old,options:{transport,clock:()=>now,designatedEmailHash:hash(buyerEmail),ownerUidHash:hash(ownerUid)}};
}
const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [320,390,1440])await test('actual storefront and private TEST owner chat roundtrip '+width,async()=>{
 const f=fixture(),old=f.old(),buyer=await browser.newPage({viewport:{width,height:780}}),owner=await browser.newPage({viewport:{width,height:780}}),calls=[],errors=[];
 async function setup(pg){
  pg.on('pageerror',e=>errors.push(e.message));
  await pg.addInitScript(t=>{window.stub={token:t,signouts:0};},token('shopper'));
  await pg.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   if(u.href===sdkBase+'firebase-app.js'||u.href===sdkBase+'firebase-auth.js')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:u.href.endsWith('firebase-app.js')?sdkApp:sdkAuth});
   if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('signInWithPassword'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:JSON.stringify({idToken:token('owner')})});
   if(u.origin!==origin)return route.abort();
   if(u.pathname.startsWith('/api/independent-shop-test/')||u.pathname==='/api/independent-google-test/config'){
    calls.push(u.pathname);const req=new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:q.postData()});
    const r=await (u.pathname.endsWith('/config')?independentGoogleTestHttp({request:req,env:f.env},f.options):independentShopTestHttp({request:req,env:f.env},f.options));
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
   }
   const path=u.pathname==='/independent-shop-test'?'independent-shop-test.html':u.pathname==='/independent-shop-admin-test'?'independent-shop-admin-test.html':u.pathname.slice(1);
   try{return route.fulfill({status:200,headers:path==='independent-shop-test.html'?{'Content-Security-Policy':csp,'Cross-Origin-Opener-Policy':'same-origin-allow-popups'}:{},body:await readFile(new URL('../public/'+path,import.meta.url)),contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'});}catch{return route.abort();}
  });
 }
 try{
  await setup(buyer);await setup(owner);
  await buyer.goto(origin+'/independent-shop-test');
  await buyer.locator('[data-product="qa-care"]').waitFor();assert.match(await buyer.locator('[data-product="qa-care"]').textContent(),/QA-CARE-01.*15,000 Ks/);
  await buyer.locator('#search').fill('QA-CASE-02');assert.equal(await buyer.locator('.card').count(),1);await buyer.locator('#search').fill('');
  assert.equal(await buyer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await buyer.locator('[data-product="qa-care"]').click();assert.equal(await buyer.locator('#detailName').textContent(),'TEST ONLY Care Kit');assert.equal(await buyer.locator('#detailSku').textContent(),'QA-CARE-01');
  await buyer.locator('#detailChat').click();const before=await buyer.locator('#draft').inputValue();for(const part of ['TEST ONLY Care Kit','QA-CARE-01','15,000 Ks'])assert.ok(before.includes(part));
  assert.equal(await buyer.locator('#send').isDisabled(),true);
  await buyer.locator('#chatLogin').click();await buyer.waitForFunction(()=>document.getElementById('accountStatus').textContent.includes('ဝင်ပြီး'));
  assert.equal(await buyer.locator('#draft').inputValue(),before);assert.equal(await buyer.locator('#send').isDisabled(),true);
  assert.equal(calls.filter(p=>p.endsWith('/send')).length,0);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'qa_ind_chat_*'").get().n,0);
  await owner.goto(origin+'/independent-shop-admin-test');await owner.locator('#email').fill('owner-fixture@example.test');await owner.locator('#password').fill('fixture-only');await owner.locator('#login').click();
  await owner.locator('#initPane').waitFor();assert.equal(await owner.locator('#init').isDisabled(),true);await owner.locator('#ack').check();await owner.locator('#init').click();await owner.locator('#controls').waitFor();assert.match(await owner.locator('#state').textContent(),/TEST Chat ON/);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,0);
  await buyer.locator('#refresh').click();await buyer.waitForFunction(()=>!document.getElementById('send').disabled);
  assert.equal(await buyer.locator('#draft').inputValue(),before);await buyer.locator('#send').click();await buyer.locator('#messages .bubble').waitFor();assert.match(await buyer.locator('#messages').textContent(),/QA-CARE-01/);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,1);
  await owner.locator('#refresh').click();await owner.waitForFunction(()=>!document.getElementById('reply').disabled);assert.match(await owner.locator('#messages').textContent(),/QA-CARE-01/);
  await owner.locator('#reply').click();await owner.waitForFunction(()=>document.querySelectorAll('#messages .bubble').length===2);
  await buyer.locator('#refresh').click();await buyer.waitForFunction(()=>document.querySelectorAll('#messages .bubble').length===2);assert.match(await buyer.locator('#messages').textContent(),/မေးမြန်းချက် လက်ခံရရှိပါသည်/);
  await owner.locator('#toggle').click();await owner.waitForFunction(()=>document.getElementById('state').textContent.includes('TEST Chat OFF'));
  await buyer.locator('#refresh').click();await buyer.waitForFunction(()=>document.getElementById('send').disabled);assert.equal(await buyer.locator('#messages .bubble').count(),2);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,2);assert.deepEqual(f.old(),old);assert.equal(calls.filter(p=>p.endsWith('/send')).length,1);
  assert.equal(await buyer.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');assert.equal(await owner.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');
  await buyer.locator('#chatClose').click();await buyer.locator('#accountBtn').click();assert.equal(await buyer.locator('#draft').inputValue(),'');assert.equal(await buyer.locator('#messages .bubble').count(),0);assert.match(await buyer.locator('#accountStatus').textContent(),/အကောင့်ထွက်ပြီး/);
  await owner.locator('#logout').click();assert.equal(await owner.locator('#messages .bubble').count(),0);assert.equal(await owner.locator('#password').inputValue(),'');
  assert.deepEqual(errors,[]);
 }finally{await buyer.close();await owner.close();f.sql.close();}
})}finally{await browser.close()}
