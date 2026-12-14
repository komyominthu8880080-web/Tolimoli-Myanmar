import {ownsRecord} from './qa-identity.js';
import {planQaChatContent,planQaLiveCart,planQaTelegramNotice} from './qa-chat-content.js';
import {planQaChatAction} from './qa-chat-actions.js';
import {planQaChatMessage} from './qa-chat-access.js';
export async function commitQaChatCommand(adapter,identity,input,now,makeId=()=>crypto.randomUUID()){
 const id=input?.sessionId;
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Invalid session');
 const key=makeId();
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(key))throw Error('Invalid key');
 for(let attempt=0;attempt<3;attempt++){
 const {snapshot,version}=await adapter.read();
 if(!Object.hasOwn(snapshot?.chats||{},id)||!ownsRecord(identity,snapshot.chats[id]))throw Error('Denied');
 const next=structuredClone(snapshot),chat=next.chats[id],catalog=next.catalog||{};
 if(input.action==='cart'){
 chat.liveCart=planQaLiveCart(chat,identity,input.items,catalog.products);
 }else if(input.action==='send'||input.action==='content'){
 const m=input.action==='send'?planQaChatMessage(chat,identity,input,now):planQaChatContent(chat,identity,input,now,catalog);
 chat.messages??={};
 if(Object.hasOwn(chat.messages,key))throw Error('Duplicate message');
 Object.defineProperty(chat.messages,key,{value:m,enumerable:true,writable:true,configurable:true});
 chat.lastMessageId=key;chat.lastMessage=m.text||m.mediaType;chat.lastSender=m.sender;chat.lastUpdate=m.timestamp;
 // No outbound requests or external identifiers in the QA fixture.
 planQaTelegramNotice(chat,identity,m);
 }else next.chats[id]=planQaChatAction(chat,identity,input,now);
 if(await adapter.compareAndSwap(version,next))return true;
 }
 return false;
}
