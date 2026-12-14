import test from 'node:test';
import assert from 'node:assert/strict';
import {createQaChatAdapter} from '../lib/qa-chat-adapter.js';
test('atomic chat append preserves concurrent messages and rejects ownership changes',async()=>{
 let value={ownerUid:'a',messages:{old:{text:'old'}}},version=1,id=0;
 const adapter=createQaChatAdapter({read:async()=>({value:structuredClone(value),version}),compareAndSwap:async(_,v,next)=>{if(v!==version)return false;value=next;version++;return true;},newId:()=> 'm'+(++id)});
 assert.deepEqual(await Promise.all([adapter.appendMessage('s','a',{ownerUid:'a',text:'one'}),adapter.appendMessage('s','a',{ownerUid:'a',text:'two'})]),[true,true]);
 assert.equal(Object.keys(value.messages).length,3);
 value.ownerUid='b';version++;
 assert.equal(await adapter.appendMessage('s','a',{ownerUid:'a',text:'denied'}),false);
 assert.equal(Object.keys(value.messages).length,3);
});
