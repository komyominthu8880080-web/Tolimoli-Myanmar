import test from 'node:test';
import assert from 'node:assert/strict';
import { createQaEmulatorAdapter } from '../lib/qa-emulator-adapter.js';
import { commitQaOrder } from '../lib/qa-order-transaction.js';
test('adapter uses fixed loopback target and conditional writes',async()=>{
 const calls=[];
 const adapter=createQaEmulatorAdapter(async(url,opts)=>{
 calls.push({url,opts});
 return opts.method==='PUT'?new Response(null,{status:412}):Response.json({shop_orders:{}},{headers:{ETag:'"v1"'}});
 });
 const {version}=await adapter.read();
 assert.equal(version,'"v1"');
 assert.equal(await adapter.compareAndSwap(version,{}),false);
 assert.ok(calls.every(c=>c.url==='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa'&&c.opts.redirect==='error'));
 assert.equal(calls[1].opts.headers['If-Match'],'"v1"');
});
test('real emulator concurrent order integration',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{a:{id:'P1',stock:5}},shop_orders:{}};
 const res=await fetch(url,{method:'PUT',body:JSON.stringify(seed),headers:{'Content-Type':'application/json'},redirect:'error'});
 assert.ok(res.ok);
 const adapter=createQaEmulatorAdapter();
 try {
 const results=await Promise.allSettled(['QA1','QA2'].map(id=>commitQaOrder(adapter,{id,items:[{id:'P1',qty:3}]})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const {snapshot}=await adapter.read();
 assert.equal(snapshot.shop_products.a.stock,2);
 assert.equal(Object.keys(snapshot.shop_orders).length,1);
 } finally {const cleanup=await fetch(url,{method:'DELETE',redirect:'error'});assert.ok(cleanup.ok);}
});

test('real emulator preserves unrelated records and rejects concurrent duplicate IDs',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{a:{id:'P1',stock:10}},shop_orders:{},unrelated:{keep:'fixture'}};
 const res=await fetch(url,{method:'PUT',body:JSON.stringify(seed),headers:{'Content-Type':'application/json'},redirect:'error'});
 assert.ok(res.ok);
 const adapter=createQaEmulatorAdapter();
 try {
   const order={id:'QA_DUP',items:[{id:'P1',qty:3}]};
   const results=await Promise.allSettled([commitQaOrder(adapter,order),commitQaOrder(adapter,order)]);
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
   const {snapshot}=await adapter.read();
   assert.equal(snapshot.shop_products.a.stock,7);
   assert.deepEqual(snapshot.shop_orders.QA_DUP,order);
   assert.deepEqual(snapshot.unrelated,seed.unrelated);
   assert.equal(Object.keys(snapshot.shop_orders).length,1);
 } finally {const cleanup=await fetch(url,{method:'DELETE',redirect:'error'});assert.ok(cleanup.ok);}
});
