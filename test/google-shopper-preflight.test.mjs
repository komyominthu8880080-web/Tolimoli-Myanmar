import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {googleActivationPlan} from '../scripts/google-shopper-preflight.mjs';
const headers=await readFile(new URL('../_headers',import.meta.url),'utf8');
const profile={rehearsal:false,googleAuth:{enabled:false},apiKey:'AIza'+'P'.repeat(35)};
const project='tolimoli-shopper-auth-fixture',number='123456789012',key='AIza'+'S'.repeat(35);
const env={GOOGLE_SHOPPER_AUTH_PROJECT:project,GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:number,GOOGLE_SHOPPER_AUTH_DOMAIN:project+'.firebaseapp.com',GOOGLE_SHOPPER_AUTH_APP_ID:'1:'+number+':web:0123456789abcdef',GOOGLE_SHOPPER_AUTH_WEB_API_KEY:key};
const pin=e=>e.GOOGLE_SHOPPER_AUTH_CONFIG_SHA256=createHash('sha256').update(JSON.stringify([e.GOOGLE_SHOPPER_AUTH_PROJECT,e.GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER,e.GOOGLE_SHOPPER_AUTH_DOMAIN,e.GOOGLE_SHOPPER_AUTH_APP_ID,e.GOOGLE_SHOPPER_AUTH_WEB_API_KEY])).digest('hex');pin(env);
test('offline production-shaped plan only: valid pin creates narrow storefront CSP draft; no credentials or mutation',async()=>{
 const copy=structuredClone(env),r=await googleActivationPlan({env,profile,headers});assert.equal(r.ok,true);assert.equal(r.activationNotAuthorized,true);assert.equal(r.adminCspUnchanged,true);
 assert.equal(r.authorizeExactHost,'www.tolimolimyanmar.com');assert.equal(r.expectedOAuthHandler,'https://'+project+'.firebaseapp.com/__/auth/handler');
 assert.deepEqual(r.storefrontOnlyCspDraft.map(x=>x.path),['/','/index.html','/original/','/original/index.html']);
 for(const x of r.storefrontOnlyCspDraft){assert.equal(x.removeInheritedCsp,true);assert.equal(x.crossOriginOpenerPolicy,'same-origin-allow-popups');assert.match(x.contentSecurityPolicy,/script-src 'self' https:\/\/www.gstatic.com\/firebasejs\/13.5.1\/ https:\/\/apis.google.com/);assert.match(x.contentSecurityPolicy,/frame-ancestors 'none'/);assert.match(x.contentSecurityPolicy,/form-action 'none'/);assert.ok(x.contentSecurityPolicy.includes('https://'+project+'.firebaseapp.com'));assert.ok(!x.contentSecurityPolicy.includes('tolimoli-shopper-auth-qa24.firebaseapp.com'));assert.ok(!x.contentSecurityPolicy.includes('tolimoli-myanmar-test.firebaseapp.com'));}
 assert.ok(!JSON.stringify(r).includes(key));assert.ok(!JSON.stringify(r).includes(profile.apiKey));assert.deepEqual(copy,env);
});
test('all bad pins, reserved TEST/project numbers, already-on or noncanonical config denied without leaking supplied inputs',async()=>{
 for(const overrides of [{GOOGLE_SHOPPER_AUTH_PROJECT:'tolimoli-shopper-auth-qa24',GOOGLE_SHOPPER_AUTH_DOMAIN:'tolimoli-shopper-auth-qa24.firebaseapp.com'},{GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:'863659181413',GOOGLE_SHOPPER_AUTH_APP_ID:'1:863659181413:web:0123456789abcdef'},{GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:'335018722434',GOOGLE_SHOPPER_AUTH_APP_ID:'1:335018722434:web:0123456789abcdef'},{GOOGLE_SHOPPER_AUTH_DOMAIN:'fake.invalid'},{GOOGLE_SHOPPER_AUTH_WEB_API_KEY:profile.apiKey},{BUSINESS_GOOGLE_BUYER_ENABLED:'1'},{APP_ENV:'rehearsal'}, {FIREBASE_AUTH_PROJECT:'tolimoli-myanmar-test'}]){
 const e={...env,...overrides};pin(e);const r=await googleActivationPlan({env:e,profile,headers});assert.equal(r.ok,false);assert.ok(!JSON.stringify(r).includes(key));}
 const bad={...env,GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:'0'.repeat(64)};assert.equal((await googleActivationPlan({env:bad,profile,headers})).ok,false);
});
test('CSP drift or already enabled profile requires review; preflight test routes not accepted as storefront',async()=>{
 for(const altered of [headers.replace("script-src 'self'","script-src 'self' 'unsafe-inline'"),headers+"\n/admin/\n  Content-Security-Policy: default-src *",headers.replace("frame-ancestors 'none'","frame-ancestors *"),headers.replace("style-src 'self' 'unsafe-inline'","style-src *"),headers.replace('media-src', 'unknown-src')])assert.equal((await googleActivationPlan({env,profile,headers:altered})).code,'header_review_required');
 assert.equal((await googleActivationPlan({env,profile:{...profile,googleAuth:{enabled:true}},headers})).ok,false);
});
