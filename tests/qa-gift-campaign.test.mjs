import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleGiftCampaign} from '../lib/qa-gift-campaign.js';
test('gift eligibility respects net spend, paid items, promo and tier boundaries',()=>{
 const gifts=[{id:'G1',tier:1},{id:'G2',tier:2}];
 const ctx={config:{enabled:true,minSpend:50000,tier2MinSpend:100000,gifts},netSubtotal:50000,paidItemCount:1,hasPromo:false};
 assert.deepEqual(eligibleGiftCampaign(ctx),[gifts[0]]);
 assert.deepEqual(eligibleGiftCampaign({...ctx,netSubtotal:100000}),gifts);
 for(const patch of [{netSubtotal:49999},{paidItemCount:0},{hasPromo:true}])assert.deepEqual(eligibleGiftCampaign({...ctx,...patch}),[]);
 assert.deepEqual(eligibleGiftCampaign({...ctx,hasPromo:true,config:{...ctx.config,allowWithPromo:true}}),[gifts[0]]);
 assert.throws(()=>eligibleGiftCampaign({...ctx,netSubtotal:-1}));
});
