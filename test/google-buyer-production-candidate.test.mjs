import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import schema from '../server/business/schema.mjs';
import {boundarySchema} from '../server/business/business-http.mjs';
import {productionEntry} from '../server/business/production-entry.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
import {emergencySchema,emergencyInitialInsert} from '../server/business/checkout-emergency.mjs';
import {sessionSchema} from '../server/m810/lib/m810-production-route.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const now=1797984000000,t=Math.floor(now/1000),owner='fixture-owner',native='fixture-m810-owner',buyer='fixture-old-buyer',providerSubject='12345678901234567890',mail='synthetic@example.test';
const separateProject='tolimoli-shopper-auth-fixture',originalProject='tolimoli-myanmar',separateNumber='999888777666',separateApp='1:'+separateNumber+':web:0123456789abcdef',separateKey='AIza'+'S'.repeat(35),originalKey='A'.repeat(40);
const setPin=env=>env.GOOGLE_SHOPPER_AUTH_CONFIG_SHA256=digest(JSON.stringify([env.GOOGLE_SHOPPER_AUTH_PROJECT,env.GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER,env.GOOGLE_SHOPPER_AUTH_DOMAIN,env.GOOGLE_SHOPPER_AUTH_APP_ID,env.GOOGLE_SHOPPER_AUTH_WEB_API_KEY]));
function fixture({enabled=true,policy='separate-project-unbound-v1'}={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const q of [...schema,...boundarySchema,...sessionSchema])sql.exec(q);
 const sha='c'.repeat(64);
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run('product','P1',JSON.stringify({id:'P1',sku:'S1',name:'Synthetic',price:15000,cost:8000}));
 sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run('member','M1',JSON.stringify({code:'M1',name:'Fixture',walletCredit:2000,points:300,totalSpent:250000,orderCount:5,manualTier:'Gold'}));
 sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run('P1','');
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',sha,1,1);
 sql.prepare("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)").run(owner,now);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 const statement=(q,args=[])=>({first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>({success:true,meta:{changes:Number(sql.prepare(q).run(...args).changes)}}),bind:(...p)=>statement(q,p)});
 const db={prepare:statement,batch:async xs=>{sql.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.all());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:originalKey,TLM_BUSINESS_DB:db,BUSINESS_GOOGLE_BUYER_ENABLED:enabled?'1':'0',BUSINESS_GOOGLE_ACCOUNT_POLICY:policy,M810_RELEASE_SCOPE:BUSINESS_SCOPE,M810_DAILY_ENABLED:'1',M810_DAILY_MODE:'standard',M810_OWNER_UID:native,M810_DAILY_LINK_KEY:'1'.repeat(64),M810_DAILY_DEVICE_SHA256:'a'.repeat(64)};
 Object.assign(env,{GOOGLE_SHOPPER_AUTH_PROJECT:separateProject,GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:separateNumber,GOOGLE_SHOPPER_AUTH_DOMAIN:separateProject+'.firebaseapp.com',GOOGLE_SHOPPER_AUTH_APP_ID:separateApp,GOOGLE_SHOPPER_AUTH_WEB_API_KEY:separateKey});setPin(env);
 const responses=new Map(),keys=[];let calls=0;
 const encode=(claims,lookup,key=claims.aud===separateProject?separateKey:originalKey)=>{const jwt=['e30',Buffer.from(JSON.stringify(claims)).toString('base64url'),'c3ludGhldGlj'].join('.');responses.set(jwt,{lookup,key});return 'Bearer '+jwt;};
 const token=(uid=buyer,provider='google.com',claims={},lookup={})=>{
  const isGoogle=provider==='google.com',project=isGoogle?separateProject:originalProject;
  return encode({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:t+3600,iat:t,auth_time:t,email:mail,email_verified:true,firebase:{sign_in_provider:provider,identities:isGoogle?{'google.com':[providerSubject],email:[mail]}:{email:[mail]}},...claims},{localId:uid,email:mail,emailVerified:true,providerUserInfo:isGoogle?[{providerId:'google.com',rawId:providerSubject}]:[{providerId:'password'}],...lookup},isGoogle?separateKey:originalKey);
 };
 const transport=async(url,r)=>{assert.equal(new URL(url).origin,'https://identitytoolkit.googleapis.com');calls++;const jwt=JSON.parse(r.body).idToken;assert.ok(responses.has(jwt));const selected=new URL(url).searchParams.get('key'),value=responses.get(jwt);keys.push(selected);return value.lookup===null||selected!==value.key?Response.json({}, {status:400}):Response.json({users:[value.lookup]});};
 const invoke=(path,body,auth,headers={})=>productionEntry({request:new Request(BUSINESS_ORIGIN+path,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'sec-fetch-site':'same-origin',...(body===null?{}:{'content-type':'application/json'}),...(auth?{authorization:auth}:{}),...headers},...(body===null?{}:{body:JSON.stringify(body)})}),env},{transport,clock:()=>now});
 const request=(route,body,auth,headers)=>invoke('/api/business/'+route,body,auth,headers);
 const issue=auth=>invoke('/api/m810-daily',null,auth,{'x-m810-action':'issue'});
 return {sql,db,env,token,encode,request,issue,invoke,calls:()=>calls,keys};
}
const namespaced='google_'+digest(separateProject+':google.com:'+providerSubject);
test('Google provider gate and explicit separate-account policy fail before lookup',async()=>{
 for(const opts of [{enabled:false},{policy:'same-email'},{policy:''}]){const f=fixture(opts);assert.equal((await f.request('identity',{},f.token())).status,401);assert.equal(f.calls(),0);}
});
test('wrong app project, missing provider, unknown provider, guest and reserved UID reject',async()=>{
 const f=fixture();for(const auth of [f.token(buyer,'google.com',{aud:'tolimoli-myanmar-test'}),f.token(buyer,'google.com',{firebase:{}}),f.token(buyer,'custom'),f.token('guest_fixture'),f.token(namespaced,'password')])assert.equal((await f.request('identity',{},auth)).status,401);assert.equal(f.calls(),0);
});
test('Google owner and M810 owner UIDs can neither become shoppers nor privileged actors',async()=>{
 const f=fixture();for(const uid of [owner,native]){const a=f.token(uid);assert.equal((await f.request('admin',{type:'inventory_view'},a)).status,401);assert.equal((await f.request('identity',{},a)).status,401);assert.equal((await f.request('chat',{type:'chat_list',after:'',limit:10},a)).status,401);}
 assert.equal((await f.issue(f.token(native))).status,401);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_m810_sessions').get().n,0);const result=await f.invoke('/api/admin-auth',{pin:'M810-'+'a'.repeat(32)},f.token(native));assert.equal(result.status,404);assert.equal(f.calls(),0);
});
test('legitimate old-project password owner and printer sessions retain access with historical linked-provider metadata',async()=>{
 for(const enabled of [false,true]){
  const f=fixture({enabled}),linked=[{providerId:'password'},{providerId:'google.com',rawId:providerSubject}];
  const metadata={firebase:{sign_in_provider:'password',identities:{'google.com':[providerSubject]}}};
  assert.equal((await f.request('admin',{type:'inventory_view'},f.token(owner,'password',metadata,{providerUserInfo:linked}))).status,200);
  assert.equal((await f.issue(f.token(native,'password',metadata,{providerUserInfo:linked}))).status,200);
  assert.deepEqual(f.keys,[originalKey,originalKey]);
 }
});
test('normal password owner and M810 issue/pair/redeem preserved; password shopper and verified VIP unchanged',async()=>{
 const f=fixture({enabled:false});
 const r=await f.request('admin',{type:'inventory_view'},f.token(owner,'password'));assert.equal(r.status,200,await r.text());
 const p=await f.issue(f.token(native,'password'));assert.equal(p.status,200);const session=(await p.json()).token;
 const paired=await f.invoke('/api/m810-daily',null,null,{'x-m810-action':'pair','x-admin-token':session});assert.equal(paired.status,200);
 const pin=(await paired.json()).pairingCode;
 assert.equal((await f.invoke('/api/admin-auth',{pin},null)).status,200);assert.equal((await f.invoke('/api/admin-auth',{pin},null)).status,404);
 f.sql.prepare('INSERT INTO bo_member_identities VALUES(?,?,1)').run(buyer,'M1');
 const me=await f.request('member',{type:'self'},f.token(buyer,'password'));assert.equal(me.status,200);assert.equal((await me.json()).member.walletCredit,2000);
 const other=await f.request('identity',{},f.token('another-buyer','password'));assert.equal(other.status,200);
});
test('Google verified project/provider identity and account lookup must agree; malformed and mixed providers reject',async()=>{
 const f=fixture();
 for(const a of [
  f.token(buyer,'google.com',{email_verified:false}),
  f.token(buyer,'google.com',{}, {emailVerified:false}),
  f.token(buyer,'google.com',{}, {email:'wrong@example.test'}),
  f.token(buyer,'google.com',{}, {localId:'other'}),
  f.token(buyer,'google.com',{}, {disabled:true}),
  f.token(buyer,'google.com',{}, {validSince:String(t+1)}),
  f.token(buyer,'google.com',{}, {providerUserInfo:[]}),
  f.token(buyer,'google.com',{}, {providerUserInfo:[{providerId:'password'}]}),
  f.token(buyer,'google.com',{}, {providerUserInfo:[{providerId:'google.com',rawId:'999'}]}),
  f.token(buyer,'google.com',{}, {providerUserInfo:[{providerId:'password'},{providerId:'google.com',rawId:providerSubject}]}),
  f.token(buyer,'google.com',{firebase:{sign_in_provider:'google.com',identities:{}}})
 ])assert.equal((await f.request('identity',{},a)).status,401);
});
test('Firebase-verified Google subject uses isolated stable shopper binding; no exposure of old chat, VIP or raw identity',async()=>{
 const f=fixture();
 const pw=f.token(buyer,'password'),g=f.token(buyer);
 const old=await f.request('chat',{type:'chat_self'},pw);assert.equal(old.status,200);const oldThread=(await old.json()).threadId;
 const write=await f.request('chat',{type:'chat_send',id:'MSG-'+'a'.repeat(32),threadId:oldThread,text:'old private history'},pw);assert.equal(write.status,200,await write.text());
 const gi=await f.request('identity',{},g);assert.equal(gi.status,200);assert.deepEqual(await gi.json(),{ok:true,binding:digest(BUSINESS_SCOPE+':'+namespaced)});
 const gn=await f.request('identity',{},f.token('new-firebase-uid'));assert.equal((await gn.json()).binding,digest(BUSINESS_SCOPE+':'+namespaced));
 const gs=await f.request('chat',{type:'chat_self'},g);assert.equal(gs.status,200);const newThread=(await gs.json()).threadId;assert.notEqual(newThread,oldThread);
 assert.equal((await f.request('chat',{type:'chat_read',threadId:oldThread,after:0,limit:10},g)).status,403);
 const msg=await f.request('chat',{type:'chat_send',id:'MSG-'+'b'.repeat(32),threadId:newThread,text:'new isolated inquiry'},g);assert.equal(msg.status,200,await msg.text());
 assert.equal((await f.request('chat',{type:'chat_read',threadId:newThread,after:0,limit:10},pw)).status,403);
 const read=await f.request('chat',{type:'chat_read',threadId:newThread,after:0,limit:10},g);assert.equal(read.status,200);assert.equal((await read.json()).rows[0].text,'new isolated inquiry');
 assert.deepEqual(await (await f.request('member',{type:'self'},g)).json(),{ok:true,member:null});
 assert.equal((await f.request('member',{type:'claim',code:'a'.repeat(64)},g)).status,403);
 assert.equal((await f.request('admin',{type:'inventory_view'},g)).status,403);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_member_identities').get().n,0);
});
test('separate raw UID collision does not inherit old member or Wallet; reserved Google business mapping remains blocked',async()=>{
 const f=fixture();f.sql.prepare('INSERT INTO bo_member_identities VALUES(?,?,1)').run(buyer,'M1');
 const g=await f.request('member',{type:'self'},f.token());assert.equal(g.status,200);assert.deepEqual(await g.json(),{ok:true,member:null});
 const p=await f.request('member',{type:'self'},f.token(buyer,'password'));assert.equal((await p.json()).member.walletCredit,2000);
 const mapped=fixture();mapped.sql.prepare('INSERT INTO bo_member_identities VALUES(?,?,1)').run(namespaced,'M1');
 assert.equal((await mapped.request('identity',{},mapped.token())).status,401);
 assert.equal(JSON.parse(mapped.sql.prepare("SELECT body FROM bo_documents WHERE kind='member'").get().body).walletCredit,2000);
});

test('only deployment-pinned separate public Firebase config is returned; wrong domains, app, keys, project and pin fail closed',async()=>{
 const f=fixture();const endpoint=await f.request('google-config',{});assert.equal(endpoint.status,200);assert.equal(endpoint.headers.get('cache-control'),'private, no-store, max-age=0');
 assert.deepEqual(await endpoint.json(),{ok:true,config:{projectId:separateProject,projectNumber:separateNumber,authDomain:separateProject+'.firebaseapp.com',appId:separateApp,apiKey:separateKey},fingerprint:f.env.GOOGLE_SHOPPER_AUTH_CONFIG_SHA256});
 assert.equal((await f.request('google-config',{projectId:separateProject})).status,400);
 assert.equal((await f.request('google-config',{},f.token())).status,400);
 assert.equal((await f.request('google-config',{},null,{origin:'https://example.test'})).status,404);
 assert.equal(f.calls(),0);
 for(const overrides of [
  {GOOGLE_SHOPPER_AUTH_PROJECT:originalProject},
  {GOOGLE_SHOPPER_AUTH_PROJECT:'tolimoli-myanmar-test'},
  {GOOGLE_SHOPPER_AUTH_PROJECT:'tolimoli-shopper-auth-qa24',GOOGLE_SHOPPER_AUTH_DOMAIN:'tolimoli-shopper-auth-qa24.firebaseapp.com'},
  {GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:'335018722434',GOOGLE_SHOPPER_AUTH_APP_ID:'1:335018722434:web:0123456789abcdef'},
  {GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:'863659181413',GOOGLE_SHOPPER_AUTH_APP_ID:'1:863659181413:web:0123456789abcdef'},
  {GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:'735927568202',GOOGLE_SHOPPER_AUTH_APP_ID:'1:735927568202:web:0123456789abcdef'},
  {GOOGLE_SHOPPER_AUTH_DOMAIN:'tolimoli-myanmar.firebaseapp.com'},
  {GOOGLE_SHOPPER_AUTH_APP_ID:'1:123456789:web:0123456789abcdef'},
  {GOOGLE_SHOPPER_AUTH_WEB_API_KEY:originalKey},
  {GOOGLE_SHOPPER_AUTH_WEB_API_KEY:'not-a-web-key'},
  {GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:'f'.repeat(64)}
 ]){const g=fixture();Object.assign(g.env,overrides);if(!('GOOGLE_SHOPPER_AUTH_CONFIG_SHA256' in overrides))setPin(g.env);
 assert.equal((await g.request('google-config',{})).status,404);
 assert.equal((await g.request('identity',{},g.token())).status,401);assert.equal(g.calls(),0);}
 const off=fixture({enabled:false});assert.equal((await off.request('google-config',{})).status,404);
});

test('old production Google, TEST Google, cross-project password and mixed issuer are rejected before lookup',async()=>{
 const f=fixture();
 for(const a of [
  f.token(buyer,'google.com',{aud:originalProject,iss:'https://securetoken.google.com/'+originalProject}),
  f.token(buyer,'google.com',{aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test'}),
  f.token(buyer,'google.com',{aud:'tolimoli-shopper-auth-qa24',iss:'https://securetoken.google.com/tolimoli-shopper-auth-qa24'}),
  f.token(buyer,'password',{aud:separateProject,iss:'https://securetoken.google.com/'+separateProject}),
  f.token(buyer,'google.com',{iss:'https://securetoken.google.com/'+originalProject}),
  f.token(buyer,'password',{iss:'https://securetoken.google.com/'+separateProject}),
  f.token(buyer,'google.com',{firebase:{sign_in_provider:'google.com',tenant:'unexpected',identities:{'google.com':[providerSubject]}}})
 ])assert.equal((await f.request('identity',{},a)).status,401);
 assert.equal(f.calls(),0);
});
test('lookup is bound to exactly the authority key; wrong key or forged authority fails while password/guest stays intact',async()=>{
 const f=fixture();
 assert.equal((await f.request('identity',{},f.token())).status,200);
 assert.equal((await f.request('identity',{},f.token(buyer,'password'))).status,200);
 assert.deepEqual(f.keys,[separateKey,originalKey]);
 // Operator config can be malformed or still point to another project/key. A
 // token verified by the wrong authority must not authenticate even with the pin.
 f.env.GOOGLE_SHOPPER_AUTH_WEB_API_KEY='AIza'+'X'.repeat(35);setPin(f.env);
 assert.equal((await f.request('identity',{},f.token())).status,401);
 assert.equal(f.keys.at(-1),f.env.GOOGLE_SHOPPER_AUTH_WEB_API_KEY);
 assert.equal((await f.request('identity',{},f.token(buyer,'password'))).status,200);
 assert.equal(f.keys.at(-1),originalKey);
 // Missing emergency schema and incomplete physical recount both fail closed.
 const denied=async()=>{const r=await f.request('guest',{});assert.equal(r.status,503);assert.equal((await r.json()).code,'physical_recount_required');assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_guest_sessions').get().n,0);};
 await denied();await f.db.batch([...emergencySchema,emergencyInitialInsert].map(q=>f.db.prepare(q)));await denied();
 const admin=async c=>f.request('admin',c,f.token(owner,'password'));
 const prematurely=await admin({type:'checkout_emergency_set',id:'OP-'+ '1'.repeat(32),expectedVersion:0,paused:false,confirm:true});assert.equal(prematurely.status,409);
 const count=await admin({type:'count',id:'OP-'+ '2'.repeat(32),rows:[{productId:'P1',variantKey:'',counted:10,expectedVersion:1}]});assert.equal(count.status,200,await count.clone().text());
 const activate=await admin({type:'stock_recount_activate',confirmAllCounts:true});assert.equal(activate.status,200);assert.equal((await activate.json()).checkoutEnabled,false);await denied();
 const resume=await admin({type:'checkout_emergency_set',id:'OP-'+ '3'.repeat(32),expectedVersion:0,paused:false,confirm:true});assert.equal(resume.status,200);assert.equal((await resume.json()).checkoutEnabled,true);
 const guest=await f.request('guest',{});assert.equal(guest.status,200);
 const cookie=guest.headers.get('set-cookie').split(';')[0];
 assert.equal((await f.request('identity',{},null,{cookie})).status,200);
 assert.equal((await f.request('identity',{},f.token(),{cookie})).status,401);
 const paused=await admin({type:'checkout_emergency_set',id:'OP-'+ '4'.repeat(32),expectedVersion:1,paused:true,confirm:true});assert.equal(paused.status,200);assert.equal((await paused.json()).checkoutEnabled,false);
 assert.equal((await f.request('guest',{})).status,503);assert.equal((await f.request('identity',{},null,{cookie})).status,200);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_guest_sessions').get().n,1);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_receipts').get().n,0);
});

test('combined Group feature preserves independent gates and isolates Google from prior password membership',async()=>{
 const {communitySchema,COMMUNITY_POLICY}=await import('../server/business/community.mjs');
 const f=fixture({enabled:false});for(const q of communitySchema)f.sql.exec(q);
 const pw=f.token(buyer,'password'),go=f.token(buyer),ow=f.token(owner,'password');
 let serial=0;const write=(type,extra={})=>({type,op:'OP-'+String(++serial).padStart(32,'0'),...extra});
 const call=(auth,c)=>f.request('community',c,auth);
 assert.equal((await call(pw,{type:'status'})).status,404);
 f.env.BUSINESS_COMMUNITY_READY='1';
 assert.equal((await call(go,{type:'status'})).status,401);
 const before=await call(pw,{type:'status'});assert.equal((await before.json()).enabled,false);
 assert.equal((await call(ow,write('configure',{enabled:true,version:0}))).status,200);
 assert.equal((await call(pw,write('request'))).status,200);
 const queue=await call(ow,{type:'requests'}),requests=(await queue.json()).rows;assert.equal(requests.length,1);
 assert.equal((await call(ow,write('invite',{request:requests[0].id}))).status,200);
 assert.equal((await call(pw,write('join',{consent:COMMUNITY_POLICY}))).status,200);
 const accepted=await call(pw,{type:'status'});assert.equal((await accepted.json()).member,true);
 f.env.BUSINESS_GOOGLE_BUYER_ENABLED='1';
 const separately=await call(go,{type:'status'});const separateStatus=await separately.json();
 assert.equal(separateStatus.member,false);assert.equal(separateStatus.request,null);
 assert.equal((await call(go,{type:'feed',after:0,limit:10})).status,403);
 assert.equal((await call(go,write('join',{consent:COMMUNITY_POLICY}))).status,403);
 assert.equal((await call(go,write('request'))).status,200);
 const newQueue=await call(ow,{type:'requests'}),rows=(await newQueue.json()).rows;assert.equal(rows.length,1);assert.notEqual(rows[0].id,requests[0].id);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_community_members WHERE uid=?').get(namespaced).n,0);
 f.env.BUSINESS_COMMUNITY_READY='0';assert.equal((await call(go,{type:'status'})).status,404);
 assert.equal((await f.request('identity',{},go)).status,200);
});

test('rollback disables a previously valid Google token without password owner or M810 regression',async()=>{
 const f=fixture();const token=f.token();
 assert.equal((await f.request('google-config',{})).status,200);assert.equal((await f.request('identity',{},token)).status,200);
 const before=f.calls();f.env.BUSINESS_GOOGLE_BUYER_ENABLED='0';
 assert.equal((await f.request('google-config',{})).status,404);assert.equal((await f.request('identity',{},token)).status,401);assert.equal(f.calls(),before);
 assert.equal((await f.request('admin',{type:'inventory_view'},f.token(owner,'password'))).status,200);
 assert.equal((await f.issue(f.token(native,'password'))).status,200);
 assert.equal((await f.request('identity',{},f.token(buyer,'password'))).status,200);
});
