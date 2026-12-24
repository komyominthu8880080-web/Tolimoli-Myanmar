import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {onRequest} from '../functions/_middleware.js';
import {profile} from '../original/profile.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const qaOrigin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const qaPaths=['/independent-google-test','/independent-shop-test','/independent-shop-admin-test','/coupon-ownership-test','/coupon-ownership-admin-test','/api/independent-google-test/config','/api/independent-shop-test/identity','/api/coupon-ownership-test/status','/google-login-test','/google-shop-test','/feature-admin-test','/group-chat-test','/group-chat-admin-test','/lucky-wheel-test','/lucky-wheel-admin-test','/group-chat-test-assets/app.mjs','/lucky-wheel-test-assets/app.mjs','/api/group-chat-test/command','/api/lucky-wheel-test/draw','/api/google-shop-test/chat'];
function fixture(){
 let reads=0,downstream=0;
 const db={prepare(sql){assert.match(sql,/SELECT 1 AS ready/);return {bind(scope){assert.equal(scope,BUSINESS_SCOPE);return {first:async()=>{reads++;return {ready:1}}}}}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',TLM_BUSINESS_DB:db};
 const call=(origin,path,method='GET',override=env)=>onRequest({request:new Request(origin+path,{method,...(method==='POST'?{body:'{}',headers:{'Content-Type':'application/json',Origin:origin}}:{})}),env:override,next(){downstream++;return new Response('allowed');}});
 return {call,env,reads:()=>reads,downstream:()=>downstream};
}
test('production shell has no legacy fake lucky wheel or dead group/chat buttons',async()=>{
 const [root,original,admin,runtime]=await Promise.all(['index.html','original/index.html','admin/index.html','original/admin-runtime.mjs'].map(read));
 assert.equal(root,original);
 for(const html of [root,original,admin])assert.doesNotMatch(html,/(?:id="(?:spinWheelModal|spinWheelCanvas|wheelUserPhone|btnSpinStart|cfgLuckyWheelEnabled)"|fab-community|fab-spin)/);
 assert.match(runtime,/groupChatReleaseState/);assert.match(runtime,/luckyWheelReleaseState/);
 assert.match(runtime,/Lucky Wheel · Live မဖွင့်ရသေးပါ/);
});
test('production Google provider stays disabled; hosted test identity is never reachable from runtime',async()=>{
 assert.equal(profile.rehearsal,false);assert.deepEqual(profile.googleAuth,{enabled:false});
 for(const p of ['original/profile.mjs','original/runtime.mjs','original/admin-runtime.mjs','index.html','admin/index.html']){
  const s=await read(p);assert.ok(!s.includes(qaOrigin));assert.doesNotMatch(s,/\/api\/(?:group-chat-test|lucky-wheel-test|google-shop-test)\//);
 }
 const headers=await read('_headers');assert.match(headers,/script-src 'self';/);
 assert.doesNotMatch(headers,/gstatic\.com\/firebasejs/);
});
test('all hosted TEST routes rejected on production; no downstream invocation or data writes',async()=>{
 const f=fixture();
 for(const path of qaPaths){
  const r=await f.call(BUSINESS_ORIGIN,path,path.startsWith('/api/')?'POST':'GET');
  assert.ok([404,410].includes(r.status),path+': '+r.status);
 }
 assert.equal(f.downstream(),0);assert.ok(f.reads()>0);
});
test('preview host cannot read production assets or access business APIs even if env looks live',async()=>{
 const f=fixture();
 for(const path of ['/','/admin/','/original/runtime.mjs','/api/business/browse',...qaPaths])assert.equal((await f.call(qaOrigin,path,path.startsWith('/api/')?'POST':'GET')).status,404);
 assert.equal(f.reads(),0);assert.equal(f.downstream(),0);
});
test('ordinary approved static pages still reach deployment; test scripts never served',async()=>{
 const f=fixture();
 for(const path of ['/','/admin/','/original/runtime.mjs','/client/existing-storefront-ui.mjs'])assert.equal((await f.call(BUSINESS_ORIGIN,path)).status,200);
 assert.equal(f.downstream(),4);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/test/storefront-release-isolation.test.mjs')).status,404);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/scripts/google-shopper-preflight.mjs')).status,404);
 assert.equal(f.downstream(),4);
});

test('combined customer feature gates remain dormant, wheel has no live route, and only safe module source is served',async()=>{
 assert.equal(profile.googleAuth.enabled,false);assert.equal(profile.community,undefined);assert.equal(profile.promotionPreview,undefined);
 const f=fixture();
 for(const p of ['/api/business/lucky-wheel','/api/business/promotion-wheel','/api/business/campaign-wheel','/api/business/wheel-draw','/api/business/wheel-redeem'])assert.ok([410,404].includes((await f.call(BUSINESS_ORIGIN,p,'POST')).status));
 assert.equal(f.downstream(),0);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/client/promotion-wheel-preview.mjs')).status,200);assert.equal(f.downstream(),1);
 const client=await read('client/promotion-wheel-preview.mjs');assert.doesNotMatch(client,/\/api\/|\blocalStorage\b|\bsessionStorage\b|\bfetch\b|\brandomUUID\b/);
});

test('apex redirects only approved clean static GET/HEAD to exact canonical www; OAuth/config is never redirected',async()=>{
 const f=fixture(),apex='https://tolimolimyanmar.com';
 for(const method of ['GET','HEAD'])for(const p of ['/','/index.html','/original/','/original/index.html','/admin','/admin/']){
   const r=await f.call(apex,p,method);assert.equal(r.status,308);assert.equal(r.headers.get('location'),BUSINESS_ORIGIN+p);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 for(const [p,m] of [['/?a=1','GET'],['/api/business/google-config','GET'],['/api/business/google-config','POST'],['/','POST'],['/__/auth/handler','GET'],['/independent-google-test','GET']])assert.equal((await f.call(apex,p,m)).status,404);
 assert.equal(f.reads(),0);assert.equal(f.downstream(),0);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/__/auth/handler')).status,404);
 const r=await f.call(BUSINESS_ORIGIN,'/admin');assert.equal(r.status,308);assert.equal(r.headers.get('location'),BUSINESS_ORIGIN+'/admin/');
});
