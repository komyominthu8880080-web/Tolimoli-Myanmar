import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFile} from 'node:fs/promises';
import {independentGoogleTestHttp} from '../server/independent-google-test-http.mjs';
import {onRequest as middleware} from '../functions/_middleware.js';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',project='tolimoli-shopper-auth-qa24',key='AIzaSyDQbnzI9okYnXfUvcmRfM-F4pw1lGbQfPU',pin='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc',scope='tolimoli-business-rehearsal-v1',dbId='5c0ad4a1-819d-40c3-987a-002508d5a7a2',now=1798099200000;
const email='synthetic@example.test',uid='fixture-new-uid',subject='12345678901234567890';
const hash=s=>createHash('sha256').update(s).digest('hex');
const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId,get TLM_REHEARSAL_DB(){throw Error('DB forbidden');},get TLM_BUSINESS_DB(){throw Error('DB forbidden');}};
const encode=(claims={})=>['e30',Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,email,email_verified:true,exp:now/1000+3600,iat:now/1000,auth_time:now/1000,firebase:{sign_in_provider:'google.com',identities:{'google.com':[subject]}},...claims})).toString('base64url'),'c3ludGhldGlj'].join('.');
const fixture=(lookup={})=>{let calls=0;const options={designatedEmailHash:hash(email),clock:()=>now,transport:async(url,r)=>{calls++;const u=new URL(url);assert.equal(u.origin,'https://identitytoolkit.googleapis.com');assert.equal(u.pathname,'/v1/accounts:lookup');assert.equal(u.searchParams.get('key'),key);assert.equal(r.method,'POST');assert.equal(r.redirect,'manual');assert.ok(JSON.parse(r.body).idToken);return Response.json({users:[{localId:uid,email,emailVerified:true,providerUserInfo:[{providerId:'google.com',rawId:subject}],...lookup}]})}};return {options,calls:()=>calls};};
const req=(path='identity',token=encode(),over={})=>new Request(origin+'/api/independent-google-test/'+path,{method:'POST',headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin',...(token?{authorization:'Bearer '+token}:{})},body:'{}',...over});
const invoke=(request,fixtureEnv=env,options=fixture().options)=>independentGoogleTestHttp({request,env:fixtureEnv},options);
test('exact independent public config pin, TEST gate and no database binding required',async()=>{
 const f=fixture(),r=await invoke(req('config',null),env,f.options);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 const j=await r.json();assert.deepEqual(j,{ok:true,testOnly:true,config:{projectId:project,projectNumber:'863659181413',authDomain:project+'.firebaseapp.com',appId:'1:863659181413:web:002acb696520ac33de8d8c',apiKey:key},fingerprint:pin});
 assert.equal(j.fingerprint,hash(JSON.stringify(Object.values(j.config))));
 for(const x of [{APP_ENV:'production',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId},{APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:'wrong'}])assert.equal((await invoke(req('config',null),x,f.options)).status,404);
 assert.equal(f.calls(),0);
});
test('new exact-project and designated verified Google identity passes lookup, response contains only booleans',async()=>{
 const f=fixture();const r=await invoke(req(),env,f.options);assert.equal(r.status,200);assert.equal(f.calls(),1);
 assert.deepEqual(await r.json(),{ok:true,testOnly:true,providerVerified:true,separateAuthority:true,designatedAccountVerified:true,distinctFirebaseUid:true,isolatedBusinessUid:true,noBusinessDataAccess:true});
});
test('old production/TEST tokens, wrong issuer, password, tenant and unapproved email reject before lookup',async()=>{
 const f=fixture();for(const c of [{aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar'},{aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test'},{iss:'https://securetoken.google.com/tolimoli-myanmar'},{firebase:{sign_in_provider:'password'}},{firebase:{sign_in_provider:'google.com',tenant:'bad',identities:{'google.com':[subject]}}},{email:'other@example.test'},{email_verified:false},{exp:1},{sub:'guest_fixture'},{firebase:{sign_in_provider:'google.com',identities:{'google.com':['bad']}}}])assert.equal((await invoke(req('identity',encode(c)),env,f.options)).status,401);
 assert.equal(f.calls(),0);
});
test('authentication must match provider lookup, Google verified email and Google subject',async()=>{
 for(const change of [{email:'wrong@example.test'},{localId:'wrong'},{disabled:true},{emailVerified:false},{validSince:now/1000+1},{providerUserInfo:[{providerId:'password'}]},{providerUserInfo:[{providerId:'google.com',rawId:'999'}]},{providerUserInfo:[{providerId:'password'},{providerId:'google.com',rawId:subject}]}]){const f=fixture(change);assert.equal((await invoke(req(),env,f.options)).status,401);assert.equal(f.calls(),1);}
});
test('non-designated real handler rejects fixture identity even if lookup transport injected',async()=>{const f=fixture();const options={transport:f.options.transport,clock:f.options.clock};assert.equal((await invoke(req(),env,options)).status,401);assert.equal(f.calls(),0);});
test('strict route and request body; no checkout member chat or order surface; no guest downgrade',async()=>{
 const f=fixture();assert.equal((await invoke(req('config',encode()),env,f.options)).status,400);
 assert.equal((await invoke(req('identity',null),env,f.options)).status,401);
 assert.equal((await invoke(req('identity',encode(),{body:'{"project":"fake"}'}),env,f.options)).status,400);
 for(const p of ['shop','member','chat','orders','admin','checkout','wallet','draw','redeem'])assert.equal((await invoke(req(p),env,f.options)).status,404);
 const cross=new Request(origin+'/api/independent-google-test/identity',{method:'POST',headers:{origin:'https://www.tolimolimyanmar.com','content-type':'application/json'},body:'{}'});assert.equal((await invoke(cross,env,f.options)).status,404);assert.equal(f.calls(),0);
});
test('exact static and API middleware gates preserve existing test project pages',async()=>{
 let downstream=0;const next=()=>{downstream++;return new Response('next');};
 for(const p of ['/independent-google-test','/independent-google-test.html','/independent-google-test-assets/app.mjs','/independent-google-test-assets/style.css','/google-shop-test','/group-chat-test','/lucky-wheel-test','/feature-admin-test'])assert.equal((await middleware({request:new Request(origin+p),env,next})).status,200);
 for(const p of ['/api/independent-google-test/config','/api/independent-google-test/identity','/api/group-chat-test/command','/api/lucky-wheel-test/draw'])assert.equal((await middleware({request:new Request(origin+p,{method:'POST'}),env,next})).status,200);
 for(const p of ['/independent-google-test-assets/not-allowed','/api/independent-google-test/other','/independent-google-test?who=bad','/api/independent-google-test/config'])assert.equal((await middleware({request:new Request(origin+p),env,next})).status,404);
 assert.equal((await middleware({request:new Request('https://www.tolimolimyanmar.com/independent-google-test'),env,next})).status,404);assert.equal(downstream,12);
 const header=await readFile(new URL('../public/_headers',import.meta.url),'utf8'),sections=header.split('\n/independent-google-test\n');
 assert.equal(sections.length,2);assert.ok(sections[1].includes(project+'.firebaseapp.com'));assert.ok(!sections[1].includes('tolimoli-myanmar-test.firebaseapp.com'));
});
