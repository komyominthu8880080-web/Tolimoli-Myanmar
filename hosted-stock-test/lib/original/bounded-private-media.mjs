import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const no=(status,code)=>({ok:false,status,code}),ok=x=>({ok:true,status:200,...x});
const id=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{8,100}$/.test(x);
const thread=x=>typeof x==='string'&&/^QA-CHAT-[a-f0-9]{64}$/.test(x);
export const digestBytes=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const ownThread=async uid=>'QA-CHAT-'+await digestBytes(new TextEncoder().encode(uid));
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const ascii=(b,start,n)=>String.fromCharCode(...b.subarray(start,start+n));
const limits={'image/png':4*1024*1024,'image/jpeg':4*1024*1024,'image/webp':4*1024*1024,'video/mp4':12*1024*1024,'video/webm':12*1024*1024};
function signatures(m,b){
 if(m==='image/png')return b.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)&&ascii(b,12,4)==='IHDR';
 if(m==='image/jpeg')return b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
 if(m==='image/webp')return b.length>=16&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(ascii(b,12,4));
 if(m==='video/mp4')return b.length>=16&&ascii(b,4,4)==='ftyp';
 if(m==='video/webm')return b.length>=8&&[26,69,223,163].every((v,i)=>b[i]===v);
 return false;
}
export function encode64(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
export function decode64(str,mime){
 const max=limits[mime];if(!max||typeof str!=='string'||str.length>Math.ceil(max/3)*4||str.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(str))throw Error('invalid_media');
 const raw=atob(str),b=Uint8Array.from(raw,x=>x.charCodeAt(0));
 if(!b.length||b.length>max||!signatures(mime,b)||encode64(b)!==str)throw Error('invalid_media');
 return b;
}
// R2 is a private binding, never a public URL or caller-selected bucket.
// Content addressing means repeated puts commit the same verified bytes.
export function createPrivateChatObjectStore(bucket){
 if(!bucket?.get||!bucket?.put)return null;
 return Object.freeze({async put(key,bytes){
  const o=await bucket.get(key);if(o){const b=new Uint8Array(await o.arrayBuffer());if(await digestBytes(b)!==await digestBytes(bytes))throw Error('media_object_mismatch');return;}
  await bucket.put(key,bytes,{httpMetadata:{contentType:'application/octet-stream',cacheControl:'no-store'}});
 },async get(key){const o=await bucket.get(key);return o?new Uint8Array(await o.arrayBuffer()):null;}});
}
export async function boundedPrivateMedia({db,store,actor,command:c,now=Date.now()}){
 if(actor?.scope!==LEGACY_TEST_SCOPE||!['owner','shopper'].includes(actor.role)||!actor.uid||!store?.get||!store?.put||!c)return no(403,'private_media_binding_required');
 try{
  const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_chat_media'").first();if(!schema)return no(503,'private_media_schema_required');
  const shopper=actor.role==='shopper',own=shopper?await ownThread(actor.uid):null;
  if(!thread(c.threadId)||shopper&&c.threadId!==own||!id(c.id))return no(403,'chat_not_available');
  const t=await db.prepare('SELECT owner_uid,status FROM bo_chat_threads WHERE id=?').bind(c.threadId).first();
  if((!t&&!shopper)||(t&&shopper&&t.owner_uid!==actor.uid))return no(403,'chat_not_available');
  const old=await db.prepare('SELECT * FROM bo_chat_media WHERE id=?').bind(c.id).first();
  if(c.type==='chat_media_read'){
   if(!exact(c,['type','id','threadId'])||!t||!old||old.thread_id!==c.threadId)return no(404,'media_not_available');
   const b=await store.get(old.object_key);if(!(b instanceof Uint8Array)||b.length!==old.size_bytes||await digestBytes(b)!==old.digest)return no(503,'media_integrity_unconfirmed');
   return ok({id:c.id,mime:old.mime,data:encode64(b)});
  }
  if(c.type!=='chat_media_send'||!exact(c,['type','id','threadId','mime','data','text'])||typeof c.text!=='string'||c.text.length>2000||c.text.trim()!==c.text)return no(400,'invalid_media');
  const storeMax=store.maxBytesByMime?.[c.mime];
  if(Number.isSafeInteger(storeMax)&&typeof c.data==='string'&&(c.data.length*3/4-(c.data.endsWith('==')?2:c.data.endsWith('=')?1:0))>storeMax)return no(413,'free_media_file_limit');
  let bytes;try{bytes=decode64(c.data,c.mime);}catch{return no(400,'invalid_media');}
  if(Number.isSafeInteger(storeMax)&&bytes.length>storeMax)return no(413,'free_media_file_limit');
  const digest=await digestBytes(bytes),messageText=c.text||'📎';
  const replay=async row=>{
   const m=await db.prepare('SELECT text,sender FROM bo_chat_messages WHERE id=?').bind(c.id).first();
   return row.thread_id===c.threadId&&row.author_uid===actor.uid&&row.digest===digest&&row.mime===c.mime&&m?.text===messageText&&m.sender===(shopper?'user':'admin')?ok({id:c.id,replayed:true}):no(409,'request_id_reused');
  };
  if(old)return replay(old);
  if(t&&t.status!=='open')return no(403,'chat_not_available');
  const prior=await db.prepare('SELECT id FROM bo_chat_messages WHERE id=?').bind(c.id).first();if(prior)return no(409,'request_id_reused');
  const key='private-chat/'+c.threadId+'/'+c.id+'/'+digest;
  await store.put(key,bytes); // orphan on failed transaction is inaccessible: only a committed receipt authorizes access.
  const rows=[];
  if(!t)rows.push(db.prepare("INSERT INTO bo_chat_threads VALUES(?,?,'open',?,0) ON CONFLICT(id) DO NOTHING").bind(c.threadId,actor.uid,now));
  rows.push(db.prepare('INSERT INTO bo_chat_messages(id,thread_id,author_uid,sender,text,at_ms) VALUES(?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,shopper?'user':'admin',messageText,now),db.prepare('INSERT INTO bo_chat_media VALUES(?,?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,digest,c.mime,bytes.length,key));
  let inserted=false;try{await db.batch(rows);inserted=true;}catch{}
  const committed=await db.prepare('SELECT * FROM bo_chat_media WHERE id=?').bind(c.id).first();if(!committed)return no(503,'media_send_unconfirmed_retry_same_id');
  const r=await replay(committed);return {...r,replayed:!inserted};
 }catch(e){return no(503,e?.message==='free_media_capacity'?'free_media_capacity':'private_media_unconfirmed');}
}
