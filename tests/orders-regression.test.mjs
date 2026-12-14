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
