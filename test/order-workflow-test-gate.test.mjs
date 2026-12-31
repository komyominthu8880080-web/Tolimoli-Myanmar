import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';
import {assetNames,orderWorkflowTestGate as gate} from '../server/order-workflow-test-gate.mjs';
import {onRequest} from '../functions/_middleware.js';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev', env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2'};
const ctx=(url,method='GET',settings=env)=>({request:new Request(url,{method}),env:settings,next:()=>new Response('STATIC TEST ONLY')});
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('workflow static route accepts only exact QA host and approved asset names; no DB, payment, API or alternate host',async()=>{
 assert.deepEqual((await readdir(new URL('../public/order-workflow-test-assets',import.meta.url))).sort(),[...assetNames].sort());
 for(const path of ['/order-workflow-test','/order-workflow-test.html',...assetNames.map(n=>'/order-workflow-test-assets/'+n)]){
  for(const method of ['GET','HEAD'])assert.equal(gate(ctx(origin+path,method)),true);
  for(const c of [ctx('https://www.tolimolimyanmar.com'+path),ctx('https://branch.'+new URL(origin).hostname+path),ctx(origin+path+'?x=1'),ctx(origin+path,'POST'),ctx(origin+path,'GET',{...env,APP_ENV:'production'}),ctx(origin+path,'GET',{...env,BUSINESS_RELEASE_SCOPE:'other'}),ctx(origin+path,'GET',{...env,REHEARSAL_DB_ID:'other'}),ctx(origin+path,'GET',{...env,TLM_BUSINESS_DB:{prepare(){throw Error('must not access')}}})]){assert.equal(gate(c),false);assert.equal((await onRequest(c)).status,404);}
 }
 for(const p of ['/order-workflow-test-assets/unknown.mjs','/order-workflow-test/extra','/api/order-workflow-test','/api/order-workflow-test/dispatch'])assert.equal((await onRequest(ctx(origin+p))).status,404);
 assert.equal(gate(ctx(origin+'/checkout-recovery-test')),null);assert.equal((await onRequest(ctx(origin+'/checkout-recovery-test'))).status,200);
});
test('workflow HTML has strict network-free CSP, synthetic-only disclosure and no customer or payment source',async()=>{
 const html=await read('public/order-workflow-test.html'),app=await read('public/order-workflow-test-assets/app.mjs'),fixture=await read('public/order-workflow-test-assets/fixture.mjs'),headers=await read('public/_headers');
 assert.match(html,/TEST ONLY/);assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.match(html,/frame-src 'none'/);assert.doesNotMatch(html,/https?:\/\/|<form|<iframe|09[-\d]{7,11}/i);
 assert.match(app,/transport:data\.transport/);assert.match(app,/PRINT SUPPRESSED/);assert.doesNotMatch(app,/window\.print\s*\(|localStorage|sessionStorage|\bfetch\s*\(/);assert.doesNotMatch(fixture,/\bfetch\s*\(/);
 for(const p of ['/order-workflow-test','/order-workflow-test.html','/order-workflow-test-assets/*']){const block=headers.split(/\n(?=\/)/g).find(x=>x.split('\n')[0]===p);assert.ok(block);for(const re of [/connect-src 'none'/,/frame-src 'none'/,/frame-ancestors 'none'/,/form-action 'none'/,/Cache-Control: no-store/,/noindex, nofollow/])assert.match(block,re);}
});
