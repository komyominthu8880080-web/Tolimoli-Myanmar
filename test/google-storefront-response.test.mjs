import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {onRequest} from '../functions/_middleware.js';
import {profile} from '../original/profile.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {googleActivationPlan} from '../scripts/google-shopper-preflight.mjs';
const baselineText=await readFile(new URL('../_headers',import.meta.url),'utf8');
const baseline=baselineText.match(/Content-Security-Policy: (.*)/)[1];
const storefrontPaths=['/','/index.html','/original/','/original/index.html'];
const storefrontBase=baseline.replace('https://www.youtube-nocookie.com','https://www.youtube-nocookie.com https://www.youtube.com');
const p='tolimoli-shopper-auth-fixture',n='123456789012',d=p+'.firebaseapp.com',a='1:'+n+':web:0123456789abcdef',k='AIza'+'S'.repeat(35);
const config={GOOGLE_SHOPPER_AUTH_PROJECT:p,GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:n,GOOGLE_SHOPPER_AUTH_DOMAIN:d,GOOGLE_SHOPPER_AUTH_APP_ID:a,GOOGLE_SHOPPER_AUTH_WEB_API_KEY:k,GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:createHash('sha256').update(JSON.stringify([p,n,d,a,k])).digest('hex')};
const env={APP_ENV:'production',BUSINESS_UI_READY:'1',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',FIREBASE_WEB_API_KEY:profile.apiKey,BUSINESS_GOOGLE_BUYER_ENABLED:'1',BUSINESS_GOOGLE_ACCOUNT_POLICY:'separate-project-unbound-v1',TLM_BUSINESS_DB:{prepare(){return {bind(){return {first:async()=>({ready:1})}}}}},...config};
async function call(path,overrides={},opts={}){
 let reads=0;const headers=new Headers({'Content-Security-Policy':storefrontPaths.includes(path)?storefrontBase:baseline,'Content-Type':path.endsWith('.mjs')?'text/javascript':'text/html','X-Origin-Asset':'keep',...opts.headers});
 const r=await onRequest({request:new Request((opts.origin??BUSINESS_ORIGIN)+path,{method:opts.method??'GET'}),env:{...env,...overrides},next(){reads++;return new Response(opts.method==='HEAD'?null:'asset',{status:opts.status??200,headers});}});
 return {r,reads};
}
test('only valid independent authority sets the exact reviewed storefront CSP and in-memory browser discovery flag',async()=>{
 const plan=await googleActivationPlan({env:config,profile,headers:baselineText});assert.equal(plan.ok,true);
 for(const path of ['/','/index.html','/original/','/original/index.html']){
  const {r,reads}=await call(path);assert.equal(reads,1);assert.equal(r.status,200);assert.equal(await r.text(),'asset');
  assert.equal(r.headers.get('Content-Security-Policy'),plan.storefrontOnlyCspDraft[0].contentSecurityPolicy);
  assert.equal(r.headers.get('Cross-Origin-Opener-Policy'),'same-origin-allow-popups');assert.match(r.headers.get('Cache-Control'),/no-store/);assert.equal(r.headers.get('X-Origin-Asset'),'keep');
  assert.ok(!r.headers.get('Content-Security-Policy').includes('tolimoli-myanmar-test'));
 }
 const {r,reads}=await call('/original/profile.mjs');assert.equal(reads,0);assert.match(r.headers.get('Content-Type'),/javascript/);const script=await r.text();assert.match(script,/"googleAuth":\{"enabled":true\}/);assert.ok(!script.includes(k));assert.ok(!script.includes(d));assert.ok(script.includes(profile.apiKey));
 assert.equal((await call('/original/profile.mjs',{}, {method:'HEAD'})).r.body,null);
});
test('OFF, invalid pin, wrong provider or rehearsal keep static default profile, original header and zero extra auth request',async()=>{
 for(const overrides of [{BUSINESS_GOOGLE_BUYER_ENABLED:'0'},{BUSINESS_GOOGLE_ACCOUNT_POLICY:'wrong'},{GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:'0'.repeat(64)},{FIREBASE_AUTH_PROJECT:'wrong'}]){
  for(const path of ['/','/original/profile.mjs']){const {r,reads}=await call(path,overrides);assert.equal(reads,1);assert.equal(r.headers.get('Content-Security-Policy'),storefrontPaths.includes(path)?storefrontBase:baseline);assert.equal(await r.text(),'asset');}
 }
 for(const path of ['/','/original/profile.mjs']){const {r,reads}=await call(path,{}, {origin:'https://tolimoli-business-rehearsal-20261223.pages.dev'});assert.equal(r.status,404);assert.equal(reads,0);}
});
test('admin and all unrelated assets remain byte-for-byte original CSP; drift/non-HTML/redirect not widened',async()=>{
 for(const path of ['/admin/','/admin/index.html','/original/admin-runtime.mjs','/client/existing-product-ui.mjs']){const {r,reads}=await call(path);assert.equal(reads,1);assert.equal(r.headers.get('Content-Security-Policy'),baseline);assert.equal(r.headers.get('Cross-Origin-Opener-Policy'),null);}
 for(const opt of [{headers:{'Content-Security-Policy':"default-src 'none'"}},{headers:{'Cross-Origin-Opener-Policy':'same-origin'}},{headers:{'Content-Type':'text/plain'}},{status:403}]){
  const {r}=await call('/',{},opt);assert.equal(r.headers.get('Content-Security-Policy'),opt.headers?.['Content-Security-Policy']??storefrontBase);assert.equal(r.headers.get('Cross-Origin-Opener-Policy'),opt.headers?.['Cross-Origin-Opener-Policy']??null);
 }
});

test('Group storefront and admin profile gate is independent of Google; only current installed OFF/ON manifest enables UI',async()=>{
 const {communityMigrationPlan}=await import('../server/business/community-migration-plan.mjs');
 const {COMMUNITY_INSTALLED_SCHEMA_SHA}=await import('../server/business/google-storefront-response.mjs');
 const p=await communityMigrationPlan({archiveSha:'a'.repeat(64),reviewedCommit:'b'.repeat(40),approvalDigest:'c'.repeat(64),at:1797984000000});
 assert.equal(COMMUNITY_INSTALLED_SCHEMA_SHA,p.schemaSha);
 let seen=0;
 const groupDb={prepare(sql){assert.match(sql,/SELECT 1 AS ready/);return {bind(...args){return {first:async()=>{if(sql.includes('bo_community_migration_manifest')){seen++;assert.deepEqual(args,[BUSINESS_SCOPE,COMMUNITY_INSTALLED_SCHEMA_SHA,'community-consent-v1']);}return {ready:1};}}}}}};
 const g=await call('/original/profile.mjs',{BUSINESS_GOOGLE_BUYER_ENABLED:'0',BUSINESS_COMMUNITY_READY:'1',TLM_BUSINESS_DB:groupDb});
 assert.equal(seen,1);assert.match(await g.r.text(),/"community":true/);
 const disabled=await call('/original/profile.mjs',{BUSINESS_GOOGLE_BUYER_ENABLED:'0',BUSINESS_COMMUNITY_READY:'0',TLM_BUSINESS_DB:groupDb});
 assert.equal(disabled.reads,1);assert.equal(seen,1);
 const pending=await call('/original/profile.mjs',{BUSINESS_GOOGLE_BUYER_ENABLED:'0',BUSINESS_COMMUNITY_READY:'1',BUSINESS_COMMUNITY_INSTALL_READY:'1',TLM_BUSINESS_DB:groupDb});
 assert.equal(pending.reads,1);assert.equal(seen,1);
 const missingDb={prepare(sql){return {bind(){return {first:async()=>{if(sql.includes('bo_community_migration_manifest'))throw Error('missing');return {ready:1};}}}}}};
 assert.equal((await call('/original/profile.mjs',{BUSINESS_GOOGLE_BUYER_ENABLED:'0',BUSINESS_COMMUNITY_READY:'1',TLM_BUSINESS_DB:missingDb})).reads,1);
 const both=await call('/original/profile.mjs',{BUSINESS_COMMUNITY_READY:'1',TLM_BUSINESS_DB:groupDb});const text=await both.r.text();assert.match(text,/"googleAuth":\{"enabled":true\}/);assert.match(text,/"community":true/);
});
