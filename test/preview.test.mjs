import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { onRequest } from '../functions/_middleware.js';
import { createHandoff, activeOrderFromDashboard } from '../js/admin-m810-handoff.mjs';

const origin = 'https://aa12bc34.tolimoli-myanmar.pages.dev';
const binding = { APP_ENV: 'preview', FIREBASE_DB_URL:'https://example-test-default-rtdb.example-region.firebasedatabase.app' };
const invoke = async ({ url=origin+'/',method='GET',env=binding }={}) => {
  let served=0;
  const response=await onRequest({request:new Request(url,{method}),env,next:async()=>{
    served++;
    return new Response(method==='HEAD'?null:'asset');
  }});
  return {response,served};
};

test('exact synthetic preview route gets strict no-network policy',async()=>{
  for(const path of ['/','/index.html','/js/admin-m810-handoff.mjs?v=20261220m810b']){
    const {response,served}=await invoke({url:origin+path});
    assert.equal(response.status,200);
    assert.equal(served,1);
    assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);
    assert.equal(response.headers.get('x-tolimoli-preview'),'m810-synthetic-no-data');
    if(path.includes('.mjs'))assert.match(response.headers.get('content-type'),/text\/javascript/);
  }
});

test('production domains, missing/wrong binding, and non-HTTPS never serve content',async()=>{
  for(const options of [
    {url:'https://www.tolimolimyanmar.com/'},{url:'https://tolimoli-myanmar.pages.dev/'},
    {url:'https://unrelated.tolimoli-myanmar.pages.dev/'},{url:'http://aa12bc34.tolimoli-myanmar.pages.dev/'},
    {env:{}},{env:{...binding,APP_ENV:'production'}},
    {env:{...binding,FIREBASE_DB_URL:'https://shop-default-rtdb.example-region.firebasedatabase.app'}}
  ]){
    const {response,served}=await invoke(options);
    assert.equal(response.status,503);
    assert.equal(served,0);
  }
});

test('no orders, admin, uploads, mutation, or source paths are exposed',async()=>{
  for(const suffix of ['/api/orders','/api/admin-auth','/api/admin-db','/api/upload','/README.md','/test/preview.test.mjs']){
    const {response,served}=await invoke({url:origin+suffix});
    assert.equal(response.status,404);
    assert.equal(served,0);
  }
  const {response,served}=await invoke({method:'POST'});
  assert.equal(response.status,405);
  assert.equal(served,0);
});

test('fixture uses real handoff with one-shot behavior but no external dependency', async()=>{
  const order={id:'QA-DEMO-01',customer:'စမ်းသပ်သူ',phone:'09000000000',address:'စမ်းသပ်လမ်း',total:71000,payment:'COD'};
  const win={getAdminToken:()=> 'qa-fixture-marker-no-api',currentActiveOrderForDetail:order};
  const doc={getElementById:()=>({classList:{contains:()=>true}})};
  const bridge=createHandoff({activeOrder:()=>activeOrderFromDashboard(win,doc),render:()=> 'data:image/png;base64,fixture'});
  const id='00000000-m810-4000-b000-000000000001';
  assert.equal(bridge.begin(id),'waiting');
  await new Promise(setImmediate);
  assert.equal(bridge.take(id).id,'QA-DEMO-01');
  assert.equal(bridge.take(id).state,'order-changed');
  const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/https?:\/\//);
});
