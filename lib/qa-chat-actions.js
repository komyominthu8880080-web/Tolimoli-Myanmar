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
 }else if(input.action==='edit'||input.action==='unsend'){
 if(m.authorUid!==identity.uid||m.sender!==role||m.isUnsent||m.mediaType)throw Error('Invalid author or message');
 if(input.action==='edit'){
 if(typeof input.text!=='string'||!input.text.trim()||input.text.length>4000)throw Error('Invalid text');
 m.text=input.text.trim();m.editedAt=now;
 }else{m.text='Message unsent';m.mediaUrl='';m.isUnsent=true;m.unsentAt=now;}
 // Keep summary consistent when this is the latest message.
 if(next.lastUpdate===m.timestamp&&next.lastSender===m.sender)next.lastMessage=m.text;
 }else throw Error('Invalid action');
 return next;
}
