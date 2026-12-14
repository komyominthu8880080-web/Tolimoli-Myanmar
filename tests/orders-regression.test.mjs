import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/orders.js';
import { PROD_DB } from '../lib/environment.js';

test('order validation and duplicate conflict never write stock', async () => {
  const original=globalThis.fetch;
  const env={FIREBASE_DB_URL:PROD_DB,APP_ENV:'production'};
  const request=()=>new Request('https://www.tolimolimyanmar.com/api/orders',{method:'POST',body:JSON.stringify({id:'QA1',items:[{id:'P1',qty:3},{id:'P1',qty:4}]})});
  try {
    for(const scenario of ['catalog-failure','insufficient-stock','duplicate-conflict']){
      const calls=[];
      globalThis.fetch=async (url,opts={})=>{
        calls.push({url,method:opts.method||'GET'});
        if(opts.method==='PUT') return new Response('null',{status:412});
        if(url.includes('/shop_orders/')) return new Response('null',{headers:{ETag:'"null"'}});
        if(url.includes('/shop_products.json')) return scenario==='catalog-failure'?new Response('null',{status:503}):Response.json([{id:'P1',price:1000,stock:scenario==='insufficient-stock'?6:10}]);
        throw new Error('Unexpected mock request');
      };
      const res=await onRequest({request:request(),env});
      assert.equal(res.status,scenario==='catalog-failure'?503:409);
      assert.equal(calls.filter(c=>c.method!=='GET').length,scenario==='duplicate-conflict'?1:0);
      assert.equal(calls.some(c=>c.method==='PATCH'),false);
    }
  } finally {globalThis.fetch=original;}
});

test('invalid quantities and stock values do not write orders', async () => {
  const original=globalThis.fetch;
  try {
    for(const [qty,stock,status] of [[0,10,400],[-1,10,400],[1.5,10,400],[1000,10,400],['invalid',10,400],[1,-1,422],[1,1.5,422],[1,'invalid',422]]){
      let writes=0;
      globalThis.fetch=async (url,opts={})=>{
        if(opts.method && opts.method!=='GET'){writes++;throw new Error('Unexpected write');}
        if(url.includes('/shop_orders/')) return new Response('null',{headers:{ETag:'"null"'}});
        if(url.includes('/shop_products.json')) return Response.json([{id:'P1',price:1000,stock}]);
        throw new Error('Unexpected mock request');
      };
      const request=new Request('https://www.tolimolimyanmar.com/api/orders',{method:'POST',body:JSON.stringify({id:'QA2',items:[{id:'P1',qty}]})});
      const res=await onRequest({request,env:{FIREBASE_DB_URL:PROD_DB,APP_ENV:'production'}});
      assert.equal(res.status,status);
      assert.equal(writes,0);
    }
  } finally {globalThis.fetch=original;}
});
