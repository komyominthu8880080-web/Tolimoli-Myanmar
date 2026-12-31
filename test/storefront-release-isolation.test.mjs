import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {onRequest} from '../functions/_middleware.js';
import {profile} from '../original/profile.mjs';
import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {boundarySchema} from '../server/business/business-http.mjs';
import {releaseSealSchema,releaseSealInsert} from '../server/business/release-gate-seal.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE,sealedReleaseSQL,sealedReleaseParams} from '../server/business/release-gate.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const qaOrigin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const qaPaths=['/full-shop-test','/full-shop-test.html','/full-shop-test-assets/runtime.mjs','/full-shop-test-assets/css/luxury-theme.css','/independent-google-test','/independent-shop-test','/independent-shop-admin-test','/coupon-ownership-test','/coupon-ownership-admin-test','/api/independent-google-test/config','/api/independent-shop-test/identity','/api/coupon-ownership-test/status','/google-login-test','/google-shop-test','/feature-admin-test','/group-chat-test','/group-chat-admin-test','/lucky-wheel-test','/lucky-wheel-admin-test','/group-chat-test-assets/app.mjs','/lucky-wheel-test-assets/app.mjs','/api/group-chat-test/command','/api/lucky-wheel-test/draw','/api/google-shop-test/chat'];
function fixture(t,{seal=true}={}){
 let reads=0,downstream=0;
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());sql.exec('PRAGMA foreign_keys=ON');
 for(const q of [...schema,...boundarySchema])sql.exec(q);
 const sha='c'.repeat(64),owner='fixture-owner',now=1797984000000;
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run('product','P1',JSON.stringify({id:'P1',sku:'S1',name:'Synthetic',price:15000,cost:8000,colors:[]}));
 sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run('P1','');
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare("INSERT INTO bo_release_gate VALUES(1,'frozen',?,1,1)").run(sha);
 sql.prepare("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)").run(owner,now);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');sql.exec("UPDATE bo_release_gate SET phase='active'");
 if(seal){for(const q of releaseSealSchema)sql.exec(q);sql.prepare(releaseSealInsert).run(sha,1);assert.equal(sql.prepare(sealedReleaseSQL).get(...sealedReleaseParams).ready,1);}
 const statement=(q,a=[])=>({bind:(...p)=>statement(q,p),first:async()=>{reads++;return sql.prepare(q).get(...a)??null;},all:async()=>{reads++;return {results:sql.prepare(q).all(...a)}},run:async()=>{throw Error('TEST middleware unexpected data write')}});
 const db={prepare:statement};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',TLM_BUSINESS_DB:db};
 const call=(origin,path,method='GET',override=env)=>onRequest({request:new Request(origin+path,{method,...(method==='POST'?{body:'{}',headers:{'Content-Type':'application/json',Origin:origin}}:{})}),env:override,next(){downstream++;return new Response('allowed');}});
 const snapshot=()=>JSON.stringify(['bo_scope','bo_documents','bo_stock','bo_orders','bo_receipts','bo_guest_sessions'].map(name=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 return {call,env,sql,snapshot,reads:()=>reads,downstream:()=>downstream};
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
test('all hosted TEST routes rejected on production; no downstream invocation or data writes',async t=>{
 const f=fixture(t);
 const before=f.snapshot();
 for(const path of qaPaths){
  const r=await f.call(BUSINESS_ORIGIN,path,path.startsWith('/api/')?'POST':'GET');
  assert.ok([404,410].includes(r.status),path+': '+r.status);
 }
 assert.equal(f.downstream(),0);assert.ok(f.reads()>0);assert.equal(f.snapshot(),before);
});
test('preview host cannot read production assets or access business APIs even if env looks live',async t=>{
 const f=fixture(t);
 for(const path of ['/','/admin/','/original/runtime.mjs','/api/business/browse',...qaPaths])assert.equal((await f.call(qaOrigin,path,path.startsWith('/api/')?'POST':'GET')).status,404);
 assert.equal(f.reads(),0);assert.equal(f.downstream(),0);
});
test('ordinary approved static pages still reach deployment; test scripts never served',async t=>{
 const f=fixture(t);
 for(const path of ['/','/admin/','/original/runtime.mjs','/client/existing-storefront-ui.mjs'])assert.equal((await f.call(BUSINESS_ORIGIN,path)).status,200);
 assert.equal(f.downstream(),4);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/test/storefront-release-isolation.test.mjs')).status,404);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/scripts/google-shopper-preflight.mjs')).status,404);
 assert.equal(f.downstream(),4);
});

test('combined customer feature gates remain dormant, wheel has no live route, and only safe module source is served',async t=>{
 assert.equal(profile.googleAuth.enabled,false);assert.equal(profile.community,undefined);assert.equal(profile.promotionPreview,undefined);
 const f=fixture(t);
 for(const p of ['/api/business/lucky-wheel','/api/business/promotion-wheel','/api/business/campaign-wheel','/api/business/wheel-draw','/api/business/wheel-redeem'])assert.ok([410,404].includes((await f.call(BUSINESS_ORIGIN,p,'POST')).status));
 assert.equal(f.downstream(),0);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/client/promotion-wheel-preview.mjs')).status,200);assert.equal(f.downstream(),1);
 const client=await read('client/promotion-wheel-preview.mjs');assert.doesNotMatch(client,/\/api\/|\blocalStorage\b|\bsessionStorage\b|\bfetch\b|\brandomUUID\b/);
});

test('apex redirects only approved clean static GET/HEAD to exact canonical www; OAuth/config is never redirected',async t=>{
 const f=fixture(t),apex='https://tolimolimyanmar.com';
 for(const method of ['GET','HEAD'])for(const p of ['/','/index.html','/original/','/original/index.html','/admin','/admin/']){
   const r=await f.call(apex,p,method);assert.equal(r.status,308);assert.equal(r.headers.get('location'),BUSINESS_ORIGIN+p);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 for(const [p,m] of [['/?a=1','GET'],['/api/business/google-config','GET'],['/api/business/google-config','POST'],['/','POST'],['/__/auth/handler','GET'],['/independent-google-test','GET']])assert.equal((await f.call(apex,p,m)).status,404);
 assert.equal(f.reads(),0);assert.equal(f.downstream(),0);
 assert.equal((await f.call(BUSINESS_ORIGIN,'/__/auth/handler')).status,404);
 const r=await f.call(BUSINESS_ORIGIN,'/admin');assert.equal(r.status,308);assert.equal(r.headers.get('location'),BUSINESS_ORIGIN+'/admin/');
});

test('sealed middleware denies frozen, unverified, wrong source/scope or SQL failure and allows only restored exact valid proof',async t=>{
 const f=fixture(t),before=f.snapshot();
 for(const [change,restore] of [["UPDATE bo_release_gate SET phase='frozen'","UPDATE bo_release_gate SET phase='active'"],["UPDATE bo_release_gate SET archive_verified=0","UPDATE bo_release_gate SET archive_verified=1"],["UPDATE bo_release_gate SET writer_fence_verified=0","UPDATE bo_release_gate SET writer_fence_verified=1"],["UPDATE bo_release_gate SET source_sha='"+'d'.repeat(64)+"'","UPDATE bo_release_gate SET source_sha='"+'c'.repeat(64)+"'"],["DELETE FROM bo_scope","INSERT INTO bo_scope VALUES('"+BUSINESS_SCOPE+"')"]]){
  f.sql.exec(change);const downstream=f.downstream();for(const [path,method] of [['/','GET'],['/original/runtime.mjs','GET'],['/api/business/browse','POST'],['/api/lucky-wheel-test/draw','POST']]){const r=await f.call(BUSINESS_ORIGIN,path,method);assert.equal(r.status,503);assert.match(r.headers.get('cache-control'),/no-store/);}assert.equal(f.downstream(),downstream);f.sql.exec(restore);assert.equal((await f.call(BUSINESS_ORIGIN,'/')).status,200);
 }
 for(const env of [{...f.env,BUSINESS_UI_READY:'0'},{...f.env,APP_ENV:'rehearsal'},{...f.env,BUSINESS_RELEASE_SCOPE:'wrong'},{...f.env,TLM_BUSINESS_DB:{prepare(){throw Error('synthetic D1 failure')}}}]){const downstream=f.downstream();assert.equal((await f.call(BUSINESS_ORIGIN,'/','GET',env)).status,503);assert.equal(f.downstream(),downstream);}
 assert.equal(f.snapshot(),before);
});
test('missing seal falls back to real opening predicate; malformed or missing proof never authorizes invalid opening',async t=>{
 const f=fixture(t,{seal:false});assert.equal((await f.call(BUSINESS_ORIGIN,'/')).status,200);assert.equal(f.downstream(),1);
 f.sql.exec("INSERT INTO bo_opening_movements VALUES('unexpected','',0)");assert.equal((await f.call(BUSINESS_ORIGIN,'/')).status,503);assert.equal(f.downstream(),1);
 const sealed=fixture(t);sealed.sql.exec('DROP TRIGGER bo_release_proof_v1_bo_opening_movements_insert');sealed.sql.exec("INSERT INTO bo_opening_movements VALUES('unexpected','',0)");assert.equal((await sealed.call(BUSINESS_ORIGIN,'/')).status,503);assert.equal(sealed.downstream(),0);
});


test('new buyer helper assets use exact canonical GET or HEAD only, with existing release and cache protections',async t=>{
 const f=fixture(t),before=f.snapshot(),apex='https://tolimolimyanmar.com';
 const paths=['/client/buyer-stock.mjs','/client/delivery-directory.mjs','/client/checkout-delivery-ui.mjs','/client/payment-details-ui.mjs','/client/order-notification-ui.mjs','/client/delivery-fallback.mjs','/client/order-presentation-install-ui.mjs','/client/waybill-artwork.mjs'];
 for(const path of paths){
  for(const method of ['GET','HEAD']){
   assert.equal((await f.call(BUSINESS_ORIGIN,path,method)).status,200);
   const redirect=await f.call(apex,path,method);assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),BUSINESS_ORIGIN+path);assert.equal(redirect.headers.get('cache-control'),'no-store');
  }
  for(const [origin,route,method] of [[BUSINESS_ORIGIN,path+'?v=1','GET'],[BUSINESS_ORIGIN,path,'POST'],[apex,path+'?v=1','GET'],[apex,path,'POST'],[qaOrigin,path,'GET']]){
   const downstream=f.downstream();assert.equal((await f.call(origin,route,method)).status,404);assert.equal(f.downstream(),downstream);
  }
  assert.equal((await f.call(BUSINESS_ORIGIN,path,'GET',{...f.env,BUSINESS_UI_READY:'0'})).status,503);
 }
 for(const p of ['/client/','/client/any-other-module.mjs','/client/buyer-stock.js','/client/buyer-stock.mjs.bak','/client/delivery-directory.js','/client/delivery-directory.mjs.bak','/client/checkout-delivery-ui.js','/client/checkout-delivery-ui.mjs.bak','/client/payment-details-ui.mjs.bak','/client/order-notification-ui.mjs.bak','/test/checkout-delivery-ui.test.mjs','/test/buyer-stock-ui.test.mjs','/test/public-delivery-directory.test.mjs']){
  assert.equal((await f.call(BUSINESS_ORIGIN,p)).status,404);
  assert.equal((await f.call(apex,p)).status,404);
 }
 assert.equal(f.downstream(),paths.length*2);
 assert.equal(f.snapshot(),before);
 const headers=await read('_headers');
 const wildcard=headers.split('\n').slice(0,7).join('\n');
 assert.match(wildcard,/^\/\*/);assert.match(wildcard,/Cache-Control: no-store/);assert.match(wildcard,/script-src 'self';/);assert.match(wildcard,/X-Content-Type-Options: nosniff/);
});
