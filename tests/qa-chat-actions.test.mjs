import test from 'node:test';
import assert from 'node:assert/strict';
import {planQaChatAction,commitQaChatAction} from '../lib/qa-chat-actions.js';
const seed=()=>({ownerUid:'a',lastMessageId:'m2',lastMessage:'second',messages:{m1:{sender:'user',authorUid:'a',text:'first',timestamp:1},m2:{sender:'user',authorUid:'a',text:'second',timestamp:1},m3:{sender:'admin',authorUid:'staff',text:'reply'}}});
const a={uid:'a'},staff={uid:'staff',admin:true};
test('chat actions preserve ownership, authorship and exact summary',()=>{
 const s=seed();
 const run=(i,x)=>planQaChatAction(s,i,x,123);
 assert.throws(()=>run({uid:'b'},{action:'typing',active:true}));
 assert.deepEqual(run(a,{action:'typing',active:true,role:'admin'}).typing,{user:123});
 assert.throws(()=>run(a,{action:'read',messageId:'m1'}));
 assert.equal(run(staff,{action:'read',messageId:'m1'}).messages.m1.readAt,123);
 assert.throws(()=>run(staff,{action:'edit',messageId:'m1',text:'fake'}));
 assert.equal(run(a,{action:'edit',messageId:'m1',text:'edited'}).lastMessage,'second');
 assert.equal(run(a,{action:'edit',messageId:'m2',text:'edited'}).lastMessage,'edited');
 assert.equal(run(a,{action:'unsend',messageId:'m2'}).messages.m2.isUnsent,true);
 assert.deepEqual(s,seed());
});
test('per-user reactions and CAS ownership recheck',async()=>{
 let s=planQaChatAction(seed(),a,{action:'reaction',messageId:'m3',emoji:'👍',active:true},123);
 s=planQaChatAction(s,staff,{action:'reaction',messageId:'m3',emoji:'❤️',active:true},124);
 assert.deepEqual(s.messages.m3.reactionsByUid,{a:'👍',staff:'❤️'});
 s=planQaChatAction(s,a,{action:'reaction',messageId:'m3',emoji:'👍',active:false},125);
 assert.deepEqual(s.messages.m3.reactionsByUid,{staff:'❤️'});
 let writes=0;
 const adapter={read:async()=>({snapshot:{chats:{c:{...s,ownerUid:writes?'b':'a'}}},version:'v'}),compareAndSwap:async()=>{writes++;return false;}};
 await assert.rejects(commitQaChatAction(adapter,'c',a,{action:'typing',active:true},126));
 assert.equal(writes,1);
});
