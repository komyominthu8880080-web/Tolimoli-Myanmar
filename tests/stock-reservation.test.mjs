import test from 'node:test';
import assert from 'node:assert/strict';
import { planStockReservation } from '../lib/stock-reservation.js';

test('reservation accumulates quantities without mutating catalog',()=>{
  const products={a:{id:'P1',stock:10},b:{id:'P2',stock:5}};
  const before=structuredClone(products);
  assert.deepEqual(planStockReservation(products,[{id:'P1',qty:3},{id:'P1',qty:4},{id:'P2',qty:5}]),{a:3,b:0});
  assert.deepEqual(products,before);
});
test('reservation rejects overselling, ambiguous products and invalid quantities',()=>{
  const products={a:{id:'P1',stock:6}};
  assert.throws(()=>planStockReservation(products,[{id:'P1',qty:3},{id:'P1',qty:4}]));
  assert.throws(()=>planStockReservation({...products,b:{id:'P1',stock:6}},[{id:'P1',qty:1}]));
  assert.throws(()=>planStockReservation(products,[{id:'missing',qty:1}]));
  for(const qty of [0,-1,1.5,1000,'invalid']) assert.throws(()=>planStockReservation(products,[{id:'P1',qty}]));
});
test('untracked stock remains unchanged',()=>{
  assert.deepEqual(planStockReservation({a:{id:'P1'}},[{id:'P1',qty:1}]),{});
});
