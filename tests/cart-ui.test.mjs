import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserFixture} from './checkout-browser-fixture.mjs';
test('response lost before commit: original cart stays locked and identical retry saves once',async()=>{
 const f=browserFixture(),t=f.tab();await t.signIn();t.draft();f.flags.beforeWrite=true;await t.order();
 assert.equal(f.db.count(),0);assert.equal(f.current().state,'pending');assert.equal(t.el('stock-cart-fields').disabled,true);
 await t.order();assert.equal(f.db.count(),1);assert.deepEqual(f.writes()[0],f.writes()[1]);
 assert.deepEqual(f.db.quantities(),[2,12,21,23]);assert.equal(t.el('stock-qty-pack').value,'0');
 const row=(await f.db.post({type:'view'})).orders[0];assert.equal((await f.db.post({type:'cancel',id:row.id,version:row.version})).status,200);
 assert.deepEqual(f.db.quantities(),[3,12,24,24]);
});
