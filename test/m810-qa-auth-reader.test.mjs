import assert from 'node:assert/strict';
import test from 'node:test';
import { readQaOrders } from '../lib/m810-qa-auth-reader.mjs';
const db='https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
const base='https://qa-m810-preview.tolimoli-myanmar.pages.dev';
const env={APP_ENV:'preview',FIREBASE_DB_URL:db};
const mkToken=(aud='tolimoli-myanmar-test')=>'test.'+Buffer.from(JSON.stringify({
 aud,iss:'https://securetoken.google.com/'+aud,sub:'qa-testing-uid',exp:Math.floor(Date.now()/1000)+100
})).toString('base64url')+'.test';
const mk=(opts={})=>new Request((opts.base||base)+(opts.path||'/qa-firebase-orders'),{method:opts.method||'GET',headers:opts.token===''?{}:{authorization:'Bearer '+(opts.token||mkToken())}});
const stop=()=>assert.fail('Unexpected fetch');
for(const entry of [
 ['other host',{base:'https://www.tolimolimyanmar.com'},env,404],
 ['prod env',{}, {...env,APP_ENV:'production'},404],
 ['prod database',{}, {...env,FIREBASE_DB_URL:db.replace('-test','')},404],
 ['write',{method:'POST'},env,405],
 ['no auth',{token:''},env,401],
 ['prod token',{token:mkToken('tolimoli-myanmar')},env,401],
 ['arbitrary path',{path:'/qa-firebase-orders?path=shop_orders'},env,404]
]) test(entry[0],async()=>assert.equal((await readQaOrders({request:mk(entry[1]),env:entry[2]},stop)).status,entry[3]));
function sample(id){return {id,payment:id.endsWith('01')?'COD':'KBZPay',total:71000,customer:'စမ်းသပ်သူ',phone:'09000000000',address:'စမ်းသပ်လမ်း အမှတ် ၁၂၃',township:'စမ်းသပ်မြို့',deliveryService:'ကားဂိတ်ချ Deli',busGate:'စမ်းသပ်ကားဂိတ်',excluded:'unexpected field'};}
test('Firebase rules denial is terminal, no local fixture fallback',async()=>{
 const r=await readQaOrders({request:mk(),env},()=>new Response('denied',{status:401}));
 assert.equal(r.status,403);assert.equal((await r.json()).orders,undefined);
});
test('reads only two known rows, no credential or extra field returned',async()=>{
 const token=mkToken(); const reads=[];
 const r=await readQaOrders({request:mk({token}),env},(u,o)=>{
  const url=new URL(u);assert.equal(url.origin,db);assert.equal(url.searchParams.get('auth'),token);
  assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');assert.equal(o.cache,'no-store');
  reads.push(url.pathname);const id=url.pathname.split('/').at(-1).replace('.json','');
  return Response.json(sample(id));
 });
 assert.equal(r.status,200);assert.deepEqual(reads,['/qa_m810_waybills/QA-DEMO-01.json','/qa_m810_waybills/QA-DEMO-02.json']);
 const value=await r.json();assert.equal(value.source,'test-firebase');
 assert.deepEqual(value.orders.map(x=>x.collection),['COD: 71,000 MMK','DO NOT COLLECT']);
 assert(!JSON.stringify(value).includes(token));assert(!JSON.stringify(value).includes('excluded'));
});
test('refuses non-fixture data without exposing it',async()=>{
 const r=await readQaOrders({request:mk(),env},u=>{let id=new URL(u).pathname.split('/').at(-1).replace('.json','');return Response.json({...sample(id),customer:'not-fixture'});});
 assert.equal(r.status,502);assert(!JSON.stringify(await r.json()).includes('not-fixture'));
});

test('redirects fail closed without following the location',async()=>{
 const res=await readQaOrders({request:mk(),env},()=>new Response(null,{status:302,headers:{Location:'https://example.com/'}}));
 assert.equal(res.status,502);
});
