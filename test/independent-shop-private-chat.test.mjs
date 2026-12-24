import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';
import {independentShopTestHttp} from '../server/independent-shop-test-http.mjs';
import {onRequest as middleware} from '../functions/_middleware.js';
import {draft,productBy} from '../public/independent-shop-test-assets/catalog.mjs';
const scope='tolimoli-business-rehearsal-v1',origin='https://tolimoli-business-rehearsal-20261223.pages.dev',dbId='5c0ad4a1-819d-40c3-987a-002508d5a7a2',now=1798099200000,project='tolimoli-shopper-auth-qa24',oldProject='tolimoli-myanmar-test',buyerEmail='qa-fixture@example.test',buyerUid='fixture-independent-uid',ownerUid='fixture-test-owner',subject='12345678901234567890',newKey='AIzaSyDQbnzI9okYnXfUvcmRfM-F4pw1lGbQfPU',oldKey='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ';
const hash=v=>createHash('sha256').update(v).digest('hex'),op=n=>'MSG-'+String(n).padStart(32,'0');
const encode=(role='shopper',over={})=>{const buyer=role==='shopper',aud=buyer?project:oldProject;return ['e30',Buffer.from(JSON.stringify({aud,iss:'https://securetoken.google.com/'+aud,sub:buyer?buyerUid:ownerUid,exp:now/1000+3600,iat:now/1000,auth_time:now/1000,email:buyer?buyerEmail:'owner-fixture@example.test',email_verified:true,firebase:{sign_in_provider:buyer?'google.com':'password',identities:buyer?{'google.com':[subject]}:{}},...over})).toString('base64url'),'c3ludGhldGlj'].join('.')};
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE bo_scope(marker TEXT);INSERT INTO bo_scope VALUES('tolimoli-business-rehearsal-v1');CREATE TABLE bo_release_gate(singleton INTEGER,source_sha TEXT,phase TEXT,archive_verified INTEGER,writer_fence_verified INTEGER);INSERT INTO bo_release_gate VALUES(1,'x','active',1,1);CREATE TABLE bo_opening_receipt(singleton INTEGER,source_sha TEXT,counts TEXT);INSERT INTO bo_opening_receipt VALUES(1,'x','[1]');CREATE TABLE bo_opening_movements(x INTEGER);INSERT INTO bo_opening_movements VALUES(1);CREATE TABLE bo_chat_threads(old_data TEXT);INSERT INTO bo_chat_threads VALUES('OLD PRIVATE CHAT');CREATE TABLE bo_orders(old_data TEXT);INSERT INTO bo_orders VALUES('OLD ORDER');CREATE TABLE bo_member_identities(old_data TEXT);INSERT INTO bo_member_identities VALUES('OLD VIP Wallet');CREATE TABLE bo_stock(old_data TEXT);INSERT INTO bo_stock VALUES('OLD STOCK');");
 let freeze=false,calls=0,sessionCalls=0;
 const prep=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{if(freeze&&q.startsWith('INSERT INTO qa_ind_chat_rows')){freeze=false;sql.exec("UPDATE bo_release_gate SET phase='frozen'");}const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}}},bind:(...args)=>prep(q,args)});
 const db={prepare:prep,batch:async xs=>{sql.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};db.withSession=mode=>{assert.equal(mode,'first-primary');sessionCalls++;return db;};
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId,TLM_REHEARSAL_DB:db,get TLM_BUSINESS_DB(){throw Error('production access forbidden');}};
 const transport=async(u,r)=>{calls++;const url=new URL(u);assert.equal(url.origin,'https://identitytoolkit.googleapis.com');assert.equal(url.pathname,'/v1/accounts:lookup');const tok=JSON.parse(r.body).idToken,c=JSON.parse(Buffer.from(tok.split('.')[1],'base64url').toString());assert.equal(url.searchParams.get('key'),c.aud===project?newKey:oldKey);const google=c.firebase.sign_in_provider==='google.com';return Response.json({users:[{localId:c.sub,email:c.email,emailVerified:true,providerUserInfo:google?[{providerId:'google.com',rawId:c.firebase.identities['google.com'][0]}]:[{providerId:'password'}]}]});};
 const invoke=(path,body={},token=encode(),over={})=>independentShopTestHttp({request:new Request(origin+'/api/independent-shop-test/'+path,{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}),env:{APP_ENV:env.APP_ENV,BUSINESS_RELEASE_SCOPE:env.BUSINESS_RELEASE_SCOPE,REHEARSAL_DB_ID:env.REHEARSAL_DB_ID,TLM_REHEARSAL_DB:db,get TLM_BUSINESS_DB(){throw Error('production access forbidden');},...over}},{clock:()=>now,transport,designatedEmailHash:hash(buyerEmail),ownerUidHash:hash(ownerUid)});
 const old=()=>['bo_chat_threads','bo_orders','bo_member_identities','bo_stock'].map(t=>sql.prepare('SELECT * FROM '+t).get());
 return {sql,db,env,invoke,old,calls:()=>calls,sessions:()=>sessionCalls,freeze:()=>{freeze=true}};
}
const g=encode(),o=encode('owner');
const init=f=>f.invoke('owner-init',{ack:'TEST PRIVATE CHAT ONLY'},o);
const send=(f,n=1,kind='availability',productId='qa-care',t=g)=>f.invoke('send',{op:op(n),productId,kind},t);
test('initial identity/read is read-only; no schema write before explicit verified owner init',async()=>{
 const f=fixture();const prior=f.old();
 const a=await f.invoke('identity',{},g);assert.deepEqual(await a.json(),{ok:true,testOnly:true,ready:false,enabled:false,version:0,accountVerified:true,memberLinked:false,readOnly:true});
 assert.equal((await f.invoke('read',{},g)).status,200);assert.equal((await send(f)).status,409);
 assert.equal((await f.invoke('owner-init',{ack:'TEST PRIVATE CHAT ONLY'},g)).status,403);
 assert.notEqual((await f.invoke('owner-init',{ack:'wrong'},o)).status,200);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'qa_ind_chat_*'").get().n,0);
 assert.deepEqual(f.old(),prior);
});
test('new additive init ON is owner-only and idempotent, exact namespace and no old business mutations',async()=>{
 const f=fixture(),prior=f.old();const r=await init(f);assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{ok:true,testOnly:true,ready:true,enabled:true,version:0});
 assert.equal((await (await init(f)).json()).replayed,true);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,0);assert.equal(f.sql.prepare('SELECT buyer_binding FROM qa_ind_chat_meta').get().buyer_binding,null);
 assert.deepEqual(f.old(),prior);
});
test('actual canonical product inquiry persisted only after explicit send, idempotent retry, owner replies',async()=>{
 const f=fixture(),prior=f.old();assert.equal((await init(f)).status,200);
 assert.equal((await f.invoke('read',{},g)).status,200);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,0);
 const r=await send(f);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).sent,true);
 assert.equal((await (await send(f)).json()).replayed,true);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,1);
 assert.equal((await send(f,1,'detail')).status,409);
 const data=await (await f.invoke('read',{},g)).json();assert.equal(data.messages.length,1);assert.equal(data.messages[0].text,draft(productBy('qa-care'),'availability'));assert.deepEqual(data.messages[0].product,{name:'TEST ONLY Care Kit',sku:'QA-CARE-01',price:15000});
 const own=await (await f.invoke('owner-read',{},o)).json();assert.deepEqual(own.messages,data.messages);
 assert.equal((await f.invoke('owner-reply',{op:op(2),replyTo:1,kind:'received'},g)).status,403);
 assert.equal((await f.invoke('owner-reply',{op:op(2),replyTo:1,kind:'received'},o)).status,200);
 assert.equal((await (await f.invoke('owner-reply',{op:op(2),replyTo:1,kind:'received'},o)).json()).replayed,true);
 assert.notEqual((await f.invoke('owner-reply',{op:op(3),replyTo:1,kind:'detail'},o)).status,200);
 const replied=await (await f.invoke('read',{},g)).json();assert.equal(replied.messages.length,2);assert.equal(replied.messages[1].text,'TEST · မေးမြန်းချက် လက်ခံရရှိပါသည်။');assert.equal(replied.messages[1].replyTo,1);
 assert.equal(replied.memberLinked,false);assert.ok(!JSON.stringify(replied).includes(buyerUid)&&!JSON.stringify(replied).includes(buyerEmail)&&!JSON.stringify(replied).includes(subject));assert.deepEqual(f.old(),prior);
});
test('wrong/old tokens, role cross, attempt to inherit same-email other subject fail closed',async()=>{
 const f=fixture();assert.equal((await init(f)).status,200);assert.equal((await send(f)).status,200);const calls=f.calls();
 for(const t of [encode('shopper',{aud:oldProject,iss:'https://securetoken.google.com/'+oldProject}),encode('shopper',{aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar'}),encode('shopper',{email:'other@example.test'}),encode('shopper',{auth_time:now/1000-7200}),o])assert.equal((await f.invoke('identity',{},t)).status,403);
 assert.equal(f.calls(),calls);assert.equal((await f.invoke('owner-identity',{},g)).status,403);assert.equal((await f.invoke('identity',{},null)).status,403);
 const alt=encode('shopper',{sub:'different-new-uid',firebase:{sign_in_provider:'google.com',identities:{'google.com':['9999999999']}}});
 const r=await f.invoke('read',{},alt);assert.equal(r.status,200);assert.deepEqual((await r.json()).messages,[]);
 assert.equal((await send(f,9,'availability','qa-care',alt)).status,403);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,1);
 assert.equal((await f.invoke('owner-read',{},g)).status,403);
});
test('arbitrary PII, product names, amounts and supplied actors never persisted',async()=>{
 const f=fixture();assert.equal((await init(f)).status,200);
 for(const c of [{op:op(2),productId:'real-product',kind:'detail'},{op:op(2),productId:'qa-care',kind:'my phone 09123456789'},{op:op(2),productId:'qa-care',kind:'detail',text:'arbitrary private content'},{op:op(2),productId:'qa-care',kind:'detail',price:1},{op:op(2),productId:'qa-care',kind:'detail',actor:{role:'owner'}}])assert.notEqual((await f.invoke('send',c,g)).status,200);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,0);
});
test('owner OFF rejects new messages and replies, preserves prior reads and replay, stale version denied',async()=>{
 const f=fixture();assert.equal((await init(f)).status,200);assert.equal((await send(f)).status,200);
 const off=await f.invoke('owner-toggle',{enabled:false,expectedVersion:0},o);assert.equal(off.status,200,await off.clone().text());assert.equal((await off.json()).enabled,false);
 assert.equal((await send(f,2)).status,403);assert.equal((await f.invoke('owner-reply',{op:op(3),replyTo:1,kind:'received'},o)).status,403);
 assert.equal((await (await send(f)).json()).replayed,true);assert.equal((await (await f.invoke('read',{},g)).json()).messages.length,1);
 assert.equal((await f.invoke('owner-toggle',{enabled:true,expectedVersion:0},o)).status,409);
 assert.equal((await f.invoke('owner-toggle',{enabled:true,expectedVersion:1},o)).status,200);assert.equal((await f.invoke('owner-reply',{op:op(3),replyTo:1,kind:'received'},o)).status,200);
});
test('partial namespace collision and release freeze at commit prevent mutation',async()=>{
 const collision=fixture();collision.sql.exec('CREATE TABLE qa_ind_chat_unexpected(x INTEGER)');assert.equal((await init(collision)).status,409);assert.equal(collision.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'qa_ind_chat_*'").get().n,1);
 const f=fixture();assert.equal((await init(f)).status,200);f.freeze();assert.equal((await send(f)).status,503);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_ind_chat_rows').get().n,0);assert.equal(f.sql.prepare('SELECT buyer_binding FROM qa_ind_chat_meta').get().buyer_binding,null);assert.equal((await f.invoke('read',{},g)).status,403);
});
test('wrong host/scope/binding and any unrelated business routes denied; prior TEST pages preserved',async()=>{
 const f=fixture(),before=f.calls();assert.equal((await f.invoke('identity',{},g,{APP_ENV:'production'})).status,404);assert.equal((await f.invoke('owner-init',{ack:'TEST PRIVATE CHAT ONLY'},o,{REHEARSAL_DB_ID:'wrong'})).status,404);
 for(const route of ['checkout','member','wallet','business','orders','stock','notifications','draw','redeem'])assert.equal((await f.invoke(route,{},g)).status,404);assert.equal(f.calls(),before);
 const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:scope,REHEARSAL_DB_ID:dbId},next=()=>new Response('next');
 for(const p of ['/independent-shop-test','/independent-shop-admin-test','/independent-shop-test-assets/catalog.mjs','/google-shop-test','/independent-google-test','/group-chat-test','/lucky-wheel-test'])assert.equal((await middleware({request:new Request(origin+p),env,next})).status,200);
 for(const p of ['/independent-shop-test?x=1','/independent-shop-test-assets/unknown','/api/independent-shop-test/checkout','/api/independent-shop-test/send'])assert.equal((await middleware({request:new Request(origin+p),env,next})).status,404);
 assert.equal((await middleware({request:new Request('https://www.tolimolimyanmar.com/independent-shop-test'),env,next})).status,404);
});
