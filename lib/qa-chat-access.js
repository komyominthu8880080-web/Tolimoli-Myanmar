import {ownsRecord} from './qa-identity.js';
// QA only: derive author and ownership from verified identity, not request fields.
export function planQaChatMessage(session,identity,input,now){
 if(!ownsRecord(identity,session)||typeof session.ownerUid!=='string'||!session.ownerUid)throw new Error('Chat access denied');
 if(typeof input?.text!=='string'||!input.text.trim()||input.text.length>4000||!Number.isSafeInteger(now)||now<=0)throw new Error('Invalid message');
 return {ownerUid:session.ownerUid,authorUid:identity.uid,role:identity.admin===true?'admin':'customer',text:input.text.trim(),createdAt:now,sender:identity.admin===true?'admin':'user',timestamp:now,mediaUrl:'',mediaType:''};
}
