import test from 'node:test';
import assert from 'node:assert/strict';
import {handleQaChat,handleAuthenticatedQaChat} from '../lib/qa-chat-handler.js';
test('chat handler denies unauthorized writes and handles ownership race',async()=>{
 let reads=0,writes=0,accepted=true;
 const deps={identity:{uid:'a'},readSession:async()=>{reads++;return {ownerUid:'a'};},appendMessage:async(id,owner,msg)=>{writes++;assert.equal(owner,'a');assert.equal(msg.authorUid,'a');return accepted;},now:()=>123};
 const req=(body)=>new Request('https://qa.invalid/chat',{method:'POST',body:JSON.stringify(body)});
 const input={sessionId:'QA1',text:'hello',authorUid:'fake'};
 assert.equal((await handleQaChat(req(input),{...deps,identity:null})).status,401);
 assert.equal(reads,0);
 assert.equal((await handleQaChat(req(input),{...deps,identity:{uid:'b'}})).status,403);
 assert.equal(writes,0);
 assert.equal((await handleQaChat(req({...input,sessionId:'../x'}),deps)).status,400);
 assert.equal((await handleQaChat(req(input),deps)).status,201);
 accepted=false;
 assert.equal((await handleQaChat(req(input),deps)).status,409);
});

test('authenticated chat boundary rejects missing token without database access',async()=>{
 const fail=async()=>{throw new Error('Unexpected access');};
 const response=await handleAuthenticatedQaChat(new Request('https://qa.invalid/chat',{method:'POST',body:JSON.stringify({identity:{uid:'a',admin:true},sessionId:'QA1',text:'hello'})}),{apiKey:'qa',transport:fail,readSession:fail,appendMessage:fail});
 assert.equal(response.status,401);
});
