import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,readdir} from 'node:fs/promises';
import {customerUiTestGate} from '../server/customer-ui-test-gate.mjs';
import {onRequest} from '../functions/_middleware.js';
import {stockStatus,initialVariant,availableToAdd,quantityControls} from '../public/customer-ui-test-assets/buyer-stock.mjs';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',path='/customer-ui-test',env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2'};
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8'),context=(url,method='GET',settings=env)=>({request:new Request(url,{method}),env:settings,next:()=>new Response('SYNTHETIC STATIC ONLY')});
const files=['/customer-ui-test','/customer-ui-test.html','/customer-ui-test-exit','/customer-ui-test-exit.html','/customer-ui-test-assets/provider-test',...await Promise.all((await readdir(new URL('../public/customer-ui-test-assets',import.meta.url),{withFileTypes:true})).filter(x=>x.isFile()).map(x=>'/customer-ui-test-assets/'+x.name)),...((await readdir(new URL('../public/customer-ui-test-assets/css',import.meta.url))).map(x=>'/customer-ui-test-assets/css/'+x))];
await test('exact canonical TEST route and every shipped new file: GET/HEAD only; no production/preview alias, query, POST, wrong scope or live binding',async()=>{
 for(const path of files){for(const method of ['GET','HEAD']){let c=context(origin+path,method);assert.equal(customerUiTestGate(c),true);assert.equal(await (await onRequest(c)).text(),'SYNTHETIC STATIC ONLY');}
 for(const c of [context('https://www.tolimolimyanmar.com'+path),context('https://preview.'+new URL(origin).hostname+path),context(origin+path+'?token=TEST'),context(origin+path,'POST'),context(origin+path,'GET',{...env,APP_ENV:'production'}),context(origin+path,'GET',{...env,REHEARSAL_DB_ID:'incorrect'}),context(origin+path,'GET',{...env,BUSINESS_RELEASE_SCOPE:'live'}),context(origin+path,'GET',{...env,TLM_BUSINESS_DB:{prepare(){throw Error('forbidden')}}})]){assert.equal(customerUiTestGate(c),false);assert.equal((await onRequest(c)).status,404);}
 }
 for(const x of [path+'/missing',path+'-assets/unknown.js',path+'-fake'])assert.equal((await onRequest(context(origin+x))).status,404);
});
await test('no new API or D1 usage; unrelated previous TEST media route still authorized with its existing binding',async()=>{
 assert.equal(customerUiTestGate(context(origin+'/api/customer-ui-test')),null);assert.equal(customerUiTestGate(context(origin+'/full-shop-test')),null);
 const c=context(origin+'/full-shop-test-assets/media/sample.mp4','GET',{...env,TLM_REHEARSAL_DB:{prepare(){},batch(){}}});assert.equal((await onRequest(c)).status,200);
 const gate=await read('server/customer-ui-test-gate.mjs');assert.doesNotMatch(gate,/\.prepare\(|\.batch\(|fetch\(/);
});
const runtime=await read('public/customer-ui-test-assets/runtime.mjs'),catalog=await read('public/customer-ui-test-assets/catalog.mjs'),services=await read('public/customer-ui-test-assets/preview-services.mjs'),html=await read('public/customer-ui-test.html'),headers=await read('public/_headers');
await test('strict CSP only for new pages; no network, real auth SDK, storage or external media',()=>{
 const blocks=headers.trim().split(/\n(?=\/)/g);
 for(const x of [path,path+'.html',path+'-exit',path+'-exit.html']){const b=blocks.find(xb=>xb.split('\n')[0]===x);assert.ok(b);for(const pattern of [/connect-src 'none'/,/form-action 'none'/,/object-src 'none'/,/frame-ancestors 'none'/,/media-src 'self'/])assert.match(b,pattern);assert.doesNotMatch(b,/firebase|googleapis|youtube\.com|https:\/\/\*/);}
 assert.match(html,/TEST ONLY · Customer UI/);assert.equal(/<iframe|(?:href|src)="(?:https?:|tel:|mailto:)|\b09\d{7,11}\b|id="(?:adminModal|adminOrderDetailModal|customAdminPinModal|categoryReorderModal|orderEditModal|stockAdjustmentModal|cfg[^"]*)"|data-tlm-action="owner-/.test(html),false,'no owner controls, contacts or external links');assert.equal(/<input[^>]*\bvalue="[^"]+"/i.test(html),false,'no populated payment or identity input'); assert.ok([...html.matchAll(/<input[^>]*type="file"[^>]*>/gi)].every(m=>m[0].includes('disabled=')));
 for(const source of [runtime,catalog,services])assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|document\.cookie|window\.open|signInWithPopup|firebaseapp\.com|www\.tolimolimyanmar\.com)\b/);
 assert.match(runtime,/loc\.replace\('\/customer-ui-test-exit'\)/);assert.match(runtime,/installQuickExit\(document,location\)/);assert.doesNotMatch(runtime,/https:\/\/www\.google\.com/);
 assert.match(runtime,/by\('btnSubmitOrder'\)\.disabled=true/);assert.match(runtime,/function submit\(\)\{note\('TEST ONLY · Checkout OFF'\)/);
 assert.doesNotMatch(services,/AIza|apiKey|projectId|Authorization|firebase/);
});
const box={location:{origin,pathname:path,search:''},Response,URL};
vm.runInNewContext(services.replaceAll('export ','')+'\n;globalThis.f={previewFetch,previewAuth};',box);
await test('synthetic fixture rows cover all stock states, local-only gallery and explicit missing address case; mutation endpoints and mock chat never write',async()=>{
 const call=(p,body={})=>box.f.previewFetch('/api/business/'+p,{method:'POST',body:JSON.stringify(body)});
 const response=await(await call('catalog',{after:''})).json();assert.equal(response.products.length,8);assert.ok(response.products.every(x=>x.name.startsWith('TEST ONLY')&&x.images.every(v=>v.startsWith(origin+'/full-shop-test-assets/media/'))));
 assert.deepEqual([...new Set(response.products.map(p=>stockStatus(p.stock,{locale:'en'}).kind))].sort(),['available','empty','low']);
 const care=response.products.find(p=>p.sku==='QA-CARE-01'),caseProduct=response.products.find(p=>p.sku==='QA-CASE-02');assert.equal(initialVariant(caseProduct),'Gold');assert.equal(initialVariant(care),'');
 assert.equal(availableToAdd(care,'Navy',{cart:[{id:care.id,color:'Navy',qty:2}]}),3);assert.deepEqual(quantityControls(3,3,true),{minus:true,plus:false,add:true});
 assert.ok(care.videos.every(v=>v.startsWith(origin)));assert.ok(care.videos.some(v=>v.endsWith('/provider-test')));
 const deli=await(await call('delivery-info')).json();assert.ok(deli.branches[0].publicAddress.startsWith('TEST'));assert.ok(deli.stations[0].publicAddress.startsWith('TEST'));assert.equal(deli.stations[1].publicAddress,undefined);
 for(const p of ['checkout','guest','quote','member','chat','community','google-config','receipt'])assert.equal((await call(p)).status,403);
 assert.equal((await box.f.previewFetch('/api/business/catalog',{method:'GET'})).status,403);
 assert.equal(box.f.previewAuth.signedIn(),false);box.f.previewAuth.mockSignIn();assert.equal(box.f.previewAuth.signedIn(),true);assert.equal((await box.f.previewAuth.read()).enabled,false);await assert.rejects(()=>box.f.previewAuth.send({}),/TEST_CHAT_OFF/);await box.f.previewAuth.logout();assert.equal(box.f.previewAuth.signedIn(),false);
 const after=await(await call('catalog',{after:''})).json();assert.deepEqual(after,response);
});
await test('gallery, stock, quantity, delivery and Google feedback controls present in exact adapted combined UI source',async()=>{
 for(const pattern of [/for\(const surface of \[media,mediaNav\]\)/,/Math\.abs\(dx\)>=44/,/setStorefrontImage\(im,productImage/,/quantityControls\(qty,limit\(\),!!policy&&!confirmed\)/,/mountDeliveryDirectory\(root,data,\{add,fmt\}\)/,/googleButton\.id='shopGoogleLoginButton'/,/if\(!googleReady\)\{await prepare\(true\);return;\}/,/result\.reason==='blocked'/,/result\.reason==='cancelled'/,/result\.reason==='configuration'/,/previewAuth\.mockSignIn\(\)/])assert.match(runtime,pattern);
 assert.match(catalog,/const state=stockStatus\(p.stock,\{locale,browseOnly\}\)/);
 const media=await read('public/customer-ui-test-assets/provider-test.html');assert.doesNotMatch(media,/<script|<iframe|https?:|<form/);
 const exit=await read('public/customer-ui-test-exit.html');assert.match(exit,/<title>Page closed<\/title>/);assert.doesNotMatch(exit,/<script|https?:/);
});
