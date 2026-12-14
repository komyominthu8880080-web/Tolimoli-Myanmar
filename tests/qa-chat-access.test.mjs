import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaChatMessage} from '../lib/qa-chat-access.js';
test('chat ownership and author spoofing protection',()=>{
 const session={ownerUid:'a'};
 const input={text:' hello ',ownerUid:'b',authorUid:'admin',role:'admin',sender:'admin',timestamp:999,mediaUrl:'https://invalid.example'};
 assert.deepEqual(planQaChatMessage(session,{uid:'a'},input,123),{ownerUid:'a',authorUid:'a',role:'customer',text:'hello',createdAt:123,sender:'user',timestamp:123,mediaUrl:'',mediaType:''});
 assert.equal(planQaChatMessage(session,{uid:'staff',admin:true},input,123).role,'admin');
 for(const identity of [null,{uid:'b'},{uid:''}])assert.throws(()=>planQaChatMessage(session,identity,input,123));
 for(const text of ['', ' ', 'x'.repeat(4001),null])assert.throws(()=>planQaChatMessage(session,{uid:'a'},{text},123));
});
