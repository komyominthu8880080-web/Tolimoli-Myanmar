import {ownsRecord} from './qa-identity.js';
// Pure QA planner; persist with ownership recheck and CAS, never direct client writes.
export function planQaChatAction(session,identity,input,now){
 if(!ownsRecord(identity,session)||!session.ownerUid||!Number.isSafeInteger(now)||now<=0)throw Error('Denied');
 const next=structuredClone(session);
 const role=identity.admin===true?'admin':'user';
 if(input?.action==='typing'){
 if(typeof input.active!=='boolean')throw Error('Invalid typing');
 next.typing??={};
 if(input.active)next.typing[role]=now;else delete next.typing[role];
 return next;
 }
 const key=input?.messageId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(key)||!Object.hasOwn(next.messages||{},key))throw Error('Invalid message');
 const m=next.messages[key];
 if(input.action==='read'){
 if(!['user','admin'].includes(m.sender)||m.sender===role)throw Error('Invalid recipient');
 if(!m.isRead){m.isRead=true;m.readAt=now;}
 }else if(input.action==='reaction'){
 if(typeof identity.uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(identity.uid)||!['👍','❤️','😂','😮','😢','🙏'].includes(input.emoji)||typeof input.active!=='boolean')throw Error('Invalid reaction');
 m.reactionsByUid??={};
 if(input.active)Object.defineProperty(m.reactionsByUid,identity.uid,{value:input.emoji,enumerable:true,writable:true,configurable:true});else if(Object.hasOwn(m.reactionsByUid,identity.uid))delete m.reactionsByUid[identity.uid];
 }else if(input.action==='edit'||input.action==='unsend'){
 if(m.authorUid!==identity.uid||m.sender!==role||m.isUnsent||m.mediaType)throw Error('Invalid author or message');
 if(input.action==='edit'){
 if(typeof input.text!=='string'||!input.text.trim()||input.text.length>4000)throw Error('Invalid text');
 m.text=input.text.trim();m.editedAt=now;
 }else{m.text='Message unsent';m.mediaUrl='';m.isUnsent=true;m.unsentAt=now;}
 // Keep summary consistent when this is the latest message.
 if(next.lastMessageId===key)next.lastMessage=m.text;
 }else throw Error('Invalid action');
 return next;
}

export async function commitQaChatAction(adapter,id,identity,input,now){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Invalid session');
 for(let attempt=0;attempt<3;attempt++){
 const {snapshot,version}=await adapter.read();
 if(!Object.hasOwn(snapshot?.chats||{},id))throw Error('Missing session');
 const next=structuredClone(snapshot);
 next.chats[id]=planQaChatAction(snapshot.chats[id],identity,input,now);
 if(await adapter.compareAndSwap(version,next))return true;
 }
 return false;
}
