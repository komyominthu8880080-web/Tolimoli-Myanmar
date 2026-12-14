import test from 'node:test';
import assert from 'node:assert/strict';
import {commitQaChatCommand} from '../lib/qa-chat-command.js';
import {handleQaChatCommand} from '../lib/qa-chat-command-handler.js';
test('atomic chat content and cart use trusted fixture data',async()=>{
 let snapshot={chats:{c:{ownerUid:'a'}},catalog:{products:{p:{name:'Product',price:1000}},media:{m:{ownerUid:'a',kind:'image',approved:true,url:'https://example.invalid/image.png'}},coupons:{q:{code:'SAVE',type:'fixed',value:100}}}};
 let version=0,n=0;
 const adapter={read:async()=>({snapshot:structuredClone(snapshot),version}),compareAndSwap:async(v,next)=>{if(v!==version)return false;snapshot=next;version++;return true;}};
 const send=(identity,input)=>commitQaChatCommand(adapter,identity,{sessionId:'c',...input},123,()=> 'm'+(++n));
 const a={uid:'a'},admin={uid:'staff',admin:true};
 await assert.rejects(send({uid:'b'},{action:'cart',items:[]}));
 await assert.rejects(send(a,{action:'content',kind:'product_card',ref:'p'}));
 assert.equal(await send(admin,{action:'content',kind:'product_card',ref:'p',price:1}),true);
 assert.equal(await send(a,{action:'content',kind:'image',ref:'m',mediaUrl:'https://evil.invalid'}),true);
 assert.equal(await send(admin,{action:'content',kind:'coupon_card',ref:'q',value:999}),true);
 assert.equal(await send(a,{action:'cart',items:[{id:'p',qty:2,price:1}]}),true);
 const messages=Object.values(snapshot.chats.c.messages);
 assert.equal(messages[0].cardData.price,1000);
 assert.equal(messages[1].mediaUrl,'https://example.invalid/image.png');
 assert.equal(messages[2].cardData.value,100);
 assert.deepEqual(snapshot.chats.c.liveCart,[{id:'p',name:'Product',price:1000,qty:2}]);
 await assert.rejects(send(a,{action:'cart',items:[{id:'p',qty:-1}]}));
 assert.equal(version,4);
});
test('command HTTP rejects forged identity without network or DB',async()=>{
 const fail=async()=>{throw Error('Unexpected access');};
 const response=await handleQaChatCommand(new Request('https://qa.invalid/chat',{method:'POST',body:JSON.stringify({identity:{uid:'a',admin:true}})}),{adapter:{read:fail},apiKey:'qa',transport:fail});
 assert.equal(response.status,401);
});
