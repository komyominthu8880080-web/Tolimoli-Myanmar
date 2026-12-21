import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setup} from './setup.mjs';
const id='QA-STK-REC-01', check={type:'receipt_lookup',id};
const make=(payment='cod')=>({type:'receipt_checkout',id,revision:1,items:[{id:'QA-PACK',qty:1},{id:'QA-LOTION',color:'rose',qty:1}],gift:true,payment});
test('saved order receipt and the new inventory survive a lost API response; lookup does not write', async()=>{
 const f=setup(); await f.post(make()); // browser does not receive this reply
 const value=await f.post(check);
 assert.deepEqual(value.receipt,{orderId:id,status:'pending',payment:'cod',subtotal:41000,deliveryFee:3000,total:44000,paymentState:'collect_on_delivery'});
 assert.deepEqual(f.quantities(),[2,12,21,23]);assert.equal(f.count(),1);
 assert.equal((await f.post(make())).replayed,true);
 assert.equal((await f.post(make('prepaid'))).code,'request_id_reused');
 assert.deepEqual(f.quantities(),[2,12,21,23]);assert.equal(f.count(),1);
});
test('failed inventory change creates neither order nor price receipt',async()=>{
 const f=setup(),attempt=make();
 attempt.items[0].qty=14;
 assert.equal((await f.post(attempt)).code,'stock_unavailable');
 assert.equal((await f.post(check)).status,404);
 assert.deepEqual(f.quantities(),[3,12,24,24]);assert.equal(f.count(),0);
});
test('receipt is visible to the verified ordering identity only',async()=>{
 const f=setup();await f.post(make());
 const other=f.env.TLM_ADMIN_QA_STAFF_UID;
 assert.equal((await f.post(check,{uid:other})).status,403);
 assert.equal((await f.post(check,{uid:other,environment:{...f.env,TLM_ADMIN_QA_OWNER_UID:other}})).status,404);
 assert.equal((await f.post(check,{uid:''})).status,401);
 assert.equal((await f.post(check,{url:'https://www.tolimolimyanmar.com'})).status,404);
});
test('payment selection records prepaid pending verification, never marks it paid; cancelled receipt stays recoverable',async()=>{
 const f=setup(),a=await f.post(make('prepaid'));
 assert.equal(a.receipt.paymentState,'awaiting_verification');
 assert.equal((await f.post({type:'cancel',id,version:a.orders[0].version})).status,200);
 const b=await f.post(check);
 assert.equal(b.receipt.status,'cancelled');assert.equal(b.receipt.paymentState,'cancelled');assert.equal(b.receipt.total,44000);
 assert.deepEqual(f.quantities(),[3,12,24,24]);
});
test('server pricing ignores no customer override and prior QA receipts remain unmodified',async()=>{
 const f=setup();assert.equal((await f.post({...make(),total:1})).status,400);
 assert.equal((await f.post(make('cash'))).code,'invalid_payment');
 assert.equal(f.count(),0);
 assert.equal((await f.post({type:'checkout',id,revision:1,scenario:'both'})).status,200);
 assert.equal((await f.post(check)).status,404);
 assert.equal((await f.post(make())).code,'request_id_reused');
 assert.equal(f.count(),1);
});
