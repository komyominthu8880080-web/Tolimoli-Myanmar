import test from 'node:test';
import assert from 'node:assert/strict';
import {planPointsRedemption} from '../lib/qa-points-redemption.js';
test('points redemption validates balance and preserves member record',()=>{
 const member={ownerUid:'qa1',points:100,walletCredit:2000},identity={uid:'qa1'};
 assert.deepEqual(planPointsRedemption(member,identity,60,10,1000),{member:{...member,points:40},discount:600});
 assert.equal(member.points,100);
 for(const points of [-1,1.5,101,'10'])assert.throws(()=>planPointsRedemption(member,identity,points,10,1000));
 assert.throws(()=>planPointsRedemption(member,{uid:'qa2'},10,10,1000));
 assert.throws(()=>planPointsRedemption(member,identity,60,10,500));
 assert.throws(()=>planPointsRedemption(member,identity,10,0,1000));
});
