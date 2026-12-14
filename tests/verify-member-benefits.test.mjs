import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyMemberBenefits} from '../lib/verify-member-benefits.js';
const context={identity:{uid:'qa1'},member:{ownerUid:'qa1',tier:'gold',wallet:5000,freeDelivery:true},config:{enabled:true},subtotal:10000,useWallet:true};
test('member benefit policy uses trusted tier and bounded wallet',()=>{
 assert.deepEqual(verifyMemberBenefits(context),{vip:300,walletDebit:5000,freeDelivery:true});
 assert.equal(verifyMemberBenefits({...context,subtotal:1000}).walletDebit,970);
});
test('member ownership and invalid balances fail closed',()=>{
 for(const identity of [null,{uid:'qa2'},{uid:'qa2',admin:true}])assert.throws(()=>verifyMemberBenefits({...context,identity}));
 for(const wallet of [-1,1.5,'100',Infinity])assert.throws(()=>verifyMemberBenefits({...context,member:{...context.member,wallet}}));
 assert.throws(()=>verifyMemberBenefits({...context,config:{enabled:false}}));
});
