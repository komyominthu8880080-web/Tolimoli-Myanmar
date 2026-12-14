import test from 'node:test';
import assert from 'node:assert/strict';
import { planAtomicOrder } from '../lib/atomic-order-plan.js';
test('order and stock planned together without mutating original',()=>{
 const initial={shop_products:{a:{id:'P1',stock:5}},shop_orders:{},other:{keep:true}};
 const order={id:'QA1',items:[{id:'P1',qty:3}]};
 const next=planAtomicOrder(initial,order);
 assert.equal(next.shop_products.a.stock,2);
 assert.deepEqual(next.shop_orders.QA1,order);
 assert.deepEqual(next.other,initial.other);
 assert.equal(initial.shop_products.a.stock,5);
 assert.deepEqual(initial.shop_orders,{});
 assert.throws(()=>planAtomicOrder(next,order));
 assert.throws(()=>planAtomicOrder(next,{...order,id:'QA2'}));
 assert.equal(next.shop_products.a.stock,2);
});
