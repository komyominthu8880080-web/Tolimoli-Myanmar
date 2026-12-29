import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {independentShopTestHttp} from '../server/independent-shop-test-http.mjs';import {independentGoogleTestHttp} from '../server/independent-google-test-http.mjs';import {onRequest} from '../functions/_middleware.js';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://tolimoli-business-rehearsal-20261223.pages.dev',project='tolimoli-shopper-auth-qa24',oldProject='tolimoli-myanmar-test',scope='tolimoli-business-rehearsal-v1',dbId='5c0ad4a1-819d-40c3-987a-002508d5a7a2',sdkBase='https://www.gstatic.com/firebasejs/13.5.1/',now=1798099200000,buyerEmail='fixture-shop@example.test',buyerUid='fixture-shopper-uid',ownerUid='fixture-owner-uid',subject='98765432101234567890';
const hash=v=>createHash('sha256').update(v).digest('hex');
const token=role=>['e30',Buffer.from(JSON.stringify({aud:role==='shopper'?project:oldProject,iss:'https://securetoken.google.com/'+(role==='shopper'?project:oldProject),sub:role==='shopper'?buyerUid:ownerUid,email:role==='shopper'?buyerEmail:'owner-fixture@example.test',email_verified:true,iat:now/1000,auth_time:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:role==='shopper'?'google.com':'password',identities:role==='shopper'?{'google.com':[subject]}:{}}})).toString('base64url'),'c3ludGhldGlj'].join('.');
const sdkApp='export function initializeApp(c){window.stub.config=c;return {}}export async function deleteApp(){}';
const sdkAuth='export const inMemoryPersistence={};export const browserPopupRedirectResolver={};export class GoogleAuthProvider{setCustomParameters(p){window.stub.prompt=p.prompt;}}export function initializeAuth(a,o){window.stub.memory=o.persistence===inMemoryPersistence;return {currentUser:null,authStateReady:async()=>{}}}export async function signInWithPopup(a){a.currentUser={emailVerified:true,getIdToken:async()=>window.stub.token};return {providerId:"google.com",user:a.currentUser}}export async function signOut(a){a.currentUser=null;window.stub.signouts++}';
const h=await readFile(new URL('../public/_headers',import.meta.url),'utf8'),csp=h.split('\n/full-shop-test\n')[1].split('\n').find(x=>x.startsWith('  Content-Security-Policy:')).slice('  Content-Security-Policy: '.length);
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE bo_scope(marker TEXT);INSERT INTO bo_scope VALUES('tolimoli-business-rehearsal-v1');CREATE TABLE bo_release_gate(singleton INTEGER,source_sha TEXT,phase TEXT,archive_verified INTEGER,writer_fence_verified INTEGER);INSERT INTO bo_release_gate VALUES(1,'x','active',1,1);CREATE TABLE bo_opening_receipt(singleton INTEGER,source_sha TEXT,counts TEXT);INSERT INTO bo_opening_receipt VALUES(1,'x','[1]');CREATE TABLE bo_opening_movements(x INTEGER);INSERT INTO bo_opening_movements VALUES(1);CREATE TABLE bo_chat_threads(old_data TEXT);INSERT INTO bo_chat_threads VALUES('OLD PRIVATE CHAT');CREATE TABLE bo_orders(old_data TEXT);INSERT INTO bo_orders VALUES('OLD ORDER');CREATE TABLE bo_member_identities(old_data TEXT);INSERT INTO bo_member_identities VALUES('OLD VIP Wallet');CREATE TABLE bo_stock(old_data TEXT);INSERT INTO bo_stock VALUES('OLD STOCK');");
 const prep=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}}},bind:(...args)=>prep(q,args)});
 const db={prepare:prep,batch:async xs=>{sql.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId,TLM_REHEARSAL_DB:db},old=()=>['bo_chat_threads','bo_orders','bo_member_identities','bo_stock'].map(t=>sql.prepare('SELECT * FROM '+t).get());
 const transport=async(u,r)=>{const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url').toString());assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const g=c.firebase.sign_in_provider==='google.com';return Response.json({users:[{localId:c.sub,email:c.email,emailVerified:true,providerUserInfo:g?[{providerId:'google.com',rawId:subject}]:[{providerId:'password'}]}]});};
 const options={transport,clock:()=>now,designatedEmailHash:hash(buyerEmail),ownerUidHash:hash(ownerUid)};
 async function owner(path,body={}){const r=await independentShopTestHttp({request:new Request(origin+'/api/independent-shop-test/'+path,{method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer '+token('owner')},body:JSON.stringify(body)}),env},options);return {status:r.status,body:await r.json()};}
 return {sql,env,old,options,owner};
}
test('full TEST preview guard exact origin, named assets, TEST env and binding only; no DB access',async()=>{
 const db={prepare(){throw Error('must not call database');},batch(){throw Error('must not call database');}},env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId,TLM_REHEARSAL_DB:db};
 const good=['/full-shop-test','/full-shop-test.html','/full-shop-test-assets/runtime.mjs','/full-shop-test-assets/media/sample.mp4','/full-shop-test-assets/media/product-8.svg'];
 for(const path of good){const r=await onRequest({request:new Request(origin+path),env,next:()=>new Response('allowed')});assert.equal(r.status,200,path);}
 for(const [path,override,url,method] of [['/full-shop-test?bad=1',{},origin,'GET'],['/full-shop-test-assets/unknown.mjs',{},origin,'GET'],['/full-shop-test',{},'https://www.tolimolimyanmar.com','GET'],['/full-shop-test',{APP_ENV:'production'},origin,'GET'],['/full-shop-test',{REHEARSAL_DB_ID:'wrong'},origin,'GET'],['/full-shop-test',{TLM_BUSINESS_DB:db},origin,'GET'],['/full-shop-test',{TLM_REHEARSAL_DB:null},origin,'GET'],['/full-shop-test',{},origin,'POST']]){
 const r=await onRequest({request:new Request(url+path,{method}),env:{...env,...override},next:()=>{throw Error('unexpected downstream')}});assert.equal(r.status,404,path);
 }
});
const browser=await chromium.launch({headless:true,executablePath:process.env.TLM_CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const [label,width,height,mobile,touch] of [['Android-emulated',360,800,true,true],['iPhone-emulated',390,844,true,true],['Desktop',1440,900,false,false]])await test('actual-main full storefront, safe TEST auth/chat and local-only interactions '+label,async()=>{
 const f=fixture(),old=f.old(),buyer=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:touch,deviceScaleFactor:1,userAgent:label==='iPhone-emulated'?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1':undefined}),calls=[],errors=[],unexpected=[];
 try{
 buyer.setDefaultTimeout(6500);buyer.on('pageerror',e=>errors.push(e.message));await buyer.addInitScript(t=>{window.stub={token:t,signouts:0};},token('shopper'));
 await buyer.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());
 if(u.href===sdkBase+'firebase-app.js'||u.href===sdkBase+'firebase-auth.js')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:u.href.endsWith('firebase-app.js')?sdkApp:sdkAuth});
 if(u.origin!==origin){unexpected.push(u.origin+u.pathname);return route.abort();}
 if(u.pathname.startsWith('/api/')){calls.push(u.pathname);if(!['/api/independent-google-test/config','/api/independent-shop-test/identity','/api/independent-shop-test/read','/api/independent-shop-test/send'].includes(u.pathname)){unexpected.push(u.pathname);return route.abort();}
 const req=new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:q.postData()});
 const r=await(u.pathname.endsWith('/config')?independentGoogleTestHttp({request:req,env:f.env},f.options):independentShopTestHttp({request:req,env:f.env},f.options));return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});}
 let p=u.pathname==='/full-shop-test'?'full-shop-test.html':u.pathname.slice(1);
 if(!(p==='full-shop-test.html'||p.startsWith('full-shop-test-assets/'))){unexpected.push(p);return route.abort();}
 const type=p.endsWith('.mjs')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.mp4')?'video/mp4':p.endsWith('.webp')?'image/webp':'text/html';
 try{return route.fulfill({status:200,headers:p==='full-shop-test.html'?{'Content-Security-Policy':csp,'Cross-Origin-Opener-Policy':'same-origin-allow-popups'}:{},body:await readFile(new URL('../public/'+p,import.meta.url)),contentType:type});}catch{return route.abort();}
 });
 await buyer.goto(origin+'/full-shop-test');await buyer.locator('#productGrid .product-card').first().waitFor({timeout:12000});
 assert.equal(await buyer.locator('#productGrid .product-card').count(),8);
 assert.ok(await buyer.locator('#productGrid').evaluate(e=>e.getBoundingClientRect().top<innerHeight*.75));
 assert.equal(await buyer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 const card=buyer.locator('#productGrid .product-card').filter({hasText:'QA-CARE-01'});
 assert.match(await card.textContent(),/15,000 Ks/);assert.ok(await card.locator('img').evaluate(e=>e.complete&&e.naturalWidth>0));
 await buyer.locator('#tlmOverlaySearchInput').fill('QA-CASE-02');assert.equal(await buyer.locator('#productGrid .product-card').count(),1);
 await buyer.locator('#tlmOverlaySearchClear').click();assert.equal(await buyer.locator('#productGrid .product-card').count(),8);
 await card.locator('.shop-view').click();assert.equal(await buyer.locator('#detailSku').textContent(),'SKU: QA-CARE-01');
 assert.ok(await buyer.locator('#detailGalleryThumbs button[aria-label^=Video]').count());await buyer.locator('#detailGalleryThumbs button[aria-label^=Video]').first().click();
 const video=buyer.locator('#detailMediaContainer video');await video.waitFor();assert.equal(await video.getAttribute('src'),origin+'/full-shop-test-assets/media/sample.mp4');
 assert.equal(await video.getAttribute('playsinline'),'');assert.ok(await buyer.locator('.qa-video-fallback').isVisible());await buyer.waitForFunction(()=>document.querySelector('#detailMediaContainer video')?.currentTime>.1);await buyer.waitForFunction(()=>document.querySelector('#detailMediaContainer video')?.ended===true);assert.match(await buyer.locator('.qa-video-status').textContent(),/ပြီးဆုံး/);await buyer.locator('.qa-video-control').click();await buyer.waitForFunction(()=>{const v=document.querySelector('#detailMediaContainer video');return v&&v.currentTime>.1&&!v.ended});await buyer.locator('.qa-video-control').click();assert.equal(await video.evaluate(v=>v.paused),true);
 const foot=buyer.locator('.shop-detail-foot');const before=await foot.boundingBox();assert.ok(before.y+before.height<=height+2);
 const favorite=buyer.locator('#shopDetailFavorite');await favorite.click();assert.equal(await favorite.getAttribute('aria-pressed'),'true');
 await buyer.getByRole('button',{name:'Navy (5)',exact:true}).click();
 await buyer.locator('#detailAddToCartBtn').click();await buyer.locator('#cartModal.active').waitFor();
 assert.equal(await buyer.locator('#btnSubmitOrder').isDisabled(),true);assert.match(await buyer.locator('#btnSubmitOrder').textContent(),/Checkout OFF/);
 assert.match(await buyer.locator('#cartItemsList').textContent(),/QA-CARE-01/);
 await buyer.getByRole('button',{name:'အရေအတွက် တိုးမည်'}).click();assert.match(await buyer.locator('#cartItemsList').textContent(),/30,000 Ks/);
 await buyer.locator('#cartModal .modal-close').first().click();
 const menu=async id=>{await buyer.locator('button[data-tlm-action="menu"]').first().click();await buyer.locator('#'+id).click();};
 await menu('shopMenuFavorites');assert.match(await buyer.locator('#shopAuxModal').textContent(),/Care Kit/);await buyer.locator('#shopAuxModal .shop-aux-close').click();
 await menu('shopMenuGroup');assert.equal(await buyer.locator('#shopAuxModal a').getAttribute('href'),'/group-chat-test');await buyer.locator('#shopAuxModal .shop-aux-close').click();
 await menu('shopMenuWheel');assert.ok(await buyer.locator('.qa-wheel-preview').isVisible());assert.ok(await buyer.getByRole('button',{name:'Lucky Wheel OFF',exact:true}).isDisabled());await buyer.locator('#shopAuxModal .shop-aux-close').click();
 await card.locator('.shop-view').click();await buyer.locator('#detailChatBtn').click();
 const draft=await buyer.locator('#liveChatUserInput').inputValue();assert.match(draft,/QA-CARE-01/);assert.ok(await buyer.locator('#btnSendChatMsg').isDisabled());
 await buyer.locator('#liveChatModal').getByRole('button',{name:'Google TEST ဖြင့် ဝင်ပါ',exact:true}).click();
 const login=buyer.locator('#shopGoogleLoginButton');await buyer.waitForFunction(()=>!document.getElementById('shopGoogleLoginButton').disabled);await login.click();
 await buyer.locator('#liveChatModal.active').waitFor();await buyer.waitForFunction(()=>document.querySelector('#liveChatMessagesArea').textContent.includes('TEST Chat'));
 assert.equal(await buyer.locator('#liveChatUserInput').inputValue(),draft);assert.ok(await buyer.locator('#btnSendChatMsg').isDisabled());
 assert.equal(calls.filter(p=>p.endsWith('/send')).length,0);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'qa_ind_chat_*'").get().n,0);
 const init=await f.owner('owner-init',{ack:'TEST PRIVATE CHAT ONLY'});assert.equal(init.body.ok,true,JSON.stringify(init));
 await buyer.getByRole('button',{name:'TEST Chat ပြန်စစ်မည်'}).click();await buyer.waitForFunction(()=>!document.getElementById('btnSendChatMsg').disabled);
 await buyer.locator('#btnSendChatMsg').click();await buyer.waitForFunction(()=>document.querySelector('#liveChatMessagesArea').textContent.includes('QA-CARE-01'));assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,1);
 assert.deepEqual(f.old(),old);assert.equal(calls.filter(p=>p.endsWith('/send')).length,1);
 assert.equal(await buyer.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');assert.ok(await buyer.evaluate(()=>window.stub.memory&&window.stub.signouts===1));
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 }catch(e){console.log('DIAGNOSTIC',errors,unexpected,calls, (await buyer.locator('body').innerText()).slice(0,1600));throw e;}finally{await buyer.close();f.sql.close();}
})}finally{await browser.close()}
