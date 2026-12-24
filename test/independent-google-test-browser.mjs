import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {independentGoogleTestHttp} from '../server/independent-google-test-http.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',project='tolimoli-shopper-auth-qa24',sdkBase='https://www.gstatic.com/firebasejs/13.5.1/',now=1798099200000,chosen='synthetic@example.test',uid='fixture-new-uid',sub='12345678901234567890';
const encode=email=>['e30',Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,email,email_verified:true,iat:now/1000,auth_time:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:'google.com',identities:{'google.com':[sub]}}})).toString('base64url'),'c3ludGhldGlj'].join('.');
const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2',get TLM_REHEARSAL_DB(){throw Error('D1 forbidden')}};
const sdkApp=`export function initializeApp(config){window.stubState.config=config;return {}};`;
const sdkAuth=`export const inMemoryPersistence={};export const browserPopupRedirectResolver={};export class GoogleAuthProvider{setCustomParameters(p){window.stubState.prompt=p.prompt;}}
export function initializeAuth(app,opts){window.stubState.memory=opts.persistence===inMemoryPersistence;return {currentUser:null,authStateReady:async()=>{}}}
export async function signInWithPopup(auth){const s=window.stubState;if(s.mode==='cancel')throw Object.assign(Error('closed'),{code:'auth/popup-closed-by-user'});auth.currentUser={emailVerified:true,getIdToken:async()=>s.mode==='wrong'?s.wrong:s.good};return {providerId:'google.com',user:auth.currentUser}}
export async function signOut(auth){auth.currentUser=null;window.stubState.signouts++}`;
const header=await readFile(new URL('../public/_headers',import.meta.url),'utf8'),csp=header.split('\n/independent-google-test\n')[1].split('\n').find(x=>x.startsWith('  Content-Security-Policy:')).slice('  Content-Security-Policy: '.length);
const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [320,390,1440]){await test('actual TEST page mock popup verified and signed out at '+width,async()=>{const pg=await browser.newPage({viewport:{width,height:780}});const errors=[],calls=[];pg.on('pageerror',e=>errors.push(e.message));await pg.addInitScript(({good,wrong})=>{window.stubState={good,wrong,mode:'good',signouts:0};},{good:encode(chosen),wrong:encode('other@example.test')});
 try{await pg.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.href===sdkBase+'firebase-app.js'||u.href===sdkBase+'firebase-auth.js')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:u.href.endsWith('firebase-app.js')?sdkApp:sdkAuth});
   if(u.origin!==origin)return route.abort();
   if(u.pathname.startsWith('/api/independent-google-test/')){calls.push(u.pathname);const res=await independentGoogleTestHttp({request:new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(req.headers().authorization?{authorization:req.headers().authorization}:{})},body:req.postData()}),env},{clock:()=>now,designatedEmailHash:createHash('sha256').update(chosen).digest('hex'),transport:async()=>Response.json({users:[{localId:uid,email:chosen,emailVerified:true,providerUserInfo:[{providerId:'google.com',rawId:sub}]}]})});
    return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});}
   const path=u.pathname==='/independent-google-test'?'independent-google-test.html':u.pathname.slice(1);
   try{return route.fulfill({status:200,headers:path.endsWith('.html')?{'Content-Security-Policy':csp,'Cross-Origin-Opener-Policy':'same-origin-allow-popups'}:{},body:await readFile(new URL('../public/'+path,import.meta.url)),contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'});}catch{return route.abort();}
 });
 await pg.goto(origin+'/independent-google-test');const btn=pg.locator('#google');await btn.click();await pg.waitForFunction(()=>document.getElementById('result').textContent.includes('TEST sign out'));
 assert.match(await pg.locator('#result').textContent(),/^PASS/);
 assert.deepEqual(calls,['/api/independent-google-test/config','/api/independent-google-test/identity']);
 const state=await pg.evaluate(()=>({memory:window.stubState.memory,project:window.stubState.config.projectId,signouts:window.stubState.signouts,prompt:window.stubState.prompt,storage:JSON.stringify(localStorage)+JSON.stringify(sessionStorage)}));
 assert.deepEqual(state,{memory:true,project,signouts:1,prompt:'select_account',storage:'{}{}'});assert.equal(await pg.locator('body').textContent().then(x=>x.includes(chosen)||x.includes(uid)),false);
 await pg.evaluate(()=>window.stubState.mode='wrong');await btn.click();await pg.waitForFunction(()=>!document.getElementById('google').disabled);assert.doesNotMatch(await pg.locator('#result').textContent(),/^PASS/);
 await pg.evaluate(()=>window.stubState.mode='cancel');await btn.click();await pg.waitForFunction(()=>!document.getElementById('google').disabled);assert.equal(calls.length,3);assert.deepEqual(errors,[]);
 }finally{await pg.close();}})}}finally{await browser.close()}
