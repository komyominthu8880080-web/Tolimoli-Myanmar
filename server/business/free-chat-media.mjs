// Free D1 media, in the private business binding. Atomic message + receipt +
// bounded base64 chunks: no R2, public URL, orphan upload or paid service.
import {assertActor,releaseActive,BUSINESS_SCOPE} from './release-gate.mjs';
const ok=x=>({ok:true,status:200,...x}),no=(status,code)=>({ok:false,status,code});
const CHUNK=384*1024,MAX=4*1024*1024,limits={'image/png':2*1024*1024,'image/jpeg':2*1024*1024,'image/webp':2*1024*1024,'video/mp4':MAX,'video/webm':MAX};
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''),digest=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',x)));
const ownThread=async uid=>'CHAT-'+await digest(new TextEncoder().encode(BUSINESS_SCOPE+':'+uid));
const exact=(c,k)=>c&&typeof c==='object'&&Object.keys(c).length===k.length&&k.every(x=>Object.hasOwn(c,x));
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
function signature(m,b){if(m==='image/png')return b.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)&&ascii(b,12,4)==='IHDR';if(m==='image/jpeg')return b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;if(m==='image/webp')return b.length>=16&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(ascii(b,12,4));if(m==='video/mp4')return b.length>=16&&ascii(b,4,4)==='ftyp';return m==='video/webm'&&b.length>=8&&[26,69,223,163].every((v,i)=>b[i]===v);}
const base64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
function decode(s,m){if(!limits[m]||typeof s!=='string'||s.length>Math.ceil(limits[m]/3)*4||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('invalid_media');const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(b.length>limits[m]||!signature(m,b)||base64(b)!==s)throw Error('invalid_media');return b;}
const active="(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='tolimoli-business-live-v1') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))";
export const chatMediaSchema=[
 "CREATE TABLE bo_chat_media_chunks(id TEXT NOT NULL REFERENCES bo_chat_media(id),part_no INTEGER NOT NULL CHECK(part_no BETWEEN 0 AND 10),encoded TEXT NOT NULL CHECK(length(encoded) BETWEEN 4 AND 524288),PRIMARY KEY(id,part_no))",
 "CREATE INDEX bo_chat_media_message_day ON bo_chat_messages(at_ms)",
 `CREATE TRIGGER bo_chat_media_budget BEFORE INSERT ON bo_chat_media BEGIN SELECT CASE WHEN NOT(${active}) OR NEW.size_bytes>4194304 OR (NEW.mime LIKE 'image/%' AND NEW.size_bytes>2097152) OR (SELECT count(*) FROM bo_chat_media)>=5000 OR (SELECT coalesce(sum(size_bytes),0) FROM bo_chat_media)+NEW.size_bytes>67108864 OR (SELECT count(*) FROM bo_chat_media x JOIN bo_chat_messages m ON m.id=x.id WHERE m.at_ms/86400000=(SELECT at_ms/86400000 FROM bo_chat_messages WHERE id=NEW.id))>=40 OR (SELECT coalesce(sum(x.size_bytes),0) FROM bo_chat_media x JOIN bo_chat_messages m ON m.id=x.id WHERE m.at_ms/86400000=(SELECT at_ms/86400000 FROM bo_chat_messages WHERE id=NEW.id))+NEW.size_bytes>16777216 THEN RAISE(ABORT,'free_media_capacity') END; END;`,
 "CREATE TRIGGER bo_chat_chunk_guard BEFORE INSERT ON bo_chat_media_chunks BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_chat_media m WHERE m.id=NEW.id AND NEW.part_no<(m.size_bytes+393215)/393216 AND length(NEW.encoded)=4*((min(393216,m.size_bytes-393216*NEW.part_no)+2)/3)) THEN RAISE(ABORT,'invalid_media_chunk') END; END;",
 "CREATE TRIGGER bo_chat_chunk_no_update BEFORE UPDATE ON bo_chat_media_chunks BEGIN SELECT RAISE(ABORT,'immutable_media'); END;",
 "CREATE TRIGGER bo_chat_chunk_no_delete BEFORE DELETE ON bo_chat_media_chunks BEGIN SELECT RAISE(ABORT,'immutable_media'); END;"
];
export async function freeChatMedia({db,actor,command:c,now=Date.now()}){
 const shopper=assertActor(actor,'shopper'),owner=assertActor(actor,'owner');
 if(!(shopper||owner)||actor.uid.startsWith('guest_')||!c||!/^CHAT-[a-f0-9]{64}$/.test(c.threadId)||!/^MSG-[a-f0-9]{32}$/.test(c.id)||shopper&&c.threadId!==await ownThread(actor.uid))return no(403,'chat_not_available');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  const t=await db.prepare('SELECT owner_uid,status FROM bo_chat_threads WHERE id=?').bind(c.threadId).first();if(!t&&!shopper||t&&shopper&&t.owner_uid!==actor.uid)return no(403,'chat_not_available');
  const prior=()=>db.prepare('SELECT m.*,s.text,s.sender FROM bo_chat_media m JOIN bo_chat_messages s ON s.id=m.id WHERE m.id=?').bind(c.id).first();
  async function readBytes(row){const r=await db.prepare('SELECT part_no,encoded FROM bo_chat_media_chunks WHERE id=? ORDER BY part_no LIMIT 12').bind(row.id).all();if(r.results.length!==Math.ceil(row.size_bytes/CHUNK)||row.size_bytes>limits[row.mime])throw Error('media_integrity_unconfirmed');const b=new Uint8Array(row.size_bytes);for(const [i,x] of r.results.entries()){const bytes=Uint8Array.from(atob(x.encoded),v=>v.charCodeAt(0));if(i!==x.part_no||bytes.length!==Math.min(CHUNK,row.size_bytes-i*CHUNK)||base64(bytes)!==x.encoded)throw Error('media_integrity_unconfirmed');b.set(bytes,i*CHUNK);}if(await digest(b)!==row.digest)throw Error('media_integrity_unconfirmed');return b;}
  if(c.type==='chat_media_read'){if(!exact(c,['type','id','threadId'])||!t)return no(404,'media_not_available');const r=await prior();if(!r||r.thread_id!==c.threadId)return no(404,'media_not_available');const b=await readBytes(r);if(!await releaseActive(db))return no(503,'release_not_active');return ok({id:c.id,mime:r.mime,data:base64(b)});}
  if(c.type!=='chat_media_send'||!exact(c,['type','id','threadId','mime','data','text'])||typeof c.text!=='string'||c.text.trim()!==c.text||c.text.length>2000)return no(400,'invalid_media');
  let b;try{b=decode(c.data,c.mime);}catch{return no(400,'invalid_media');}const sha=await digest(b),text=c.text||'📎',sender=shopper?'user':'admin';
  async function replay(r){if(r.thread_id!==c.threadId||r.author_uid!==actor.uid||r.digest!==sha||r.mime!==c.mime||r.text!==text||r.sender!==sender)return no(409,'request_id_reused');await readBytes(r);return ok({id:c.id,replayed:true});}
  const old=await prior();if(old)return replay(old);if(t?.status==='closed')return no(403,'chat_not_available');
  if(await db.prepare('SELECT id FROM bo_chat_messages WHERE id=?').bind(c.id).first())return no(409,'request_id_reused');
  const rows=[];if(!t)rows.push(db.prepare("INSERT INTO bo_chat_threads VALUES(?,?,'open',?,0) ON CONFLICT(id) DO NOTHING").bind(c.threadId,actor.uid,now));rows.push(db.prepare('INSERT INTO bo_chat_messages(id,thread_id,author_uid,sender,text,at_ms) VALUES(?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,sender,text,now),db.prepare('INSERT INTO bo_chat_media VALUES(?,?,?,?,?,?,?)').bind(c.id,c.threadId,actor.uid,sha,c.mime,b.length,'private-chat/'+c.threadId+'/'+c.id+'/'+sha));
  for(let i=0;i<Math.ceil(b.length/CHUNK);i++)rows.push(db.prepare('INSERT INTO bo_chat_media_chunks VALUES(?,?,?)').bind(c.id,i,base64(b.subarray(i*CHUNK,(i+1)*CHUNK))));
  let inserted=false;try{await db.batch(rows);inserted=true;}catch(e){const r=await prior();if(r)return replay(r);if(String(e.message).includes('free_media_capacity'))return no(409,'free_media_capacity');return no(503,'media_send_unconfirmed_retry_same_id');}
  const committed=await prior();if(!committed)return no(503,'media_send_unconfirmed_retry_same_id');const r=await replay(committed);return r.ok?{...r,replayed:!inserted}:r;
 }catch{return no(503,'private_media_unconfirmed');}
}
