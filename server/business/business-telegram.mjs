// Minimal by default. Full order receipt text is available only in the
// explicitly configured pinned private Order bot mode. Never chat content,
// payment proof, tokens, arbitrary destinations or order mutation.
import {assertActor,releaseActive} from './release-gate.mjs';
import {decodeTelegramRuntimeMode} from './telegram-runtime-mode.mjs';
import {telegramConfig as config,createTelegramReadOnlyVerifier,FULL_PRIVATE_ORDER_MODE} from './telegram-provider-identity.mjs';
import {fullOrderNotification,validOrderDisplayId} from './order-notification-format.mjs';
const ok=x=>({ok:true,status:200,...x}),no=(status,code)=>({ok:false,status,code});
const exact=(x,ks)=>x&&typeof x==='object'&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fixed={order:'Tolimoli: အော်ဒါအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။',chat:'Tolimoli: သီးသန့် Chat စာအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။'};
const validId=(kind,id)=>kind==='order'?/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(id):kind==='chat'&&/^MSG-[a-f0-9]{32}$/.test(id);
const orderText=id=>fixed.order+'\nOrder ID: '+id;
const isFullOrder=env=>decodeTelegramRuntimeMode(env.BUSINESS_TELEGRAM_MODE).mode===FULL_PRIVATE_ORDER_MODE;
const aliasAbsent=e=>/no such table:\s*(?:main\.)?bo_order_public_id_v1\b/i.test(String(e?.message??e));
const displayIdFor=(canonical,alias)=>{const id=alias??canonical;if(!validOrderDisplayId(id,canonical))throw Error('notification_receipt_unconfirmed');return id;};
async function committedOrderForNotification(db,id){
 // One exact new-order receipt. The old archive, mutable catalog, current
 // order body, payment proof data, UID, and command intent are never read.
 const q="SELECT r.order_json,r.at_ms FROM bo_provider_outbox p JOIN bo_receipts r ON r.id=p.event_id AND r.at_ms=p.queued_at JOIN bo_orders o ON o.id=r.id AND o.historical=0 WHERE p.event_kind='order' AND p.event_id=? AND p.status='queued'";
 const row=await db.prepare(q).bind(id).first();
 if(!row)throw Error('notification_receipt_unconfirmed');
 let alias=null;try{alias=await db.prepare('SELECT display_id FROM bo_order_public_id_v1 WHERE order_id=?').bind(id).first();}catch(e){if(!aliasAbsent(e))throw e;}
 return {canonicalId:id,displayId:displayIdFor(id,alias?.display_id),atMs:row.at_ms,order:JSON.parse(row.order_json)};
}
const detailCode=e=>e?.message==='notification_details_too_long'?'notification_details_too_long':'notification_receipt_unconfirmed';
async function orderNotificationStatus(db,env){
 const configured=Boolean(config(env,'order')),fullMode=isFullOrder(env),review=fullMode&&configured;
 // Only the bounded order notification metadata result is ever returned.
 // Original receipt JSON is read server-side only for still-queued rows
 // when the approved full mode is configured; no old archive/customer
 // directory, payment proof image or current mutable order body.
 const select="WITH recent AS (SELECT event_id id,status,queued_at,claimed_at,provider_id FROM bo_provider_outbox WHERE event_kind='order' ORDER BY CASE status WHEN 'queued' THEN 0 WHEN 'claimed' THEN 1 WHEN 'uncertain' THEN 2 ELSE 3 END,queued_at DESC,event_id LIMIT 101) ";
 const query=alias=>select+"SELECT p.*,"+(alias?'a.display_id':'NULL')+" AS display_id,r.order_json AS review_json,r.at_ms AS review_at FROM recent p LEFT JOIN bo_receipts r ON ?=1 AND p.status='queued' AND r.id=p.id AND r.at_ms=p.queued_at AND EXISTS(SELECT 1 FROM bo_orders o WHERE o.id=r.id AND o.historical=0)"+(alias?' LEFT JOIN bo_order_public_id_v1 a ON a.order_id=p.id':'')+" ORDER BY CASE p.status WHEN 'queued' THEN 0 WHEN 'claimed' THEN 1 WHEN 'uncertain' THEN 2 ELSE 3 END,p.queued_at DESC,p.id";
 let result;try{result=await db.prepare(query(true)).bind(review?1:0).all();}catch(e){if(!aliasAbsent(e))throw e;result=await db.prepare(query(false)).bind(review?1:0).all();}
 const rows=result.results.slice(0,100).map(r=>{
  const displayId=displayIdFor(r.id,r.display_id);let detailWarning=null;
  if(review&&r.status==='queued')try{fullOrderNotification({canonicalId:r.id,displayId,atMs:r.review_at,order:JSON.parse(r.review_json)});}catch(e){detailWarning=detailCode(e);}
  return {id:r.id,displayId,status:r.status,queued_at:r.queued_at,claimed_at:r.claimed_at,provider_id:r.provider_id,detailWarning};
 });
 return {rows,hasMore:result.results.length>100,orderConfigured:configured,autoDispatchEnabled:telegramAutoDispatchEnabled(env,'order'),fullMode};
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const transient=new Set(['provider_unavailable','provider_rate_limited']);
// Independent Order-only opt-in avoids enabling the unrelated chat bot.
// The order-auto mode reuses the existing production mode variable on the
// Workers Free binding cap. It selects the same pinned bots, never chat auto.
export const telegramAutoDispatchEnabled=(env,kind)=>{
 if(env.BUSINESS_UI_READY!=='1'||!['order','chat'].includes(kind))return false;
 const mode=decodeTelegramRuntimeMode(env.BUSINESS_TELEGRAM_MODE).mode;if(mode===null)return false;
 if(['existing-live-bots-order-auto',FULL_PRIVATE_ORDER_MODE].includes(mode)){
  if(kind!=='order'||config(env,'order')?.destination!=='private')return false;
  return env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH===undefined||env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH==='1';
 }
 return kind==='order'&&env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH!==undefined?env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH==='1':env.BUSINESS_TELEGRAM_AUTODISPATCH==='1';
};
// Production keeps bot credentials in Cloudflare secrets. Only exact opt-in
// configuration and pinned provider identities can reach the transport.
export function createTelegramProvider(env,transport,kind='order'){
 const c=config(env,kind);if(!c||typeof transport!=='function')return null;
 const verifier=createTelegramReadOnlyVerifier(env,transport,kind),fullMode=kind==='order'&&isFullOrder(env)&&c.destination==='private';
 async function send(k,id,record){
  if(k!==c.kind||!validId(k,id))return null;
  let text;
  if(fullMode){if(record?.canonicalId!==id)return null;try{text=fullOrderNotification(record);}catch{return null;}}
  else text=k==='order'?orderText(id):fixed.chat;
  try{
   const r=await transport('https://api.telegram.org/bot'+c.token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:c.group,text,...(fullMode?{link_preview_options:{is_disabled:true}}:{})}),signal:AbortSignal.timeout(4500),redirect:'manual',cache:'no-store'});
   // A timeout, 4xx/5xx, redirect, malformed response or lost acknowledgement
   // cannot prove non-delivery. Never auto-repeat a sendMessage attempt.
   if(r.status!==200)return null;
   const j=await r.json(),m=j.ok===true?j.result:null;
   return String(m?.chat?.id)===c.group&&(c.destination==='private'?m.chat.type==='private':k==='chat'||['group','supergroup'].includes(m.chat.type)&&m.chat.title===c.title)&&m.text===text&&Number.isSafeInteger(m.message_id)&&m.message_id>0?m.message_id:null;
  }catch{return null;}
 }
 return {...verifier,send,fullMode};
}
export async function ownerNotifications({db,actor,command:c,env,transport,now=Date.now()}){
 if(!assertActor(actor,'owner'))return no(403,'owner_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(c.type==='list'&&exact(c,['type'])){const r=await db.prepare("SELECT event_kind kind,event_id id,status,queued_at FROM bo_provider_outbox ORDER BY queued_at DESC,event_id LIMIT 100").all();return ok({rows:r.results,configured:Boolean(config(env,'order')&&config(env,'chat')),orderConfigured:Boolean(config(env,'order')),chatConfigured:Boolean(config(env,'chat'))});}
  if(c.type==='order_status'&&exact(c,['type'])){
   return ok(await orderNotificationStatus(db,env));
  }
  if(c.type==='verify'&&exact(c,['type'])){const order=createTelegramProvider(env,transport,'order'),chat=createTelegramProvider(env,transport,'chat');return ok({orderVerified:Boolean(order&&await order.verify()),chatVerified:Boolean(chat&&await chat.verify()),sent:false});}
  if(c.type==='verify_order'&&exact(c,['type'])){
   const p=createTelegramProvider(env,transport,'order');
   return ok({diagnostic:p?await p.diagnose():'live_telegram_not_configured',sent:false});
  }
  if(c.type!=='dispatch'||!exact(c,['type','kind','id'])||!validId(c.kind,c.id))return no(400,'invalid_notification_command');
  return dispatchCommittedNotification({db,kind:c.kind,id:c.id,env,transport,now});
 }catch{return no(503,'notification_unconfirmed');}
}
// Database receipt INSERT triggers the immutable outbox row in the same
// business transaction. Retrying calls can only claim a still-queued event.
// Claimed (including process crash) and uncertain require manual inspection;
// sent is a successful idempotent replay. No schema alteration is required.
export async function dispatchCommittedNotification({db,kind,id,env,transport,now=Date.now(),delay=wait}){
 const c={kind,id};if(!validId(kind,id))return no(400,'invalid_notification_command');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  const read=()=>db.prepare('SELECT status,queued_at FROM bo_provider_outbox WHERE event_kind=? AND event_id=?').bind(c.kind,c.id).first();
  const old=await read();if(!old)return no(404,'committed_event_required');if(old.status==='sent')return ok({sent:true,replayed:true});if(old.status!=='queued'||now<old.queued_at)return no(409,'notification_requires_reconciliation');
  const p=createTelegramProvider(env,transport,c.kind);if(!p)return no(503,'live_telegram_not_configured');
  let diagnostic=await p.diagnose();
  // Retry only read-only provider verification before claiming or sending.
  // One bounded retry avoids network storms (2x getMe/getChat, 4.5s each).
  if(c.kind==='order'&&transient.has(diagnostic)){await delay(200);diagnostic=await p.diagnose();}
  if(diagnostic!=='verified'||!await releaseActive(db))return no(503,'telegram_identity_unconfirmed');
  let fullRecord;
  if(p.fullMode)try{fullRecord=await committedOrderForNotification(db,c.id);fullOrderNotification(fullRecord);}catch(e){
   // Never claim a malformed or oversized receipt: no provider send was
   // attempted, status stays queued and Admin explains manual review.
   const other=await read();if(other?.status==='sent')return ok({sent:true,replayed:true});if(other?.status!=='queued')return no(409,'notification_requires_reconciliation');
   return no(409,detailCode(e));
  }
  const claim=await db.prepare("UPDATE bo_provider_outbox SET status='claimed',claimed_at=? WHERE event_kind=? AND event_id=? AND status='queued' AND EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='active' AND archive_verified=1 AND writer_fence_verified=1)").bind(now,c.kind,c.id).run();
  if(claim.meta?.changes!==1){const other=await read();return other?.status==='sent'?ok({sent:true,replayed:true}):no(409,'notification_requires_reconciliation');}
  try{
   if(!await releaseActive(db))throw Error('frozen');
   const providerId=await p.send(c.kind,c.id,fullRecord);if(!providerId)throw Error('unconfirmed');
   const saved=await db.prepare("UPDATE bo_provider_outbox SET status='sent',provider_id=? WHERE event_kind=? AND event_id=? AND status='claimed'").bind(providerId,c.kind,c.id).run();if(saved.meta?.changes!==1)throw Error('unconfirmed');
   return ok({sent:true,replayed:false});
  }catch{
   try{await db.prepare("UPDATE bo_provider_outbox SET status='uncertain' WHERE event_kind=? AND event_id=? AND status='claimed'").bind(c.kind,c.id).run();}catch{}
   return no(409,'notification_requires_reconciliation');
  }
 }catch{return no(503,'notification_unconfirmed');}
}
