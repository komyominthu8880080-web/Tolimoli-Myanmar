import test from 'node:test';
import assert from 'node:assert/strict';
import {planWalletDebit} from '../lib/qa-wallet-debit.js';
test('wallet debit preserves original record and rejects overspending',()=>{
 const member={ownerUid:'qa1',wallet:5000,tier:'gold'},identity={uid:'qa1'};
 assert.deepEqual(planWalletDebit(member,identity,3000),{...member,wallet:2000});
 assert.equal(member.wallet,5000);
 for(const debit of [-1,1.5,5001,'100'])assert.throws(()=>planWalletDebit(member,identity,debit));
 assert.throws(()=>planWalletDebit(member,{uid:'qa2'},100));
 assert.throws(()=>planWalletDebit({...member,disabled:true},identity,100));
});
