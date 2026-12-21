import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {handleOwnerQa} from '../lib/owner-qa.mjs';
const stages=['init','checkout','packing','return','sheet','reconcile'];
const origin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
const project='tolimoli-myanmar-test', now=1800000000;
const owner='sampleqaowner',staff='sampleqastaff';
const token=uid=>'eyJhbGciOiJmaXh0dXJlIn0.'+Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:now+300,auth_time:now-30})).toString('base64url')+'.fixture';
function harness(marker='tolimoli-stock-qa-v1'){
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE tlm_stock_scope(marker TEXT);CREATE TABLE return_stock(qty INT);INSERT INTO return_stock VALUES (777);");
 sql.prepare('INSERT INTO tlm_stock_scope VALUES (?)').run(marker);
 let queries=0,batches=0;
 const db={
  prepare(q){
   function bind(a){return {q,a,all:async()=>{queries++;return {results:sql.prepare(q).all(...a)}},first:async()=>{queries++;return sql.prepare(q).get(...a)},
      run:async()=>{queries++;return {success:true,meta:sql.prepare(q).run(...a)}},bind:(...args)=>bind(args)};}
   return bind([]);
  },
  async batch(entries){
   queries++;batches++;sql.exec('BEGIN');
   try{const result=entries.map(({q,a})=>({success:true,meta:sql.prepare(q).run(...a)}));sql.exec('COMMIT');return result;}
   catch(e){sql.exec('ROLLBACK');throw e;}
  }
 };
 const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app',TLM_ADMIN_QA_OWNER_UID:owner,TLM_ADMIN_QA_STAFF_UID:staff,TLM_STOCK_QA_DB:db,M810_QA_WEB_API_KEY:'AIza'+'a'.repeat(35)};
 async function req(stage,uid=owner,url=origin){
  const headers={'Content-Type':'application/json',Origin:url};
  if(uid)headers.Authorization='Bearer '+token(uid);
  const r=await handleOwnerQa({request:new Request(url+'/qa-release',{method:'POST',headers,body:JSON.stringify({stage})}),env,next:()=>assert.fail('no fallthrough')},{clock:()=>now,transport:(target,init)=>{
   assert.equal(new URL(target).hostname,'identitytoolkit.googleapis.com');
   assert.equal(JSON.parse(init.body).idToken,token(uid));return Response.json({users:[{localId:uid}]});
  }});
  return {...await r.json(),status:r.status};
 }
 return {req,sql,queries:()=>queries,batches:()=>batches};
}
test('hosted entrypoint authenticates then runs six bounded steps twice without modifying prior QA inventory',async()=>{
 const f=harness();
 for(let i=0;i<2;i++)for(const stage of stages){
   const before=f.queries(),r=await f.req(stage);
   assert.deepEqual(r,{ok:true,stage,status:200});
   assert.ok(f.queries()-before<45,'individual stage must fit Workers Free D1 limit');
 }
 assert.equal(f.batches(),1);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
 assert.equal(f.sql.prepare('SELECT SUM(qty) AS n FROM rqa_return_stock').get().n,63);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rqa_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rqa_release_stock_sheet_drafts').get().n,1);
});
test('hosted entrypoint blocks anonymous, staff, production, arbitrary stages and unrelated D1 binding',async()=>{
 const f=harness('not-the-stock-preview');
 assert.equal((await f.req('init','')).status,401);
 assert.equal((await f.req('init',staff)).status,403);
 assert.equal((await f.req('init',owner,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await f.req('DROP')).status,400);
 assert.equal((await f.req('init')).code,'wrong_preview_binding');
 assert.equal(f.batches(),0);assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});
