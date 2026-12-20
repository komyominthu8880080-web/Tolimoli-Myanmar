import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readQaOrders} from '../lib/m810-qa-auth-reader.mjs';
import {onRequest} from '../functions/_middleware.js';
const endpoint='https://6c1321ac.tolimoli-myanmar.pages.dev';
const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app'};
const auth='Bearer qa.'+Buffer.from(JSON.stringify({aud:'tolimoli-myanmar-test',
 iss:'https://securetoken.google.com/tolimoli-myanmar-test',sub:'local-fixture',exp:Date.now()/1000+60})).toString('base64url')+'.mock';
const path='/online-qa/order/QA-DEMO-01';
const record={id:'QA-DEMO-01',payment:'COD',total:71234,customer:'စမ်းသပ်သူ',phone:'09000000000',address:'စမ်းသပ်လမ်း အမှတ် ၁၂၃',
 township:'စမ်းသပ်မြို့',status:'အော်ဒါလက်ခံရရှိ (Pending)',specialNote:'dropped'};
test('only the selected synthetic Firebase row is fetched; returns changed total without recalculation',async()=>{
 let calls=0;
 const r=await readQaOrders({request:new Request(endpoint+path,{headers:{authorization:auth}}),env},async (url,init)=>{
  calls++;assert.equal(new URL(url).pathname,'/qa_m810_waybills/QA-DEMO-01.json');
  assert.equal(init.method,'GET');assert.equal(init.redirect,'manual');assert.equal(init.cache,'no-store');
  return Response.json(record);
 });
 assert.equal(calls,1);assert.equal(r.status,200);
 assert.deepEqual((await r.json()).orders[0],{id:record.id,customer:record.customer,phone:record.phone,address:record.address,township:record.township,
  payment:'COD',total:71234,status:record.status,date:'2026-12-20',items:[]});
});
test('no anonymous, unknown IDs, query injection, or writes',async()=>{
 for(const [suffix,method,header,status] of [[path,'GET',null,401],['/online-qa/order/OTHER','GET',auth,404],[path+'?foo=x','GET',auth,404],
 [path,'POST',auth,405]]){
  const r=await readQaOrders({request:new Request(endpoint+suffix,{method,headers:header?{authorization:header}:{}}),env},()=>assert.fail('should not read'));
  assert.equal(r.status,status);
 }
});
test('no private data, no redirect and no Firebase rule bypass',async()=>{
 const request=new Request(endpoint+path,{headers:{authorization:auth}});
 for(const [reply,expected] of [[()=>Response.json({...record,phone:'not-a-dummy'}),502],[()=>new Response(null,{status:302,headers:{location:'https://example.com'}}),502],
 [()=>new Response(null,{status:403}),403]]){
  const r=await readQaOrders({request,env},reply);
  assert.equal(r.status,expected);
  assert.equal((await r.json()).orders,undefined);
 }
});
test('config only when private Console setup supplies the public QA web key; online CSP is scoped',async()=>{
 const envWithKey={...env,M810_QA_WEB_API_KEY:'AIza'+'a'.repeat(35)};
 const next=()=>new Response('<html></html>');
 const request=new Request(endpoint+'/online-qa/config');
 assert.equal((await onRequest({request,env,next})).status,503);
 assert.equal((await onRequest({request,env:envWithKey,next})).status,200);
 assert.match((await onRequest({request:new Request(endpoint+'/online-qa/'),env,next})).headers.get('content-security-policy'),/connect-src 'self' https:\/\/identitytoolkit\.googleapis\.com/u);
 assert.match((await onRequest({request:new Request(endpoint+'/'),env,next})).headers.get('content-security-policy'),/connect-src 'none'/u);
});
