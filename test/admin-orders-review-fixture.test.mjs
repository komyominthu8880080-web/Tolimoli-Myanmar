import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createFixture,TOKEN,allowedDemoLocation,QA_ORIGIN,QA_PATH} from '../public/admin-orders-review-assets/fixture.mjs';
import {recordedOrderVoucher,orderStatusActions} from '../public/admin-orders-review-assets/existing-admin-order-ui.mjs';
const op=n=>'OP-'+n.toString(16).padStart(32,'0');
function call(f,c,path='/api/business/admin',token=TOKEN){return f.transport(path,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(c)}).then(r=>r.json());}
test('only exact QA demo route or explicit localhost; no production activation or query state',()=>{
 assert.equal(allowedDemoLocation(new URL(QA_ORIGIN+QA_PATH)),true);assert.equal(allowedDemoLocation(new URL(QA_ORIGIN+'/admin-orders-review-test')),true);assert.equal(allowedDemoLocation(new URL('http://127.0.0.1:8125'+QA_PATH)),true);
 for(const u of ['https://www.tolimolimyanmar.com'+QA_PATH,QA_ORIGIN+'/admin/',QA_ORIGIN+QA_PATH+'?token=bad','https://example.test'+QA_PATH])assert.equal(allowedDemoLocation(new URL(u)),false);
});
test('fixture serves only read projection; archive is immutable and only complete recorded voucher prints',async()=>{
 const f=createFixture(),original=f.archive();
 assert.equal((await call(f,{type:'history_orders'})).rows.length,2);assert.equal((await call(f,{type:'sales_report_rows'})).rows.length,4);
 const archive=await call(f,{type:'history_order_detail',orderId:'QA-ARCHIVE-COMPLETE'});const record=recordedOrderVoucher(archive,{historical:true});assert.equal(record.voucherNo,'QA-ARCHIVE-VOUCHER-01');assert.equal(record.historical,true);
 const incomplete=await call(f,{type:'history_order_detail',orderId:'QA-ARCHIVE-INCOMPLETE'});assert.equal(recordedOrderVoucher(incomplete,{historical:true}),null);assert.equal(archive.reviewDisposition,null);
 assert.equal((await call(f,{type:'order_detail_view',orderId:archive.order.id})).ok,false);
 assert.equal((await call(f,{id:op(1),type:'edit_order_contact',orderId:archive.order.id,expectedVersion:-1,details:{customer:'TEST',phone:'TEST',address:'TEST'}})).ok,false);
 assert.equal((await call(f,{id:op(2),type:'legacy_close_historical',orderId:archive.order.id,expectedVersion:-1})).ok,false);
 assert.deepEqual(f.archive(),original);
});
test('contact-only correction changes sample fields without changing items/amount; all changes reset',async()=>{
 const f=createFixture(),before=f.snapshot(),id='QA-NEW-PENDING',d=before[0];
 const c={id:op(1),type:'edit_order_contact',orderId:id,expectedVersion:0,details:{customer:'TEST revised',phone:'09000000000',address:'TEST revised address'}};
 assert.equal((await call(f,c)).simulated,true);const current=await call(f,{type:'order_detail_view',orderId:id});assert.equal(current.order.customer,'TEST revised');assert.deepEqual(current.order.items,d.order.items);assert.equal(current.order.total,d.order.total);assert.equal(current.orderStatus,'pending');assert.equal(current.version,1);
 assert.equal((await call(f,c)).ok,false);assert.equal((await call(f,{type:'operation_recover',id:c.id})).simulated,true);f.reset();assert.deepEqual(f.snapshot(),before);
});
test('confirmation simulation follows pending/pack/dispatch/delivered/COD; neither unknown methods nor wrong totals accepted',async()=>{
 const events=[],f=createFixture((...args)=>events.push(args)),id='QA-NEW-PENDING';
 const begin=await call(f,{type:'order_detail_view',orderId:id});assert.ok(orderStatusActions(begin).length);assert.ok(recordedOrderVoucher(begin));
 assert.equal((await call(f,{id:op(1),type:'settle_cod',orderId:id,expectedVersion:0,receivedAmount:12000})).ok,false);
 assert.equal((await call(f,{id:op(2),type:'pack',orderId:id,expectedVersion:0})).ok,true);
 assert.equal((await call(f,{id:op(3),type:'order_status',orderId:id,expectedVersion:1,status:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',details:{voucherNo:'QA-TEST'}})).ok,true);
 assert.equal((await call(f,{id:op(4),type:'order_status',orderId:id,expectedVersion:2,status:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',details:{}})).ok,true);
 assert.equal((await call(f,{id:op(5),type:'settle_cod',orderId:id,expectedVersion:3,receivedAmount:1})).ok,false);
 assert.equal((await call(f,{id:op(6),type:'settle_cod',orderId:id,expectedVersion:3,receivedAmount:12000})).simulated,true);
 assert.deepEqual(events.map(x=>x[0]),['pack','order_status','order_status','settle_cod']);assert.equal(f.archive().length,2);
 assert.equal((await call(f,{type:'history_orders'},'/api/business/checkout')).ok,false);assert.equal((await call(f,{type:'history_orders'},'/api/business/admin','real-token')).ok,false);
 assert.equal((await call(f,{type:'payment_transfer',orderId:id})).ok,false);
});
test('test HTML and adapter suppress all external requests, form, image, actual print and storage',async()=>{
 const html=await readFile(new URL('../public/admin-orders-review-test.html',import.meta.url),'utf8'),app=await readFile(new URL('../public/admin-orders-review-assets/app.mjs',import.meta.url),'utf8'),fixture=await readFile(new URL('../public/admin-orders-review-assets/fixture.mjs',import.meta.url),'utf8');
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.match(html,/img-src 'none'/);assert.doesNotMatch(html,/https?:\/\/|096[0-9]{6}|09-768124433|<form\b/);
 assert.match(app,/transport:data\.transport/);assert.match(app,/PRINT SUPPRESSED/);assert.doesNotMatch(app,/window\.print\s*\(|localStorage|sessionStorage|\bfetch\s*\(/);assert.doesNotMatch(fixture,/\bfetch\s*\(/);
 for(const id of ['adminOrdersContainer','adminMembersListContainer','adminOrderSearchInput','editOrderContactContext','editOrderModeHeading','editOrderItemSection','tlmOrderVoucherButton','tlmOrderWaybillButton','dtlOrderStatusSelect'])assert.match(html,new RegExp('id="'+id+'"'));
});
