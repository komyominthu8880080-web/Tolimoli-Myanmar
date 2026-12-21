import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setup} from './setup.mjs';
const item=(id,qty,color='')=>({id,qty,color});
const cart=(items=[item('QA-PACK',1),item('QA-LOTION',1,'rose')],gift=true,id='QA-STK-CART01')=>({type:'cart_checkout',id,revision:1,items,gift});
const baseline=[3,12,24,24];
test('storefront-shaped cart with bundle, variant and gift; cancellation restores exact units',async()=>{
 const {post,quantities,count}=setup();const data=await post(cart());
 assert.equal(data.status,200);assert.equal(data.receiptId,'QA-STK-CART01');assert.equal(data.replayed,false);
 assert.deepEqual(quantities(),[2,12,21,23]);assert.equal(count(),1);
 const cancel={type:'cancel',id:data.receiptId,version:data.orders[0].version};
 assert.equal((await post(cancel)).status,200);assert.deepEqual(quantities(),baseline);
 assert.equal((await post(cancel)).replayed,true);assert.deepEqual(quantities(),baseline);
});
test('retry after response lost is one order and one deduction; reordered input replays',async()=>{
 const {post,quantities,count}=setup();await post(cart());
 const retry=cart();retry.items.reverse();
 const parked=await post(retry);assert.equal(parked.replayed,true);assert.equal(parked.receiptId,retry.id);
 assert.deepEqual(quantities(),[2,12,21,23]);assert.equal(count(),1);
 const conflicting=await post(cart([item('QA-LOTION',2,'plain')],false));assert.equal(conflicting.code,'request_id_reused');
 assert.deepEqual(quantities(),[2,12,21,23]);
});
test('stock shortage rolls back every line and no order exists',async()=>{
 const {post,quantities,count}=setup();
 const response=await post(cart([item('QA-PACK',1),item('QA-LOTION',25,'plain')]));
 assert.equal(response.code,'stock_unavailable');assert.deepEqual(quantities(),baseline);assert.equal(count(),0);
});
test('two checkout attempts for the last Soap leave one accepted and never oversell',async()=>{
 const {post,quantities,count}=setup();
 assert.equal((await post(cart([item('QA-SOAP',23)],false,'QA-STK-PREP'))).status,200);
 const r=await Promise.all(['QA-STK-ONE','QA-STK-TWO'].map(id=>post(cart([item('QA-SOAP',1)],false,id))));
 assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);assert.equal(quantities()[3],0);assert.equal(count(),2);
});
test('server checks gift eligibility, catalog revision, privacy-safe fields and variant',async()=>{
 const {post,quantities,count}=setup();const low=await post(cart([item('QA-SOAP',1)]));
 assert.equal(low.code,'invalid_gift');
 assert.equal((await post({...cart(),revision:2})).code,'catalog_changed');
 assert.equal((await post({...cart(),phone:'synthetic-not-stored'})).code,'invalid_checkout');
 assert.equal((await post(cart([item('QA-LOTION',1,'green')],false))).code,'invalid_variant');
 assert.deepEqual(quantities(),baseline);assert.equal(count(),0);
});
test('owner-only on the exact Preview host; real API and oversized body stay blocked',async()=>{
 const {post,quantities,count,env}=setup();
 assert.equal((await post(cart(),{uid:env.TLM_ADMIN_QA_STAFF_UID})).status,403);
 assert.equal((await post(cart(),{uid:''})).status,401);
 assert.equal((await post(cart(),{url:'https://www.tolimolimyanmar.com'})).status,404);
 assert.equal((await post(cart(),{environment:{...env,APP_ENV:'production'}})).status,404);
 assert.equal((await post(cart(),{route:'/api/orders'})).status,404);
 assert.equal((await post({...cart(),unwanted:'x'.repeat(1200)})).status,400);
 assert.equal((await post(cart(),{environment:{...env,TLM_STOCK_QA_DB:null}})).status,503);
 assert.deepEqual(quantities(),baseline);assert.equal(count(),0);
});
test('existing fixed-scenario Preview checkout remains backward compatible',async()=>{
 const {post,quantities}=setup();
 assert.equal((await post({type:'checkout',id:'QA-STK-LEGACY',revision:1,scenario:'both'})).status,200);
 assert.deepEqual(quantities(),[2,12,21,23]);
});
