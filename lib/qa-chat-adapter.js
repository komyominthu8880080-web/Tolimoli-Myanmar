// QA fixture adapter only; uses the isolated emulator CAS interface.
export function createQaChatAdapter(adapter,makeId=()=>crypto.randomUUID()){
 return {
 async readSession(id){
 const {snapshot}=await adapter.read();
 return Object.hasOwn(snapshot?.chats||{},id)?snapshot.chats[id]:null;
 },
 async appendMessage(id,owner,message){
 const key=makeId();
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(key))throw new Error('Invalid message ID');
 for(let attempt=0;attempt<3;attempt++){
 const {snapshot,version}=await adapter.read();
 if(!Object.hasOwn(snapshot?.chats||{},id)||snapshot.chats[id].ownerUid!==owner||message.ownerUid!==owner)return false;
 const next=structuredClone(snapshot);
 const chat=next.chats[id];
 chat.messages??={};
 if(Object.hasOwn(chat.messages,key))return false;
 Object.defineProperty(chat.messages,key,{value:structuredClone(message),enumerable:true,writable:true,configurable:true});
 chat.lastMessageId=key;
 chat.lastMessage=message.text;
 chat.lastSender=message.sender;
 chat.lastUpdate=message.timestamp;
 if(await adapter.compareAndSwap(version,next))return true;
 }
 return false;
 }
 };
}
