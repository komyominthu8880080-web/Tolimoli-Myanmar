import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {variantTopologySchema} from '../server/business/variant-topology.mjs';
import {generalSchema} from '../server/business/variant-topology-general.mjs';
import {historySchema} from '../server/business/variant-topology-history.mjs';
import {readSecondaryPhone,setSecondaryPhone,exposeSecondaryPhone} from '../server/business/order-secondary-phone.mjs';

test('phone2 support does not alter any exact installed variant topology SQL from reviewed base 1a8809e',()=>{
 for(const [schema,digest] of [
  [variantTopologySchema,'5faab28baea5ea6647d71a9ce20f8a9ab13e0866798f6d29944fe6e792954d9c'],
  [generalSchema,'8a653946044275760c4ddd7c2df929698f113bcc0460ae87edcf77675164be25'],
  [historySchema,'fa7d4bef6bf6bdc636f1cbeadf85f81ea94cf58ab1c5f24185d60d1c5d59772d'],
 ])assert.equal(createHash('sha256').update(JSON.stringify(schema)).digest('hex'),digest);
});
test('unrelated delivery notes are never interpreted or overwritten and internal encoding is never exposed to UI',()=>{
 for(const deliveryNote of ['existing note','TLM-DELIVERY-PHONE2-V1:123','prefix TLM-DELIVERY-PHONE2-V1:09000000003']){
  const order={phone:'09000000000',deliveryNote};assert.equal(readSecondaryPhone(order),'');assert.deepEqual(exposeSecondaryPhone(order),order);
  assert.throws(()=>setSecondaryPhone(order,'09000000003'),/secondary_phone_note_conflict/);assert.throws(()=>setSecondaryPhone(order,''),/secondary_phone_note_conflict/);assert.equal(order.deliveryNote,deliveryNote);
 }
 const o={phone:'09000000000',specialNote:'synthetic'};
 assert.throws(()=>setSecondaryPhone(o,o.phone),/invalid_order_details/);
 setSecondaryPhone(o,'09000000002');assert.equal(readSecondaryPhone(o),'09000000002');assert.deepEqual(exposeSecondaryPhone(o),{phone:o.phone,phone2:'09000000002',specialNote:'synthetic'});
 setSecondaryPhone(o,'');assert.equal(o.deliveryNote,undefined);assert.equal(o.specialNote,'synthetic');
});
