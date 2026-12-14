import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/admin-db.js';
test('admin database rejects invalid writes before upstream access',async()=>{
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response('{}');};
 const env={APP_ENV:'production',FIREBASE_DB_URL:'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app',ADMIN_SECRET_PIN:'qa-only'};
 const send=(body,pin='qa-only')=>onRequest({env,request:new Request('https://www.tolimolimyanmar.com/api/admin-db',{method:'POST',headers:{'Content-Type':'application/json','x-admin-pin':pin},body:JSON.stringify(body)})});
 try{
 for(const value of [null,[],{}, {'a':1,'a/b':2},{'a//b':1},{'a/../b':1},{'a/%2F':1},{'a/__proto__':1}]){
 assert.equal((await send({path:'shop_products',op:'update',value})).status,400);
 }
 assert.equal((await send({path:'shop_products',op:'set'})).status,400);
 assert.equal((await send({path:'paymentAudit',op:'remove'})).status,403);
 assert.equal((await send({path:'shop_products',op:'set',value:{}},'wrong')).status,401);
 assert.equal(calls,0);
 assert.equal((await send({path:'shop_products',op:'update',value:{'p/stock':5}})).status,200);
 assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
