import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const fail=(status,code)=>({ok:false,status,code});
const ok=x=>({ok:true,status:200,...x});
const uid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(x);
const threadId=x=>typeof x==='string'&&/^QA-CHAT-[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{8,100}$/.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const ownThread=async uid=>'QA-CHAT-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))),b=>b.toString(16).padStart(2,'0')).join('');
export async function boundedPrivateChat({db,actor,command:c,now=Date.now()}){
 if(actor?.scope!==LEGACY_TEST_SCOPE||!uid(actor.uid)||!['shopper','owner'].includes(actor.role)||!c)return fail(403,'chat_identity_required');
 try{
  const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_chat_threads'").first();
  if(!schema)return fail(503,'private_chat_schema_required');
  const shopper=actor.role==='shopper',own=shopper?await ownThread(actor.uid):null;
  const authorized=id=>threadId(id)&&(!shopper||id===own);
  if(c.type==='chat_self'){
   if(!shopper||!exact(c,['type']))return fail(403,'chat_identity_required');
   const t=await db.prepare('SELECT status,version FROM bo_chat_threads WHERE id=? AND owner_uid=?').bind(own,actor.uid).first();
   return ok({threadId:own,statusText:t?.status??'open',version:t?.version??0});
  }
  if(c.type==='chat_list'){
   if(shopper||!exact(c,['type','after','limit'])||typeof c.after!=='string'||c.after.length>72||!Number.isInteger(c.limit)||c.limit<1||c.limit>100)return fail(403,'owner_required');
   const r=await db.prepare('SELECT id,status,last_update,version FROM bo_chat_threads WHERE id>? ORDER BY id LIMIT ?').bind(c.after,c.limit+1).all();
   const page=r.results.slice(0,c.limit);return ok({rows:page,next:r.results.length>c.limit?page.at(-1).id:null});
  }
  if(c.type==='chat_read'){
   if(!exact(c,['type','threadId','after','limit'])||!authorized(c.threadId)||!Number.isSafeInteger(c.after)||c.after<0||!Number.isInteger(c.limit)||c.limit<1||c.limit>100)return fail(403,'chat_not_available');
   const t=await db.prepare('SELECT owner_uid,status,version FROM bo_chat_threads WHERE id=?').bind(c.threadId).first();
   if(!t)return shopper?ok({threadId:own,rows:[],next:null,statusText:'open'}):fail(404,'chat_not_available');
   if(shopper&&t.owner_uid!==actor.uid)return fail(403,'chat_not_available');
   const r=await db.prepare('SELECT seq,id,sender,text,at_ms FROM bo_chat_messages WHERE thread_id=? AND seq>? ORDER BY seq LIMIT ?').bind(c.threadId,c.after,c.limit+1).all();
   const page=r.results.slice(0,c.limit);let media=new Map();if(page.length&&await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_chat_media'").first()){const m=await db.prepare('SELECT id,mime,size_bytes FROM bo_chat_media WHERE thread_id=? AND id IN(SELECT value FROM json_each(?))').bind(c.threadId,JSON.stringify(page.map(x=>x.id))).all();media=new Map(m.results.map(x=>[x.id,{mime:x.mime,size:x.size_bytes}]));}let replies=new Map();if(page.length&&await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_bot_answers'").first()){const b=await db.prepare('SELECT message_id,answer,at_ms FROM bo_bot_answers WHERE thread_id=? AND message_id IN(SELECT value FROM json_each(?))').bind(c.threadId,JSON.stringify(page.map(x=>x.id))).all();replies=new Map(b.results.map(x=>[x.message_id,{text:x.answer,timeStr:new Date(x.at_ms).toISOString()}]));}return ok({threadId:c.threadId,rows:page.map(x=>({seq:x.seq,id:x.id,sender:x.sender,text:x.text,timestamp:x.at_ms,timeStr:new Date(x.at_ms).toISOString(),...(media.has(x.id)?{media:media.get(x.id)}:{}),...(replies.has(x.id)?{autoReply:replies.get(x.id)}:{})})),next:r.results.length>c.limit?page.at(-1).seq:null,statusText:t.status});
  }
  if(c.type==='chat_status'){
   if(shopper||!exact(c,['type','id','threadId','expectedVersion','statusText'])||!id(c.id)||!threadId(c.threadId)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||!['open','closed'].includes(c.statusText))return fail(403,'owner_required');
   const prior=async()=>db.prepare('SELECT * FROM bo_chat_status_receipts WHERE id=?').bind(c.id).first();
   const recover=r=>r.thread_id===c.threadId&&r.author_uid===actor.uid&&r.before_version===c.expectedVersion&&r.status===c.statusText?ok({id:c.id,replayed:true}):fail(409,'request_id_reused');
   const old=await prior();if(old)return recover(old);
   try{await db.prepare('INSERT INTO bo_chat_status_receipts VALUES(?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,c.expectedVersion,c.statusText,now).run();return ok({id:c.id,replayed:false});}
   catch(e){const row=await prior();if(row)return recover(row);return String(e?.message??'').includes('chat_status_changed')?fail(409,'chat_status_changed'):fail(503,'chat_status_unconfirmed');}
  }
  if(c.type==='chat_send'){
   if(!exact(c,['type','id','threadId','text'])||!id(c.id)||!authorized(c.threadId)||typeof c.text!=='string'||!c.text.trim()||c.text.length>2000||c.text!==c.text.trim())return fail(400,'invalid_chat_message');
   const sender=shopper?'user':'admin',prior=async()=>db.prepare('SELECT id,thread_id,author_uid,sender,text,seq,at_ms FROM bo_chat_messages WHERE id=?').bind(c.id).first();
   const result=row=>row.thread_id===c.threadId&&row.author_uid===actor.uid&&row.sender===sender&&row.text===c.text?ok({id:c.id,threadId:c.threadId,seq:row.seq,replayed:true}):fail(409,'request_id_reused');
   const old=await prior();if(old)return result(old);
   const thread=await db.prepare('SELECT owner_uid,status FROM bo_chat_threads WHERE id=?').bind(c.threadId).first();
   if((!thread&&!shopper)||(thread&&thread.status!=='open')||(thread&&shopper&&thread.owner_uid!==actor.uid))return fail(403,'chat_not_available');
   const stmt=db.prepare('INSERT INTO bo_chat_messages(id,thread_id,author_uid,sender,text,at_ms) VALUES(?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,sender,c.text,now);
   try{
    if(shopper&&!thread)await db.batch([db.prepare("INSERT INTO bo_chat_threads VALUES(?,?,'open',?,0) ON CONFLICT(id) DO NOTHING").bind(c.threadId,actor.uid,now),stmt]);else await stmt.run();
    const row=await prior();if(!row)return fail(503,'chat_send_unconfirmed_retry_same_id');return {...result(row),replayed:false};
   }catch(e){const row=await prior();if(row)return result(row);if(String(e?.message??'').includes('chat_not_available'))return fail(403,'chat_not_available');return fail(503,'chat_send_unconfirmed_retry_same_id');}
  }
  return fail(400,'unknown_chat_command');
 }catch{return fail(503,'chat_read_unconfirmed');}
}
