import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {handleOwnerQa} from '../lib/owner-qa.mjs';

const origin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
const project='tolimoli-myanmar-test';
const second=1800000000;
const owner='testowner0001',staff='teststaff0001';
const signingHeader=Buffer.from('{}').toString('base64url');
const token=uid=>[signingHeader,Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:second+60,auth_time:second-60})).toString('base64url'),'fixture'].join('.');
export function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of [1,2,3])sql.exec(readFileSync(new URL('../storage/stock-000'+n+'.sql',import.meta.url),'utf8'));
 const db={prepare(statement){
  const p=sql.prepare(statement);
  function args(b){return {all:async()=>({results:p.all(...b)}),first:async()=>p.get(...b),run:async()=>({success:true,meta:{changes:p.run(...b).changes}}),bind:(...a)=>args(a)}}
  return args([]);
 }};
 const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app',M810_QA_WEB_API_KEY:'AIza'+'A'.repeat(35),TLM_ADMIN_QA_OWNER_UID:owner,TLM_ADMIN_QA_STAFF_UID:staff,TLM_STOCK_QA_DB:db};
 const transport=async(url,init)=>{
  assert.equal(new URL(url).origin,'https://identitytoolkit.googleapis.com');
  const u=JSON.parse(init.body).idToken;
  const uid=[owner,staff].find(x=>u===token(x));assert.ok(uid);
  return Response.json({users:[{localId:uid}]});
 };
 const post=async(action,{uid=owner,url=origin,environment=env,route='/qa-stock',protocol='9'}={})=>{
  const request=new Request(url+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json',...(protocol?{'X-TLM-Checkout-Protocol':protocol}:{}),...(uid?{Authorization:'Bearer '+token(uid)}:{})},body:JSON.stringify(action)});
  const res=await handleOwnerQa({request,env:environment,next:()=>assert.fail('unexpected route')},{clock:()=>second,transport});
  return {status:res.status,...await res.json()};
 };
 const quantities=()=>sql.prepare('SELECT qty FROM return_stock ORDER BY product_id,variant_id').all().map(r=>r.qty);
 const count=()=>sql.prepare('SELECT COUNT(*) AS n FROM return_orders').get().n;
 return {post,quantities,count,env};
}
