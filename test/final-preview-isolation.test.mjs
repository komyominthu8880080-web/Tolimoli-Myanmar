import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {onRequest} from '../functions/_middleware.js';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN as origin} from '../server/business/release-gate.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('standalone loopback color preview and its sources cannot be served by production or canonical redirect',async()=>{
 const routing=JSON.parse(await read('_routes.json'));assert.deepEqual(routing.include,['/*']);assert.deepEqual(routing.exclude,[]);
 let downstream=0;
 const db={prepare(sql){assert.match(sql,/SELECT 1 AS ready/);return {bind(scope){assert.equal(scope,BUSINESS_SCOPE);return {first:async()=>({ready:1})};}}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',TLM_BUSINESS_DB:db};
 const paths=['/variant-topology-test','/variant-topology-test/','/variant-topology-test/app.mjs','/variant-topology-test/style.css','/variant-topology-test/api/login','/variant-topology-test/api/inspect','/variant-topology-test/api/convert','/variant-topology-test/api/count','/test/variant-topology-ui/index.html','/test/variant-topology-ui/server.mjs','/test/variant-topology-ui/app.mjs','/test/variant-topology-ui/style.css','/test/fixtures/variant-topology-preview.mjs','/test/fixtures/variant-topology-ui-fixture.mjs','/api/business/variant-topology-test'];
 for(const target of [origin,'https://tolimolimyanmar.com','https://tolimoli-business-rehearsal-20261223.pages.dev'])for(const path of paths)for(const method of ['GET','POST']){
 const r=await onRequest({env,request:new Request(target+path,{method,...(method==='POST'?{body:'{}',headers:{origin:target,'content-type':'application/json'}}:{})}),next(){downstream++;throw Error('test_source_exposed');}});
 assert.ok([404,410].includes(r.status),target+path+' '+method+' '+r.status);
 assert.equal(r.headers.has('location'),false);
 }
 assert.equal(downstream,0);
});
test('no production entry point imports or exposes test-only owner color server; standalone server restricted to loopback',async()=>{
 const [m,e,b,p,a,h,s]=await Promise.all(['functions/_middleware.js','server/business/production-entry.mjs','server/business/business-http.mjs','client/existing-product-ui.mjs','original/admin-runtime.mjs','index.html','test/variant-topology-ui/server.mjs'].map(read));
 for(const x of [m,e,b,p,a,h])assert.doesNotMatch(x,/variant-topology-(?:test|ui|preview)|startVariantPreview|syntheticOwner/);
 assert.match(s,/listen\(0,'127\.0\.0\.1'/);assert.match(s,/req\.socket\.remoteAddress!=='127\.0\.0\.1'/);assert.match(s,/req\.headers\.forwarded/);
});
