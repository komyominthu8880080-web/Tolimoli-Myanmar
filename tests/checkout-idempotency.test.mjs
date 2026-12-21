import assert from 'node:assert/strict';
import {test} from 'node:test';
import {browserFixture} from './checkout-browser-fixture.mjs';

const originalStock=[3,12,24,24],oneOrderStock=[2,12,21,23];
async function loseCommittedReply(f,t){
 await t.signIn();t.draft();f.flags.afterWrite=true;await t.order();
 assert.equal(f.current().state,'pending');assert.equal(f.db.count(),1);
 return f.writes()[0].id;
}
test('audit regression: lost response + reload + same-cart submit gives one order and one stock deduction',async()=>{
 const f=browserFixture(),first=f.tab();
 const id=await loseCommittedReply(f,first);
 const reloaded=f.tab();await reloaded.signIn();reloaded.draft();await reloaded.order();
 assert.equal(f.writes().length,1);assert.equal(f.current().id,id);assert.equal(f.db.count(),1);
 assert.deepEqual(f.db.quantities(),oneOrderStock);assert.match(reloaded.el('stock-receipt').textContent,new RegExp(id));
});
test('logout/login preserves the journal; preset submit cannot bypass a pending cart',async()=>{
 const f=browserFixture(),t=f.tab();const id=await loseCommittedReply(f,t);
 t.signOut();await t.signIn();assert.equal(t.el('stock-recovery-id').value,id);
 await t.order('stock-order');assert.equal(f.writes().length,1);assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('a stale tab cannot create a duplicate after another tab has confirmed',async()=>{
 const f=browserFixture(),a=f.tab(),b=f.tab();await a.signIn();await b.signIn();
 a.draft();b.draft();await a.order();await b.order();
 assert.equal(f.current().state,'confirmed');assert.equal(f.writes().length,1);assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),oneOrderStock);
 assert.match(b.el('stock-status').textContent,/ပြန်စစ်ပါ/);
});
test('multiple tabs submit concurrently using the same shared lock',async()=>{
 const f=browserFixture(),a=f.tab(),b=f.tab();await a.signIn();await b.signIn();a.draft();b.draft();
 let release;f.flags.pauseAfter=new Promise(r=>{release=r;});
 const first=a.order();await a.settle(()=>f.writes().length===1);
 const second=b.order();release();await Promise.all([first,second]);
 assert.equal(f.writes().length,1);assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('pending ID cannot be overwritten by typed lookup, edited cart, or a different payment mode',async()=>{
 const f=browserFixture(),a=f.tab();const id=await loseCommittedReply(f,a);
 const b=f.tab();await b.signIn();assert.equal(b.el('stock-recovery-id').readOnly,true);
 b.el('stock-recovery-id').value='QA-STK-OTHER';b.el('stock-cart-payment').value='prepaid';b.el('stock-qty-pack').value='5';
 await b.lookup();assert.equal(f.log.at(-1).id,id);assert.equal(f.current().id,id);
 assert.equal(f.current().action.payment,'cod');assert.equal(f.writes().length,1);assert.equal(f.db.count(),1);
 assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('storage write denied or silently ignored sends zero checkout requests',async()=>{
 for(const flag of ['write','noop']){
   const f=browserFixture(),t=f.tab();await t.signIn();t.draft();f.flags[flag]=true;await t.order();
   assert.equal(f.writes().length,0);assert.equal(f.db.count(),0);assert.deepEqual(f.db.quantities(),originalStock);
 }
});
test('storage read denied, corrupt journal, and missing cross-tab locks all fail closed',async()=>{
 for(const variant of ['read','corrupt','lock']){
   const f=browserFixture();
   if(variant==='read')f.flags.read=true;
   if(variant==='corrupt')f.data.set('tlm-stock-qa-checkout-v1','{"broken":true}');
   const t=f.tab({noLocks:variant==='lock'});await t.signIn();
   assert.equal(t.el('stock-cart-submit').disabled,true);assert.equal(t.el('stock-order').disabled,true);
   assert.equal(f.db.count(),0);assert.equal(f.writes().length,0);assert.deepEqual(f.db.quantities(),originalStock);
 }
});
test('failure saving confirmation preserves the original pending ID and is recoverable without a new write',async()=>{
 const f=browserFixture(),t=f.tab();await t.signIn();t.draft();f.flags.writeConfirmed=true;await t.order();
 const id=f.current().id;assert.equal(f.current().state,'pending');assert.equal(f.db.count(),1);
 f.flags.writeConfirmed=false;const b=f.tab();await b.signIn();b.draft();await b.order();
 assert.equal(f.current().id,id);assert.equal(f.current().state,'confirmed');assert.equal(f.writes().length,1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('legacy pending recovery ID survives upgrade and does not create a new checkout',async()=>{
 const f=browserFixture();const id='QA-STK-OLDER-123';
 await f.db.post({type:'receipt_checkout',id,revision:1,scenario:'both',payment:'cod'});
 const t=f.tab({legacy:new Map([['tlm-stock-qa-receipt',id]])});await t.signIn();t.draft();await t.order();
 assert.equal(f.current().id,id);assert.equal(f.writes().length,0);assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('storage lost after an order commit uses same-tab backup as a lookup-only ID',async()=>{
 const f=browserFixture(),legacy=new Map(),t=f.tab({legacy});const id=await loseCommittedReply(f,t);
 f.data.clear();const reloaded=f.tab({legacy});await reloaded.signIn();reloaded.draft();await reloaded.order();
 assert.equal(f.current().id,id);assert.equal(f.writes().length,1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
test('old UI protocol cannot mutate Test orders, but existing receipt lookups remain available',async()=>{
 const f=browserFixture();const id='QA-STK-OLD-OPEN-TAB';
 const a=await f.db.post({type:'receipt_checkout',id,revision:1,scenario:'both',payment:'cod'},{protocol:''});
 assert.equal(a.code,'checkout_client_outdated');assert.equal(f.db.count(),0);
 assert.equal((await f.db.post({type:'receipt_lookup',id},{protocol:''})).status,404);
 assert.deepEqual(f.db.quantities(),originalStock);
});
test('after confirming, an intentional new checkout in the acknowledging tab can be created',async()=>{
 const f=browserFixture(),t=f.tab();await t.signIn();t.draft();await t.order();
 const firstId=f.current().id; t.draft();await t.order();
 assert.notEqual(f.current().id,firstId);assert.equal(f.writes().length,2);assert.equal(f.db.count(),2);assert.deepEqual(f.db.quantities(),[1,12,18,22]);
});
test('a pending retry rejection does not release its original ID while a prior attempt may still finish',async()=>{
 const f=browserFixture(),t=f.tab();await t.signIn();t.draft();f.flags.beforeWrite=true;await t.order();
 const id=f.current().id;
 const prior=await f.db.post({type:'receipt_checkout',id:'QA-STK-DEPLETION',revision:1,items:[{id:'QA-LOTION',color:'rose',qty:24}],gift:false,payment:'cod'});
 assert.equal(prior.status,200);
 await t.order();assert.equal(f.current().id,id);assert.equal(f.current().state,'pending');
 assert.deepEqual(f.writes()[0],f.writes()[1]);assert.equal(f.db.count(),1);
});
test('concurrent server writes with the same key converge to one order even without a browser lock',async()=>{
 const f=browserFixture(),draft={type:'receipt_checkout',id:'QA-STK-BACKEND-RACE',revision:1,scenario:'both',payment:'cod'};
 const a=await Promise.all([f.db.post(draft),f.db.post(structuredClone(draft))]);
 assert.deepEqual(a.map(r=>r.status),[200,200]);assert.deepEqual(a.map(r=>r.replayed).sort(),[false,true]);
 assert.equal(f.db.count(),1);assert.deepEqual(f.db.quantities(),oneOrderStock);
});
