import test from 'node:test';
import assert from 'node:assert/strict';
import { commitQaOrder } from '../lib/qa-order-transaction.js';
test('concurrent orders cannot oversell a versioned mock snapshot',async()=>{
 let snapshot={shop_products:{a:{id:'P1',stock:5}},shop_orders:{}},version=0;
 const adapter={read:async()=>({snapshot:structuredClone(snapshot),version:String(version)}),compareAndSwap:async(v,next)=>{if(v!==String(version))return false;snapshot=next;version++;return true;}};
 const results=await Promise.allSettled(['QA1','QA2'].map(id=>commitQaOrder(adapter,{id,items:[{id:'P1',qty:3}]})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(snapshot.shop_products.a.stock,2);
 assert.equal(Object.keys(snapshot.shop_orders).length,1);
});
test('bounded conflicts and ambiguous writes are not reported as success',async()=>{
 const snapshot={shop_products:{a:{id:'P1',stock:5}},shop_orders:{}};
 let writes=0;
 const read=async()=>({snapshot,version:'0'});
 const order={id:'QA1',items:[{id:'P1',qty:1}]};
 await assert.rejects(commitQaOrder({read,compareAndSwap:async()=>{writes++;return false;}},order,3),/contention/);
 assert.equal(writes,3);
 writes=0;
 await assert.rejects(commitQaOrder({read,compareAndSwap:async()=>{writes++;throw new Error('network');}},order),/network/);
 assert.equal(writes,1);
});
