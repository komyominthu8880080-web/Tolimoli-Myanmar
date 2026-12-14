import test from 'node:test';
import assert from 'node:assert/strict';
import {handlePreviewChat} from '../lib/qa-chat-preview.js';
import {TEST_DB,PROD_DB} from '../lib/environment.js';
test('preview chat rejects production and invalid environment before network',async()=>{
 const env={APP_ENV:'preview',FIREBASE_DB_URL:TEST_DB,PREVIEW_ALLOWED_HOSTS:'qa.example.com',TEST_FIREBASE_SERVICE_ACCOUNT:'fixture',TEST_ADMIN_PIN:'fixture'};
 let calls=0;
 const transport=async()=>{calls++;throw Error('Unexpected network');};
 for(const [url,config] of [
 ['https://www.tolimolimyanmar.com/api/chat',{APP_ENV:'production',FIREBASE_DB_URL:PROD_DB}],
 ['https://qa.example.com/api/chat',{...env,FIREBASE_DB_URL:PROD_DB}],
 ['https://qa.example.com.evil.invalid/api/chat',env],
 ['http://qa.example.com/api/chat',env],
 ['https://qa.example.com/api/chat',{...env,TEST_FIREBASE_SERVICE_ACCOUNT:''}]
 ])assert.equal((await handlePreviewChat(new Request(url,{method:'POST'}),config,transport)).status,503);
 assert.equal((await handlePreviewChat(new Request('https://qa.example.com/api/chat',{method:'POST'}),env,transport)).status,401);
 assert.equal(calls,0);
});
