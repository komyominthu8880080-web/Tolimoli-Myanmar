// Separate private D1 TEST database, using hard capacity limits and immutable
// media chunks. No public object URLs, no paid R2, no fallback to business DB.
import {digestBytes,encode64} from './bounded-private-media.mjs';
export const FREE_MEDIA_MARKER='tolimoli-free-private-media-test-v1';
const CHUNK=384*1024,MAX=4*1024*1024;
const keyRegex=/^private-chat\/QA-CHAT-[a-f0-9]{64}\/QA-[A-Za-z0-9_-]{8,100}\/[a-f0-9]{64}$/u;
const validKey=key=>typeof key==='string'&& (keyRegex.test(key)||/^private-payment\/QA-[A-Za-z0-9_-]{1,115}\/QA-[A-Za-z0-9_-]{8,100}\/[a-f0-9]{64}$/u.test(key));
export async function createFreeD1PrivateMedia({db,businessDb,clock=Date.now}){
 if(!db?.prepare||!db?.batch||db===businessDb)return null;
 const scope=await db.prepare('SELECT marker FROM fm_scope LIMIT 2').all();
 if(scope.results.length!==1||scope.results[0].marker!==FREE_MEDIA_MARKER)return null;
 const head=key=>db.prepare('SELECT digest,byte_length,chunk_count FROM fm_objects WHERE object_key=?').bind(key).first();
 const get=async key=>{
  if(!validKey(key))throw Error('invalid_media_key');
  const h=await head(key);if(!h)return null;
  if(!Number.isSafeInteger(h.byte_length)||h.byte_length<1||h.byte_length>MAX||h.chunk_count!==Math.ceil(h.byte_length/CHUNK)||h.digest!==key.split('/').at(-1))throw Error('media_integrity_unconfirmed');
  const rows=await db.prepare('SELECT part_no,encoded FROM fm_chunks WHERE object_key=? ORDER BY part_no LIMIT 12').bind(key).all();
  if(rows.results.length!==h.chunk_count)throw Error('media_integrity_unconfirmed');
  const bytes=new Uint8Array(h.byte_length);
  for(const [i,r] of rows.results.entries()){
   if(r.part_no!==i||typeof r.encoded!=='string'||r.encoded.length>524288)throw Error('media_integrity_unconfirmed');
   const decoded=Uint8Array.from(atob(r.encoded),c=>c.charCodeAt(0));
   if(decoded.length!==Math.min(CHUNK,h.byte_length-i*CHUNK)||encode64(decoded)!==r.encoded)throw Error('media_integrity_unconfirmed');
   bytes.set(decoded,i*CHUNK);
  }
  if(await digestBytes(bytes)!==h.digest)throw Error('media_integrity_unconfirmed');
  return bytes;
 };
 return Object.freeze({
  // Lower free-plan limits than R2; do not decode oversized files in app.
  maxBytesByMime:Object.freeze({'image/png':2*1024*1024,'image/jpeg':2*1024*1024,'image/webp':2*1024*1024,'video/mp4':MAX,'video/webm':MAX}),
  get,
  async put(key,bytes){
   if(!validKey(key)||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>MAX)throw Error('free_media_file_limit');
   const digest=await digestBytes(bytes);
   if(key.split('/').at(-1)!==digest)throw Error('media_integrity_unconfirmed');
   const old=await head(key);
   if(old){const b=await get(key);if(!b||await digestBytes(b)!==digest)throw Error('media_integrity_unconfirmed');return;}
   const at=clock(),day=new Date(at).toISOString().slice(0,10),n=Math.ceil(bytes.length/CHUNK);
   const rows=[db.prepare('INSERT INTO fm_objects VALUES(?,?,?,?,?,?)').bind(key,digest,bytes.length,n,day,at)];
   for(let i=0;i<n;i++)rows.push(db.prepare('INSERT INTO fm_chunks VALUES(?,?,?)').bind(key,i,encode64(bytes.subarray(i*CHUNK,(i+1)*CHUNK))));
   try{
    const r=await db.batch(rows);if(r.length!==rows.length||r.some(x=>x.success!==true))throw Error('free_media_write_unconfirmed');
   }catch(e){
    // A lost HTTP response or concurrent replay cannot increase capacity
    // twice. Recover only when the already stored bytes really match.
    const committed=await head(key);
    if(!committed){
     if(/free_media_capacity|free_media_daily_limit/u.test(String(e?.message??'')))throw Error('free_media_capacity');
     throw Error('free_media_write_unconfirmed');
    }
    const b=await get(key);if(!b||await digestBytes(b)!==digest)throw Error('media_integrity_unconfirmed');
    return;
   }
   const confirmed=await db.prepare('SELECT o.digest,o.byte_length,o.chunk_count,(SELECT count(*) FROM fm_chunks WHERE object_key=o.object_key) AS actual_chunks FROM fm_objects o WHERE o.object_key=?').bind(key).first();
   if(confirmed?.digest!==digest||confirmed.byte_length!==bytes.length||confirmed.chunk_count!==n||confirmed.actual_chunks!==n)throw Error('free_media_write_unconfirmed');
  }
 });
}
