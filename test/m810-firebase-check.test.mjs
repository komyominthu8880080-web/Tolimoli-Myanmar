import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyFirebasePreview} from '../lib/m810-firebase-check.mjs';
const origin='https://qa-m810-preview.tolimoli-myanmar.pages.dev';
const db='https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
const proof='7'.repeat(64);
const token='X'.repeat(64);
const now=Date.UTC(2026,11,20,9);
const config={APP_ENV:'preview',FIREBASE_DB_URL:db,M810_PREVIEW_PROOF:proof,M810_TEST_READER_TOKEN:token,M810_TEST_READER_EXPIRES_AT:new Date(now+600000).toISOString()};
const req=(opts={})=>new Request((opts.origin||origin)+(opts.path||'/qa-firebase-check'),{method:opts.method||'GET',headers:{'x-m810-preview-proof':opts.proof??proof}});
const forbidden=()=>{assert.fail('Unexpected network use')};
for(const [name,request,env,expected] of [
 ['production hostname',req({origin:'https://www.tolimolimyanmar.com'}),config,404],
 ['production mode',req(),{...config,APP_ENV:'production'},404],
 ['production database',req(),{...config,FIREBASE_DB_URL:db.replace('-test','')},404],
 ['unrelated preview',req({origin:'https://nomatch.tolimoli-myanmar.pages.dev'}),config,404],
 ['unrelated route',req({path:'/api/orders'}),config,404],
 ['arbitrary record query',req({path:'/qa-firebase-check?path=/shop_orders'}),config,404],
 ['wrong proof',req({proof:'8'.repeat(64)}),config,404],
 ['missing proof',req({proof:''}),config,404],
 ['no writes',req({method:'POST'}),config,405],
 ['no preview key',req(),{...config,M810_TEST_READER_TOKEN:''},503],
 ['expired',req(),{...config,M810_TEST_READER_EXPIRES_AT:new Date(now-1).toISOString()},503],
 ['long credential window',req(),{...config,M810_TEST_READER_EXPIRES_AT:new Date(now+3600001).toISOString()},503],
]){
 test(name,async()=>assert.equal((await verifyFirebasePreview({request,env},forbidden,now)).status,expected));
}
function fixtures(url,opts) {
 assert.equal(opts.method,'GET');
 assert.equal(opts.redirect,'error');
 assert.equal(opts.headers.authorization,'Bearer '+token);
 assert.equal(new URL(url).origin,db);
 const id=new URL(url).pathname.split('/')[2].replace('.json','');
 assert.match(new URL(url).pathname,/^\/qa_m810_waybills\/QA-DEMO-0[12]\.json$/);
 return {id,payment:id==='QA-DEMO-01'?'COD':'KBZPay',total:71000,customer:'စမ်းသပ်သူ',phone:'09000000000',neverSend:'internal'};
}
test('read only two exact test records and return allowlisted summary',async()=>{
 const paths=[];
 const res=await verifyFirebasePreview({request:req(),env:config},(url,opts)=>{paths.push(url);return Response.json(fixtures(url,opts))},now);
 assert.equal(res.status,200);
 assert.deepEqual(paths,[db+'/qa_m810_waybills/QA-DEMO-01.json',db+'/qa_m810_waybills/QA-DEMO-02.json']);
 assert.deepEqual(await res.json(),{ok:true,source:'test-firebase',orders:[{id:'QA-DEMO-01',collection:'COD: 71,000 MMK'},{id:'QA-DEMO-02',collection:'DO NOT COLLECT'}]});
 assert.equal(res.headers.get('cache-control'),'no-store');
});
test('a changed COD amount cannot be silently printed',async()=>{
 const res=await verifyFirebasePreview({request:req(),env:config},(url,opts)=>Response.json({...fixtures(url,opts),total:1}),now);
 assert.equal(res.status,502);
 assert.equal((await res.json()).orders,undefined);
});
test('Firebase denial fails closed and hides upstream data',async()=>{
 const res=await verifyFirebasePreview({request:req(),env:config},()=>new Response('upstream-private-details',{status:401}),now);
 assert.equal(res.status,502);
 const t=await res.text();
 assert(!t.includes('upstream-private-details')&&!t.includes(token));
});
