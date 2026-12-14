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

test('preview chat rejects production and unconfigured hosts before network access',async()=>{
 const {handlePreviewChat}=await import('../lib/qa-chat-preview.js');
 const {TEST_DB,PROD_DB}=await import('../lib/environment.js');
 let calls=0;
 const transport=async()=>{calls++;throw Error('Unexpected network');};
 const env={APP_ENV:'preview',FIREBASE_DB_URL:TEST_DB,PREVIEW_ALLOWED_HOSTS:'qa.example.invalid',TEST_FIREBASE_SERVICE_ACCOUNT:'dummy',TEST_ADMIN_PIN:'dummy',TEST_FIREBASE_API_KEY:'dummy'};
 const send=(url,config)=>handlePreviewChat(new Request(url,{method:'POST',body:'{}'}),config,transport);
 for(const url of ['https://www.tolimolimyanmar.com/chat','https://qa.example.invalid.evil.invalid/chat','http://qa.example.invalid/chat'])assert.equal((await send(url,env)).status,503);
 assert.equal((await send('https://www.tolimolimyanmar.com/chat',{APP_ENV:'production',FIREBASE_DB_URL:PROD_DB})).status,503);
 assert.equal((await send('https://qa.example.invalid/chat',{...env,FIREBASE_DB_URL:PROD_DB})).status,503);
 assert.equal((await send('https://qa.example.invalid/chat',env)).status,401);
 assert.equal(calls,0);
});

test('preview chat denies production and unapproved hosts before any network access',async()=>{
 const {handlePreviewChat}=await import('../lib/qa-chat-preview.js');
 const {PROD_DB,TEST_DB}=await import('../lib/environment.js');
 let calls=0;
 const transport=async()=>{calls++;throw new Error('Unexpected network');};
 const env={APP_ENV:'preview',FIREBASE_DB_URL:TEST_DB,PREVIEW_ALLOWED_HOSTS:'qa.example.invalid',TEST_FIREBASE_SERVICE_ACCOUNT:'dummy',TEST_ADMIN_PIN:'dummy',TEST_FIREBASE_API_KEY:'dummy'};
 for(const [url,config] of [
 ['https://www.tolimolimyanmar.com/api/chat',{...env,APP_ENV:'production',FIREBASE_DB_URL:PROD_DB}],
 ['https://evil.example.invalid/api/chat',env],
 ['http://qa.example.invalid/api/chat',env],
 ['https://qa.example.invalid/api/chat',{...env,FIREBASE_DB_URL:PROD_DB}],
 ['https://qa.example.invalid/api/chat',{...env,TEST_FIREBASE_SERVICE_ACCOUNT:''}]
 ])assert.equal((await handlePreviewChat(new Request(url,{method:'POST'}),config,transport)).status,503);
 assert.equal((await handlePreviewChat(new Request('https://qa.example.invalid/api/chat',{method:'POST'}),env,transport)).status,401);
 assert.equal(calls,0);
});

test('preview chat rejects production and unapproved hosts without network access',async()=>{
 const {handlePreviewChat}=await import('../lib/qa-chat-preview.js');
 const {PROD_DB,TEST_DB}=await import('../lib/environment.js');
 let calls=0;
 const transport=async()=>{calls++;throw Error('Unexpected network');};
 const env={APP_ENV:'preview',FIREBASE_DB_URL:TEST_DB,PREVIEW_ALLOWED_HOSTS:'qa.example.invalid',TEST_FIREBASE_SERVICE_ACCOUNT:'dummy',TEST_ADMIN_PIN:'dummy',TEST_FIREBASE_API_KEY:'dummy'};
 for(const [url,config] of [
 ['https://www.tolimolimyanmar.com/api/chat',{APP_ENV:'production',FIREBASE_DB_URL:PROD_DB}],
 ['https://other.example.invalid/api/chat',env],
 ['http://qa.example.invalid/api/chat',env],
 ['https://qa.example.invalid/api/chat',{...env,FIREBASE_DB_URL:PROD_DB}],
 ['https://qa.example.invalid/api/chat',{...env,TEST_FIREBASE_SERVICE_ACCOUNT:''}]
 ]){
 assert.equal((await handlePreviewChat(new Request(url,{method:'POST'}),config,transport)).status,503);
 }
 assert.equal((await handlePreviewChat(new Request('https://qa.example.invalid/api/chat',{method:'POST'}),env,transport)).status,401);
 assert.equal(calls,0);
});
