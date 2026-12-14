import test from 'node:test';
import assert from 'node:assert/strict';
import {expandQaCombo} from '../lib/qa-combo.js';
import {planStockReservation} from '../lib/stock-reservation.js';
test('combo expands repeated components and reserves shared stock',()=>{
 const combo={price:5000,bundleItems:[{id:'P',qty:2},{id:'P'},{id:'Q'}]};
 const plan=expandQaCombo(combo,2);
 assert.deepEqual(plan,{subtotal:10000,items:[{id:'P',qty:6},{id:'Q',qty:2}]});
 const products={p:{id:'P',stock:7},q:{id:'Q',stock:2}};
 assert.deepEqual(planStockReservation(products,[...plan.items,{id:'P',qty:1}]),{p:0,q:0});
 assert.throws(()=>planStockReservation(products,[...plan.items,{id:'P',qty:2}]));
 for(const qty of [0,-1,1.5,1000])assert.throws(()=>expandQaCombo(combo,qty));
 assert.throws(()=>expandQaCombo({...combo,bundleItems:[]},1));
});
