import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {googleStorefrontResponse} from '../server/business/google-storefront-response.mjs';
import {profile as staticProfile} from '../original/profile.mjs';
// All page and SDK traffic is intercepted by synthetic fixtures. No live calls.
const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../',import.meta.url);
const origin='https://www.tolimolimyanmar.com';
const chrome=process.env.TLM_CHROME_BIN;
const sdkBase='https://www.gstatic.com/firebasejs/13.5.1/';
const separateProject='tolimoli-shopper-auth-fixture',separateNumber='999888777666',separateApp='1:'+separateNumber+':web:0123456789abcdef',separateKey='AIza'+'S'.repeat(35),oldKey='AIza'+'P'.repeat(35);
const digest=v=>createHash('sha256').update(v).digest('hex');

const mockApp=`export function initializeApp(config,name){window.mockGoogle.events.push('initializeApp');window.mockGoogle.config=config;return {name};}
export async function deleteApp(){window.mockGoogle.events.push('deleteApp');}`;
const mockAuth=`export const inMemoryPersistence={name:'memory-only'};
export const browserPopupRedirectResolver={name:'mock-popup'};
export function initializeAuth(app,options){window.mockGoogle.events.push('initializeAuth');window.mockGoogle.memory=options.persistence===inMemoryPersistence;return {currentUser:null,authStateReady:async()=>{}};}
export class GoogleAuthProvider {setCustomParameters(v){window.mockGoogle.parameters=v;}}
export async function signInWithPopup(auth,provider){const state=window.mockGoogle;state.events.push('popup');
if(state.mode==='popup-closed')throw Object.assign(Error('closed'),{code:'auth/popup-closed-by-user'});
if(state.mode==='popup-blocked')throw Object.assign(Error('blocked'),{code:'auth/popup-blocked'});
if(state.mode==='account-exists')throw Object.assign(Error('existing'),{code:'auth/account-exists-with-different-credential'});
if(state.mode==='delay')await new Promise(resolve=>state.resolve=resolve);
return {providerId:state.mode==='wrong-provider'?'password':'google.com',user:{emailVerified:state.mode!=='unverified-email',uid:state.mode==='wrong-uid'?'different-uid':'synthetic-buyer',getIdToken:async()=>{state.events.push('getIdToken');return 'SYNTHETIC_FIREBASE_ID_TOKEN';}}};}
export async function signOut(){window.mockGoogle.events.push('signOut');}`;
async function install(pg,{enabled=true,rehearsal=false,badProject=false,badApp=false,badKey=false,badDomain=false,badPin=false,reservedProject=false,reservedNumber='',closedGate=false,actualProfile=false,dynamicProfile=false}={}){
 const calls=[],errors=[],external=[];
 const dynamicEnv={APP_ENV:'production',FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',FIREBASE_WEB_API_KEY:staticProfile.apiKey,BUSINESS_GOOGLE_BUYER_ENABLED:closedGate?'0':'1',BUSINESS_GOOGLE_ACCOUNT_POLICY:'separate-project-unbound-v1',GOOGLE_SHOPPER_AUTH_PROJECT:separateProject,GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:separateNumber,GOOGLE_SHOPPER_AUTH_DOMAIN:separateProject+'.firebaseapp.com',GOOGLE_SHOPPER_AUTH_APP_ID:separateApp,GOOGLE_SHOPPER_AUTH_WEB_API_KEY:separateKey,GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:digest(JSON.stringify([separateProject,separateNumber,separateProject+'.firebaseapp.com',separateApp,separateKey]))};
 let rejectIdentity=false,identityHold=null;
 pg.on('pageerror',e=>errors.push(e.message));
 await pg.addInitScript(()=>{window.mockGoogle={events:[],mode:'success'};});
 await pg.route('**/*',async route=>{
  const q=route.request(),u=new URL(q.url());
  if(u.href===sdkBase+'firebase-app.js'||u.href===sdkBase+'firebase-auth.js'){external.push(u.href);return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:u.href.endsWith('firebase-app.js')?mockApp:mockAuth});}
  if(u.origin!==origin){external.push('blocked:'+u.origin);return route.abort();}
  if(rehearsal&&u.pathname==='/original/admin-runtime.mjs')return route.fulfill({status:200,contentType:'text/javascript',body:'export {};'});
  if(dynamicProfile&&(u.pathname==='/'||u.pathname==='/original/profile.mjs')){
   const path=u.pathname==='/'?'index.html':'original/profile.mjs';
   const contentType=u.pathname==='/'?'text/html':'text/javascript';
   const r=await googleStorefrontResponse({request:new Request(u.href),env:dynamicEnv,next:async()=>new Response(await readFile(new URL(path,root)),{headers:{'Content-Type':contentType}})},u.pathname);
   return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  }
  if(u.pathname==='/original/profile.mjs'&&!actualProfile){
   const profile={rehearsal,apiKey:oldKey,buyerEmail:'fixture@example.test',buyerUid:'synthetic-buyer',ownerEmail:null,ownerUid:null};
   if(enabled)profile.googleAuth={enabled:true};
   return route.fulfill({status:200,contentType:'text/javascript',body:'export const profile=Object.freeze('+JSON.stringify(profile)+');'});
  }
  if(u.pathname.startsWith('/api/business/')){
   const cmd=JSON.parse(q.postData()||'{}'),auth=q.headers().authorization||null;calls.push({path:u.pathname,auth,cmd});
   const banners={promoEnable:false,trustEnable:false,newsEnable:false};
   let body={ok:false,code:'physical_recount_required'},status=503;
   if(u.pathname.endsWith('/google-config')){
    assert.equal(auth,null);assert.deepEqual(cmd,{});
    if(closedGate){body={ok:false,code:'unavailable'};status=404;}
    else{const projectId=reservedProject?'tolimoli-shopper-auth-qa24':badProject?'tolimoli-myanmar':separateProject,projectNumber=reservedNumber||separateNumber,authDomain=badDomain?'tolimoli-myanmar.firebaseapp.com':projectId+'.firebaseapp.com',appId=badApp?'1:123:web:abcd':'1:'+projectNumber+':web:0123456789abcdef',apiKey=badKey?oldKey:separateKey;
    body={ok:true,config:{projectId,projectNumber,authDomain,appId,apiKey},fingerprint:badPin?'f'.repeat(64):digest(JSON.stringify([projectId,projectNumber,authDomain,appId,apiKey]))};status=200;}
   }
   if(u.pathname.endsWith('/browse')){body={ok:true,products:[{id:'QA-P1',sku:'QA-101',name:'TEST ONLY product',price:15000,stock:0,category:'Test',colorVariants:[],images:['/original/logo.webp']}],next:null};status=200;}
   if(u.pathname.endsWith('/news')){body={ok:true,news:{banners,articles:[]}};status=200;}
   if(u.pathname.endsWith('/identity')){if(identityHold)await identityHold;assert.equal(auth,'Bearer SYNTHETIC_FIREBASE_ID_TOKEN');if(!rejectIdentity){status=200;body={ok:true,binding:'a'.repeat(64)};}else{status=403;body={ok:false,code:'shopper_required'};}}
   if(u.pathname.endsWith('/member')){assert.equal(auth,'Bearer SYNTHETIC_FIREBASE_ID_TOKEN');assert.deepEqual(cmd,{type:'self'});body={ok:true,member:null};status=200;}
   if(u.pathname.endsWith('/chat')){assert.equal(auth,'Bearer SYNTHETIC_FIREBASE_ID_TOKEN');assert.ok(cmd.type!=='chat_send');body=cmd.type==='chat_self'?{ok:true,threadId:'synthetic-thread'}:{ok:true,rows:[],statusText:'open',next:null};status=200;}
   return route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  }
  const path=u.pathname==='/'?'index.html':u.pathname.slice(1);
  const file=new URL(path,root);
  try{return route.fulfill({status:200,body:await readFile(file),contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'image/png'});}catch{return route.abort();}
 });
 await pg.goto(origin+'/');await pg.locator('#productGrid .product-card').waitFor();
 return {calls,errors,external,rejectIdentity:(v)=>rejectIdentity=v,holdIdentity:()=>{let release;identityHold=new Promise(resolve=>release=resolve);return release;}};
}
async function account(pg){await pg.locator('button[data-tlm-action="menu"]').first().click();await pg.locator('#shopMenuAccount').click();}
const buyerCalls=state=>state.calls.filter(c=>c.path.endsWith('/identity')||c.path.endsWith('/member'));
const browser=await chromium.launch({headless:true,...(chrome?{executablePath:chrome}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const options of [{actualProfile:true},{enabled:false},{closedGate:true},{badProject:true},{badApp:true},{badDomain:true},{badKey:true},{badPin:true},{reservedProject:true},{reservedNumber:'335018722434'},{reservedNumber:'863659181413'}]){
  await test('dormant default and cross-project: no Google button or SDK requests '+JSON.stringify(options),async()=>{
   const pg=await browser.newPage();try{const state=await install(pg,options);await account(pg);assert.equal(await pg.locator('#shopGoogleLoginButton').count(),0);assert.equal(state.external.filter(x=>x.startsWith(sdkBase)).length,0);if(options.actualProfile||options.enabled===false)assert.equal(state.calls.filter(c=>c.path.endsWith('/google-config')).length,0);assert.deepEqual(state.errors,[]);}finally{await pg.close();}
  });
 }
 for(const width of [1440,390,320]){
  await test('Google mocked shopper success, no VIP invite and no credential persistence at '+width,async()=>{
   const pg=await browser.newPage({viewport:{width,height:780}});try{
    const state=await install(pg);assert.equal(state.external.filter(x=>x.startsWith(sdkBase)).length,0);
    await account(pg);const button=pg.locator('#shopGoogleLoginButton');await button.waitFor();await button.click();
    await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).waitFor();
    assert.deepEqual(buyerCalls(state).map(c=>c.cmd),[{}, {type:'self'}]);
    assert.deepEqual(await pg.evaluate(()=>window.mockGoogle.config),{apiKey:separateKey,projectId:separateProject,authDomain:separateProject+'.firebaseapp.com',appId:separateApp});
    assert.equal(await pg.locator('input[placeholder="တစ်ကြိမ်သုံး Member Invite Code"]').count(),0);assert.ok(await pg.getByText('Google ဖြင့် ဝင်ခြင်းသည် သီးခြား ဝယ်သူအကောင့် ဖြစ်ပါသည်။ အဟောင်း Email/Password မှတ်တမ်း၊ VIP နှင့် Wallet မချိတ်ပါ။',{exact:true}).isVisible());
    const actual=await pg.evaluate(()=>({events:window.mockGoogle.events,settings:window.mockGoogle.parameters,isMemory:window.mockGoogle.memory,tokenPersisted:JSON.stringify(localStorage).includes('SYNTHETIC_FIREBASE_ID_TOKEN')||JSON.stringify(sessionStorage).includes('SYNTHETIC_FIREBASE_ID_TOKEN')}));
    assert.deepEqual(actual,{events:['initializeApp','initializeAuth','popup','getIdToken','signOut'],settings:{prompt:'select_account'},isMemory:true,tokenPersisted:false});
    assert.ok(state.calls.every(c=>!['claim','chat_send'].includes(c.cmd.type)));
    assert.deepEqual(state.errors,[]);
    await pg.getByRole('button',{name:'အကောင့်ထွက်မည်',exact:true}).click();
    await account(pg);assert.ok(await pg.locator('#shopGoogleLoginButton').isVisible());
   }finally{await pg.close();}
  });
 }
 await test('actual server-generated profile and CSP allow only the mocked approved SDK; OFF keeps default',async()=>{
  for(const closedGate of [true,false]){
   const pg=await browser.newPage({viewport:{width:390,height:780}});try{
    const state=await install(pg,{dynamicProfile:true,closedGate});
    await account(pg);const button=pg.locator('#shopGoogleLoginButton');
    if(closedGate){assert.equal(await button.count(),0);assert.equal(state.external.length,0);assert.ok(!state.calls.some(c=>c.path.endsWith('/google-config')));}
    else{await button.waitFor();await button.click();await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).waitFor();assert.deepEqual(state.external.filter(x=>x.startsWith(sdkBase)).sort(),[sdkBase+'firebase-app.js',sdkBase+'firebase-auth.js']);assert.equal(buyerCalls(state).length,2);}
    assert.deepEqual(state.errors,[]);
   }finally{await pg.close();}
  }
 });
 await test('cancel, popup blocked, existing identity, non-Google provider and rejected shopper do not become logged-in',async()=>{
  const pg=await browser.newPage();try{
   const state=await install(pg);await account(pg);const button=pg.locator('#shopGoogleLoginButton');
   for(const mode of ['popup-closed','popup-blocked','account-exists','wrong-provider','unverified-email']){
    await pg.evaluate(mode=>window.mockGoogle.mode=mode,mode);await button.click();await pg.waitForFunction(()=>!document.getElementById('shopGoogleLoginButton').disabled);
    assert.equal(buyerCalls(state).length,0);assert.equal(await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).count(),0);
   }
   await pg.evaluate(()=>window.mockGoogle.mode='success');state.rejectIdentity(true);await button.click();await pg.waitForFunction(()=>!document.getElementById('shopGoogleLoginButton').disabled);assert.deepEqual(buyerCalls(state).map(c=>c.cmd),[{}]);assert.equal(await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).count(),0);
   assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
 await test('rehearsal profile cannot request independent production authority or expose Google button',async()=>{
  const pg=await browser.newPage();try{
   const state=await install(pg,{rehearsal:true});await account(pg);
   assert.equal(await pg.locator('#shopGoogleLoginButton').count(),0);
   assert.equal(state.calls.filter(c=>c.path.endsWith('/google-config')).length,0);
   assert.equal(state.external.filter(x=>x.startsWith(sdkBase)).length,0);
   assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
 await test('closing Account while provider popup pending cannot adopt late credential',async()=>{
  const pg=await browser.newPage();try{
   const state=await install(pg);await account(pg);await pg.evaluate(()=>window.mockGoogle.mode='delay');await pg.locator('#shopGoogleLoginButton').click();await pg.waitForFunction(()=>typeof window.mockGoogle.resolve==='function');
   await pg.locator('#shopAuxModal .shop-aux-close').click();await pg.evaluate(()=>window.mockGoogle.resolve());await pg.waitForFunction(()=>window.mockGoogle.events.includes('signOut'));await pg.waitForTimeout(50);
   assert.equal(buyerCalls(state).length,0);await account(pg);assert.equal(await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).count(),0);assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
 await test('identity verification delay and closed modal abort before application membership adoption',async()=>{
  const pg=await browser.newPage();try{
   const state=await install(pg);const release=state.holdIdentity();await account(pg);await pg.locator('#shopGoogleLoginButton').click();
   for(let i=0;i<30&&!buyerCalls(state).length;i++)await pg.waitForTimeout(10);
   assert.deepEqual(buyerCalls(state).map(c=>c.cmd),[{}]);
   await pg.locator('#shopAuxModal .shop-aux-close').click();release();await pg.waitForTimeout(100);
   assert.deepEqual(buyerCalls(state).map(c=>c.cmd),[{}]);await account(pg);assert.equal(await pg.getByText('အကောင့်ဝင်ပြီးပါပြီ။',{exact:true}).count(),0);assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
 await test('default password/signup/reset modal from chat is clickable, returns intact draft',async()=>{
  const pg=await browser.newPage({viewport:{width:390,height:780}});try{
   const state=await install(pg,{enabled:false});await pg.locator('#productGrid .shop-view').first().click();await pg.locator('#detailChatBtn').click();await pg.locator('#liveChatModal.active').waitFor();const draft=await pg.locator('#liveChatUserInput').inputValue();await pg.locator('.shop-chat-login summary').click();await pg.locator('#liveChatModal').getByRole('button',{name:'အကောင့်အသစ်ဖွင့်မည်',exact:true}).click();
   await pg.getByRole('button',{name:'Password ပြန်ယူရန်',exact:true}).click();assert.equal(await pg.locator('#liveChatModal.active').count(),0);await pg.locator('#shopAuxModal .shop-aux-close').click();assert.ok(await pg.locator('#liveChatModal.active').count());assert.equal(await pg.locator('#liveChatUserInput').inputValue(),draft);assert.ok(await pg.locator('#chatProductInquiryPreview .shop-chat-product').count());assert.equal(state.external.length,0);assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
 await test('product inquiry Google flow keeps drafted context; no message auto-sends',async()=>{
  const pg=await browser.newPage({viewport:{width:390,height:780}});try{
   const state=await install(pg);await pg.locator('#productGrid .shop-view').first().click();await pg.locator('#detailChatBtn').click();await pg.locator('#liveChatModal.active').waitFor();const draft=await pg.locator('#liveChatUserInput').inputValue();await pg.locator('.shop-chat-login summary').click();await pg.getByRole('button',{name:'Google ဖြင့် ဆက်လုပ်မည်',exact:true}).click();await pg.locator('#shopGoogleLoginButton').click();await pg.waitForFunction(()=>!document.getElementById('shopAuxModal').classList.contains('active'));
   await pg.waitForFunction(()=>!document.getElementById('btnSendChatMsg').disabled&&document.getElementById('liveChatUserInput').value.includes('QA-101'));assert.equal(await pg.locator('#liveChatUserInput').inputValue(),draft);assert.ok(await pg.locator('#chatProductInquiryPreview .shop-chat-product').count());assert.ok(state.calls.every(c=>c.cmd.type!=='chat_send'));assert.deepEqual(state.errors,[]);
  }finally{await pg.close();}
 });
}finally{await browser.close();}
