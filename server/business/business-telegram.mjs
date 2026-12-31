// Minimal owner notifications only. No buyer contact, item names, order amount,
// chat text, private media, arbitrary destination, payment or order mutation.
import {assertActor,releaseActive} from './release-gate.mjs';
import {telegramConfig as config,createTelegramReadOnlyVerifier} from './telegram-provider-identity.mjs';
const ok=x=>({ok:true,status:200,...x}),no=(status,code)=>({ok:false,status,code});
const exact=(x,ks)=>x&&typeof x==='object'&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fixed={order:'Tolimoli: အော်ဒါအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။',chat:'Tolimoli: သီးသန့် Chat စာအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။'};
const validId=(kind,id)=>kind==='order'?/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(id):kind==='chat'&&/^MSG-[a-f0-9]{32}$/.test(id);
const orderText=id=>fixed.order+'\nOrder ID: '+id;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const transient=new Set(['provider_unavailable','provider_rate_limited']);
// Independent Order-only opt-in avoids enabling the unrelated chat bot.
// The order-auto mode reuses the existing production mode variable on the
// Workers Free binding cap. It selects the same pinned bots, never chat auto.
export const telegramAutoDispatchEnabled=(env,kind)=>{
 if(env.BUSINESS_UI_READY!=='1'||!['order','chat'].includes(kind))return false;
 if(env.BUSINESS_TELEGRAM_MODE==='existing-live-bots-order-auto'){
  if(kind!=='order'||config(env,'order')?.destination!=='private')return false;
  return env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH===undefined||env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH==='1';
 }
 return kind==='order'&&env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH!==undefined?env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH==='1':env.BUSINESS_TELEGRAM_AUTODISPATCH==='1';
};
// Production keeps bot credentials in Cloudflare secrets. Only exact opt-in
// configuration and pinned provider identities can reach the transport.
export function createTelegramProvider(env,transport,kind='order'){
 const c=config(env,kind);if(!c||typeof transport!=='function')return null;
 const verifier=createTelegramReadOnlyVerifier(env,transport,kind);
 async function send(k,id){
  if(k!==c.kind||!validId(k,id))return null;
  const text=k==='order'?orderText(id):fixed.chat;
  try{
   const r=await transport('https://api.telegram.org/bot'+c.token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:c.group,text}),signal:AbortSignal.timeout(4500),redirect:'manual',cache:'no-store'});
   // A timeout, 4xx/5xx, redirect, malformed response or lost acknowledgement
   // cannot prove non-delivery. Never auto-repeat a sendMessage attempt.
   if(r.status!==200)return null;
   const j=await r.json(),m=j.ok===true?j.result:null;
   return String(m?.chat?.id)===c.group&&(c.destination==='private'?m.chat.type==='private':k==='chat'||['group','supergroup'].includes(m.chat.type)&&m.chat.title===c.title)&&m.text===text&&Number.isSafeInteger(m.message_id)&&m.message_id>0?m.message_id:null;
  }catch{return null;}
 }
 return {...verifier,send};
}
export async function ownerNotifications({db,actor,command:c,env,transport,now=Date.now()}){
 if(!assertActor(actor,'owner'))return no(403,'owner_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(c.type==='list'&&exact(c,['type'])){const r=await db.prepare("SELECT event_kind kind,event_id id,status,queued_at FROM bo_provider_outbox ORDER BY queued_at DESC,event_id LIMIT 100").all();return ok({rows:r.results,configured:Boolean(config(env,'order')&&config(env,'chat')),orderConfigured:Boolean(config(env,'order')),chatConfigured:Boolean(config(env,'chat'))});}
  if(c.type==='order_status'&&exact(c,['type'])){
   // Prioritize unsent entries. Bounded result; owner can see truncation,
   // so a partial result never implies all notifications have been delivered.
   const r=await db.prepare("SELECT event_id id,status,queued_at,claimed_at,provider_id FROM bo_provider_outbox WHERE event_kind='order' ORDER BY CASE status WHEN 'queued' THEN 0 WHEN 'claimed' THEN 1 WHEN 'uncertain' THEN 2 ELSE 3 END,queued_at DESC,event_id LIMIT 101").all();
   const rows=r.results.slice(0,100);
   return ok({rows,hasMore:r.results.length>100,orderConfigured:Boolean(config(env,'order')),autoDispatchEnabled:telegramAutoDispatchEnabled(env,'order')});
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
  const claim=await db.prepare("UPDATE bo_provider_outbox SET status='claimed',claimed_at=? WHERE event_kind=? AND event_id=? AND status='queued' AND EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='active' AND archive_verified=1 AND writer_fence_verified=1)").bind(now,c.kind,c.id).run();
  if(claim.meta?.changes!==1){const other=await read();return other?.status==='sent'?ok({sent:true,replayed:true}):no(409,'notification_requires_reconciliation');}
  try{
   if(!await releaseActive(db))throw Error('frozen');
   const providerId=await p.send(c.kind,c.id);if(!providerId)throw Error('unconfirmed');
   const saved=await db.prepare("UPDATE bo_provider_outbox SET status='sent',provider_id=? WHERE event_kind=? AND event_id=? AND status='claimed'").bind(providerId,c.kind,c.id).run();if(saved.meta?.changes!==1)throw Error('unconfirmed');
   return ok({sent:true,replayed:false});
  }catch{
   try{await db.prepare("UPDATE bo_provider_outbox SET status='uncertain' WHERE event_kind=? AND event_id=? AND status='claimed'").bind(c.kind,c.id).run();}catch{}
   return no(409,'notification_requires_reconciliation');
  }
 }catch{return no(503,'notification_unconfirmed');}
}
