import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export function createLegacyPrivateChatUi({origin,storage,locks,send,newId}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const own=()=>send({type:'chat_self'});
 async function view(threadId){
  let after=0,rows=[],seen=new Set();for(let i=0;i<100;i++){
   const r=await send({type:'chat_read',threadId,after,limit:100});if(!r.ok)return r;
   for(const m of r.rows){if(seen.has(m.id))return {ok:false,code:'duplicate_chat_message'};seen.add(m.id);rows.push(m);}
   if(r.next===null)return {...r,rows};if(!Number.isSafeInteger(r.next)||r.next<=after)return {ok:false,code:'chat_cursor_invalid'};after=r.next;
  }return {ok:false,code:'chat_page_limit'};
 }
 async function list(){
  let after='',rows=[];for(let i=0;i<100;i++){const r=await send({type:'chat_list',after,limit:100});if(!r.ok)return r;rows.push(...r.rows);if(r.next===null)return {ok:true,rows};if(typeof r.next!=='string'||r.next<=after)return {ok:false,code:'chat_cursor_invalid'};after=r.next;}return {ok:false,code:'chat_page_limit'};
 }
 async function post(threadId,text){
  if(typeof text!=='string'||!text.trim()||text.trim().length>2000)return {ok:false,code:'invalid_chat_message'};
  text=text.trim();const key='tlm-qa-chat-pending-'+threadId;
  return locks.request(key,async()=>{
   // Store only digest and opaque request ID, never a chat body in storage.
   const digest=await hash(text),raw=storage.getItem(key),p=raw?JSON.parse(raw):{id:newId(),digest};
   if(p.digest!==digest)return {ok:false,code:'pending_chat_retry_original_text'};
   storage.setItem(key,JSON.stringify(p));if(storage.getItem(key)!==JSON.stringify(p))return {ok:false,code:'chat_journal_unconfirmed'};
   try{const r=await send({type:'chat_send',id:p.id,threadId,text});if(r.ok||[400,403,409].includes(r.status))storage.removeItem(key);return r;}catch{return {ok:false,code:'chat_send_unconfirmed_retry_same_id'};}
  });
 }
 async function postOwn(text){const r=await own();return r.ok?post(r.threadId,text):r;}
 const mediaTypes={'image/png':2*1024*1024,'image/jpeg':2*1024*1024,'image/webp':2*1024*1024,'video/mp4':4*1024*1024,'video/webm':4*1024*1024};
 const base64=bytes=>{let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);};
 async function postMedia(threadId,file,text=''){
  if(!file||!mediaTypes[file.type]||!file.size||file.size>mediaTypes[file.type]||typeof text!=='string'||text.trim().length>2000)return {ok:false,code:'invalid_media'};
  const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==file.size)return {ok:false,code:'invalid_media'};
  const data=base64(bytes),digest=await hash(JSON.stringify([file.type,text.trim(),data])),key='tlm-qa-chat-pending-'+threadId;
  return locks.request(key,async()=>{
   const raw=storage.getItem(key),p=raw?JSON.parse(raw):{id:newId(),digest};
   if(p.digest!==digest)return {ok:false,code:'pending_chat_retry_original_media'};
   storage.setItem(key,JSON.stringify(p));if(storage.getItem(key)!==JSON.stringify(p))return {ok:false,code:'chat_journal_unconfirmed'};
   try{const r=await send({type:'chat_media_send',id:p.id,threadId,mime:file.type,data,text:text.trim()});if(r.ok||[400,403,409,413].includes(r.status))storage.removeItem(key);return r;}catch{return {ok:false,code:'media_send_unconfirmed_retry_same_id'};}
  });
 }
 async function postOwnMedia(file,text){const r=await own();return r.ok?postMedia(r.threadId,file,text):r;}
 const viewGeneration=new WeakMap(),objectUrls=new WeakMap();
 async function status(threadId,statusText){
  const rows=await list();if(!rows.ok)return rows;const row=rows.rows.find(x=>x.id===threadId);if(!row)return {ok:false,code:'chat_not_available'};
  if(row.status===statusText)return {ok:true,replayed:true};
  return send({type:'chat_status',id:newId(),threadId,expectedVersion:row.version,statusText});
 }
 function render(doc,area,rows,threadId){
  if(!area)return;for(const url of objectUrls.get(area)??[])URL.revokeObjectURL(url);const generation={};viewGeneration.set(area,generation);objectUrls.set(area,[]);area.replaceChildren();
  for(const m of rows){const x=doc.createElement('div');x.className='chat-msg-bubble';x.style.cssText='max-width:82%;padding:8px 10px;margin:4px;border-radius:10px;color:inherit;white-space:pre-wrap;overflow-wrap:anywhere;align-self:'+(m.sender==='admin'?'flex-end':'flex-start');const name=doc.createElement('strong');name.textContent=m.sender==='admin'?'Admin':'Customer';const body=doc.createElement('p');body.textContent=m.text;const stamp=doc.createElement('small');stamp.textContent=m.timeStr??'';x.append(name,body,stamp);area.append(x);
   if(m.media&&threadId&&mediaTypes[m.media.mime]){const holder=doc.createElement('p');holder.textContent='ပုံ/ဗီဒီယို ဖတ်ရန် စစ်ဆေးနေသည်';x.append(holder);Promise.resolve(send({type:'chat_media_read',threadId,id:m.id})).then(r=>{
    if(viewGeneration.get(area)!==generation)return;
    if(!r.ok||r.mime!==m.media.mime||typeof r.data!=='string'||r.data.length>Math.ceil(mediaTypes[r.mime]/3)*4){holder.textContent='မီဒီယာ ဖတ်ခွင့်မရပါ';return;}
    const data=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0));if(data.length!==m.media.size){holder.textContent='မီဒီယာ အတည်ပြုမရပါ';return;}
    const url=URL.createObjectURL(new Blob([data],{type:r.mime}));objectUrls.get(area).push(url);
    const media=doc.createElement(r.mime.startsWith('video/')?'video':'img');media.src=url;media.style.maxWidth='100%';if(r.mime.startsWith('video/')){media.controls=true;media.preload='metadata';}else media.alt='Private chat image';holder.replaceChildren(media);
   }).catch(()=>{if(viewGeneration.get(area)===generation)holder.textContent='မီဒီယာ ဖတ်၍မရပါ';});}
 if(m.autoReply&&typeof m.autoReply.text==='string'){const bot=doc.createElement('div');bot.className='chat-msg-bubble';bot.style.cssText='max-width:82%;padding:8px 10px;margin:4px;border-radius:10px;color:inherit;white-space:pre-wrap;overflow-wrap:anywhere;align-self:flex-end';const name=doc.createElement('strong');name.textContent='Auto Reply (TEST ONLY)';const body=doc.createElement('p');body.textContent=m.autoReply.text;bot.append(name,body);area.append(bot);}
}area.scrollTop=area.scrollHeight;
 }
 return Object.freeze({own,view,list,post,postOwn,postMedia,postOwnMedia,status,render});
}
