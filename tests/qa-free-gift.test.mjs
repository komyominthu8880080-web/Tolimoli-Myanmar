import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyQaFreeGift} from '../lib/qa-free-gift.js';
test('only one server-approved zero-price gift is accepted',()=>{
 const gift={id:'G1',qty:1,price:0,isFreeGift:true};
 assert.deepEqual(verifyQaFreeGift([gift],['G1']),gift);
 assert.equal(verifyQaFreeGift([],['G1']),null);
 for(const items of [[gift,gift],[{...gift,qty:2}],[{...gift,id:'G2'}],[{...gift,price:1}]])assert.throws(()=>verifyQaFreeGift(items,['G1']));
 assert.throws(()=>verifyQaFreeGift([gift],[]));
});
