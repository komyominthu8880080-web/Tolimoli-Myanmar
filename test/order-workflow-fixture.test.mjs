import test from 'node:test';import assert from 'node:assert/strict';
import {createFixture,TOKEN,ID1,ID2,ID3,allowedDemoLocation,QA_ORIGIN,QA_PATH} from '../public/order-workflow-test-assets/fixture.mjs';
const call=(f,c,path='/api/business/admin',token=TOKEN)=>f.transport(path,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(c)}).then(r=>r.json());
const op=n=>'OP-'+n.toString(16).padStart(32,'0');
test('only exact canonical QA location or explicit loopback and no query',()=>{assert.equal(allowedDemoLocation(new URL(QA_ORIGIN+QA_PATH)),true);for(const url of ['https://www.tolimolimyanmar.com'+QA_PATH,QA_ORIGIN+QA_PATH+'?anything=1',QA_ORIGIN+'/admin/','https://wrong.test'+QA_PATH])assert.equal(allowedDemoLocation(new URL(url)),false)});
test('sample short IDs are distinct while immutable canonical IDs remain unchanged, and tracking save is versioned and separate from finance',async()=>{
 const f=createFixture(),before=f.snapshot(),rows=(await call(f,{type:'sales_report_rows'})).rows;assert.deepEqual(rows.slice(0,3).map(x=>x.displayId),['ORD-20261231-0001','ORD-20261231-0002','ORD-20261231-0003']);assert.deepEqual(rows.slice(0,3).map(x=>x.orderId),[ID1,ID2,ID3]);
 const c={type:'edit_order_tracking',id:op(1),orderId:ID1,expectedTrackingVersion:0,trackingNumber:'TEST-001',confirm:true};assert.equal((await call(f,{...c,confirm:false})).ok,false);assert.equal((await call(f,c)).trackingVersion,1);
 const after=f.snapshot();assert.equal(after[0].order.id,before[0].order.id);assert.equal(after[0].order.total,before[0].order.total);assert.equal(after[0].version,before[0].version);assert.equal(after[0].orderStatus,before[0].orderStatus);assert.equal(after[0].trackingNumber,'TEST-001');assert.equal((await call(f,c)).ok,false);
 assert.equal((await call(f,{...c,orderId:rows[3].orderId})).ok,false);assert.equal((await call(f,c,'/api/business/admin','fake')).ok,false);f.reset();assert.deepEqual(f.snapshot(),before);
});
test('notification preview uses synthetic queue and single send: uncertain never retried; no real external request',async()=>{
 const events=[],f=createFixture((...x)=>events.push(x)),path='/api/business/notifications';
 assert.equal((await call(f,{type:'verify_order'},path)).sent,false);assert.equal((await call(f,{type:'dispatch',kind:'order',id:ID3},path)).ok,false);
 assert.equal((await call(f,{type:'dispatch',kind:'order',id:ID1},path)).sent,true);assert.equal((await call(f,{type:'dispatch',kind:'order',id:ID1},path)).ok,false);
 const rows=(await call(f,{type:'order_status'},path)).rows;assert.equal(rows.find(r=>r.id===ID1).status,'sent');assert.equal(events.length,1);assert.equal((await call(f,{type:'dispatch',kind:'order',id:ID2},path)).ok,false);assert.equal((await call(f,{type:'checkout'},'/api/business/checkout')).ok,false);
});
test('optional secondary phone remains separate from primary and historical order data',async()=>{
 const f=createFixture(),before=f.snapshot(),active=before[0];
 assert.equal(active.order.phone,'09000000000');assert.equal(active.order.phone2,'09000000001');
 assert.ok(f.archive().every(x=>x.order.phone2===undefined));
 const c={type:'edit_order_contact',id:op(90),orderId:ID1,expectedVersion:0,details:{customer:'TEST Customer A',phone:'09000000000',phone2:'',address:active.order.address}};
 const saved=await call(f,c);assert.equal(saved.ok,true);const after=f.snapshot()[0].order;assert.equal(after.phone,'09000000000');assert.equal(after.phone2,'');assert.equal(after.total,active.order.total);
 f.reset();assert.deepEqual(f.snapshot(),before);
});
test('actual formatter and Waybill renderer show two synthetic numbers only when the optional number is included',async()=>{
 const {waybillData,waybillRows,WAYBILL_BRAND}=await import('../public/order-workflow-test-assets/waybill-artwork.mjs');
 const {fullOrderNotification}=await import('../public/order-workflow-test-assets/order-notification-format.mjs');
 const {setSecondaryPhone}=await import('../public/order-workflow-test-assets/order-secondary-phone.mjs');
 assert.equal(WAYBILL_BRAND,'PS ONLINE SHOP');
 const sample=createFixture().snapshot()[0];
 for(const secondary of ['09000000001','']){
  sample.order.phone2=secondary;const {phone2,...receipt}=sample.order;
  const msg=fullOrderNotification({canonicalId:sample.order.id,displayId:sample.displayId,atMs:sample.order.serverVerifiedAt,order:setSecondaryPhone(receipt,phone2)});
  assert.ok(msg.includes('09000000000'));assert.equal(msg.includes('09000000001'),!!secondary);assert.ok(!msg.includes('TLM-DELIVERY-PHONE2'));
  const rows=waybillRows(waybillData(sample));assert.equal(rows.some(x=>x[1]==='09000000001'),!!secondary);assert.ok(rows.some(x=>x[1]==='Discreet Parcel'));
 }
});
