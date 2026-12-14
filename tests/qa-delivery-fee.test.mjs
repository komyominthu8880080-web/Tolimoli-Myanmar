import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyQaDeliveryFee} from '../lib/qa-delivery-fee.js';
test('delivery tariff uses exact trusted route and caps discounts',()=>{
 const tariff={townshipId:'Y1',serviceId:'S1',enabled:true,fee:3000};
 const ctx={tariffs:[tariff],townshipId:'Y1',serviceId:'S1'};
 assert.deepEqual(verifyQaDeliveryFee(ctx),{baseFee:3000,deliveryFee:3000});
 assert.equal(verifyQaDeliveryFee({...ctx,deliveryDiscount:1000}).deliveryFee,2000);
 assert.equal(verifyQaDeliveryFee({...ctx,deliveryDiscount:5000}).deliveryFee,0);
 assert.equal(verifyQaDeliveryFee({...ctx,freeDelivery:true}).deliveryFee,0);
 for(const patch of [{townshipId:'unknown'},{serviceId:'unknown'},{tariffs:[tariff,tariff]},{tariffs:[{...tariff,enabled:false}]},{tariffs:[{...tariff,fee:-1}]},{deliveryDiscount:-1}])assert.throws(()=>verifyQaDeliveryFee({...ctx,...patch}));
});
