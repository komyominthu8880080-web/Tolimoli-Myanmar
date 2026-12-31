import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {adminOrdersReviewTestGate as gate} from '../server/admin-orders-review-test-gate.mjs';
import {onRequest} from '../functions/_middleware.js';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2'};
const context=(url,method='GET',settings=env)=>({request:new Request(url,{method}),env:settings,next:()=>new Response('STATIC TEST ONLY')});
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8'),names=await readdir(new URL('../public/admin-orders-review-assets',import.meta.url));
test('exact canonical admin synthetic page and assets accept GET/HEAD only; all aliases, queries, mutation, wrong binding or scope denied',async()=>{
 assert.deepEqual(names.sort(),['app.mjs','existing-admin-order-ui.mjs','existing-history-ui.mjs','fixture.mjs','style.css']);
 for(const path of ['/admin-orders-review-test','/admin-orders-review-test.html',...names.map(n=>'/admin-orders-review-assets/'+n)]){
  for(const method of ['GET','HEAD']){const c=context(origin+path,method);assert.equal(gate(c),true);assert.equal(await (await onRequest(c)).text(),'STATIC TEST ONLY');}
  for(const c of [context('https://www.tolimolimyanmar.com'+path),context('https://preview.'+new URL(origin).hostname+path),context(origin+path+'?x=1'),context(origin+path,'POST'),context(origin+path,'GET',{...env,APP_ENV:'production'}),context(origin+path,'GET',{...env,BUSINESS_RELEASE_SCOPE:'live'}),context(origin+path,'GET',{...env,REHEARSAL_DB_ID:'incorrect'}),context(origin+path,'GET',{...env,TLM_BUSINESS_DB:{prepare(){throw Error('must not access DB')}}})]){assert.equal(gate(c),false);assert.equal((await onRequest(c)).status,404);}
 }
 for(const path of ['/admin-orders-review-assets','/admin-orders-review-assets/unknown.mjs','/admin-orders-review-assets/app.mjs.bak','/admin-orders-review-test-other','/admin-orders-review-test/extra'])assert.equal((await onRequest(context(origin+path))).status,404);
 assert.equal((await onRequest(context(origin+'/api/admin-orders-review-test/status','POST'))).status,404);
 assert.equal(gate(context(origin+'/customer-ui-test')),null);assert.equal((await onRequest(context(origin+'/customer-ui-test'))).status,200);
 assert.equal(gate(context(origin+'/full-shop-test')),null);assert.equal((await onRequest(context(origin+'/full-shop-test-assets/media/sample.mp4','GET',{...env,TLM_REHEARSAL_DB:{prepare(){},batch(){}}}))).status,200);
});
test('page has exact reviewed updated adapter bytes; no external links, credentials or production data; route CSP forbids all network and frames',async()=>{
 const hash=async p=>createHash('sha256').update(await readFile(new URL('../public/admin-orders-review-assets/'+p,import.meta.url))).digest('hex');
 assert.equal(await hash('existing-admin-order-ui.mjs'),'ce67747fd76fbc2c3542cf489a061126ac526867bc1e0fa60cc61958b8a0f809');
 assert.equal(await hash('existing-history-ui.mjs'),'43161e582ed9d7f10f14212de388ec53faec9d27b473ee5f5d6b3174a0ef4c7e');
 const html=await read('public/admin-orders-review-test.html'),headers=await read('public/_headers');
 assert.doesNotMatch(html,/https?:\/\/|tel:|mailto:|09[-\d]{7,11}|<form|<iframe|<img/i);assert.match(html,/TEST ONLY/);assert.match(html,/connect-src 'none'/);
 assert.equal(/<input[^>]*\bvalue="[^"]+"/i.test(html),false);
 for(const p of ['/admin-orders-review-test','/admin-orders-review-test.html']){const block=headers.split(/\n(?=\/)/g).find(x=>x.split('\n')[0]===p);assert.ok(block);for(const pattern of [/connect-src 'none'/,/frame-src 'none'/,/frame-ancestors 'none'/,/form-action 'none'/,/img-src 'none'/,/Cache-Control: no-store/,/noindex, nofollow/])assert.match(block,pattern);assert.doesNotMatch(block,/https?:\/\//);}
 const g=await read('server/admin-orders-review-test-gate.mjs');assert.doesNotMatch(g,/\.prepare\(|\.batch\(|fetch\(/);
});
