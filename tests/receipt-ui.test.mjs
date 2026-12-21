import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserFixture} from './checkout-browser-fixture.mjs';
test('read-only lookup after reload confirms the original commit and refreshes stock',async()=>{
 const f=browserFixture(),t=f.tab();await t.signIn();t.draft();f.flags.afterWrite=true;await t.order();
 const reloaded=f.tab();await reloaded.signIn();
 assert.equal(reloaded.el('stock-recovery-id').value,f.writes()[0].id);
 await reloaded.lookup();assert.match(reloaded.el('stock-receipt').textContent,/44,000 Ks/);
 assert.equal(f.writes().length,1);assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),[2,12,21,23]);
 assert.match(reloaded.el('stock-results').children[0].children[2].textContent,/21/);
});
