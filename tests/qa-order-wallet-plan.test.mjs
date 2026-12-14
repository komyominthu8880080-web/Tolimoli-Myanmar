import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaOrderWithWallet} from '../lib/qa-order-wallet-plan.js';
test('order stock and wallet change together without mutating original',()=>{
 const snapshot={shop_products:{p:{id:'P',stock:5}},members:{m:{ownerUid:'qa1',wallet:5000}},shop_orders:{}};
 const order={id:'QA1',ownerUid:'qa1',items:[{id:'P',qty:2}]};
 const context={identity:{uid:'qa1'},memberKey:'m',debit:3000};
 const next=planQaOrderWithWallet(snapshot,order,context);
 assert.equal(next.members.m.wallet,2000);
 assert.equal(next.shop_products.p.stock,3);
 assert.deepEqual(next.shop_orders.QA1,order);
 assert.equal(snapshot.members.m.wallet,5000);
 assert.equal(snapshot.shop_products.p.stock,5);
 assert.throws(()=>planQaOrderWithWallet(next,{...order,id:'QA2'},context));
 assert.throws(()=>planQaOrderWithWallet(snapshot,order,{...context,identity:{uid:'qa2'}}));
 assert.throws(()=>planQaOrderWithWallet(snapshot,{...order,items:[{id:'P',qty:6}]},context));
 assert.deepEqual(snapshot.shop_orders,{});
});
