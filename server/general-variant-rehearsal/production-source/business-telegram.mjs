// Generic owner notifications only. No customer contact, order amount, chat
// text, private media, arbitrary destination, inbound payment or order mutation.
import {assertActor,releaseActive} from './release-gate.mjs';
import {telegramConfig as config,createTelegramReadOnlyVerifier} from './telegram-provider-identity.mjs';
const ok=x=>({ok:true,status:200,...x}),no=(status,code)=>({ok:false,status,code});
const exact=(x,ks)=>x&&typeof x==='object'&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fixed={order:'Tolimoli: အော်ဒါအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။',chat:'Tolimoli: သီးသန့် Chat စာအသစ်ရှိပါသည်။ Admin Dashboard တွင် စစ်ဆေးပါ။'};
const validId=(kind,id)=>kind==='order'?/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(id):kind==='chat'&&/^MSG-[a-f0-9]{32}$/.test(id);
// Production already stores ORDER_BOT_TOKEN/ORDER_CHAT_ID and
// CHAT_BOT_TOKEN/CHAT_GROUP_ID as encrypted Cloudflare secrets. Reuse them
// only under explicit opt-in and pin each bot/group independently. Never use
// the revoked token from old Firebase data or the QA bot.
export function createTelegramProvider(env,transport,kind='order'){
 const c=config(env,kind);if(!c||typeof transport!=='function')return null;
 async function call(method,body){if(method!=='sendMessage')return null;try{const r=await transport('https://api.telegram.org/bot'+c.token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4500),redirect:'manual',cache:'no-store'});if(r.status!==200)return null;const j=await r.json();return j.ok===true?j.result:null;}catch{return null;}}
 return {verify:createTelegramReadOnlyVerifier(env,transport,kind).verify,async send(k){if(k!==c.kind)return null;const r=await call('sendMessage',{chat_id:c.group,text:fixed[k]});return String(r?.chat?.id)===c.group&&(c.destination!=='private'||r.chat.type==='private')&&r.text===fixed[k]&&Number.isSafeInteger(r.message_id)&&r.message_id>0?r.message_id:null;}};
}
export async function ownerNotifications({db,actor,command:c,env,transport,now=Date.now()}){
 if(!assertActor(actor,'owner'))return no(403,'owner_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(c.type==='list'&&exact(c,['type'])){const r=await db.prepare("SELECT event_kind kind,event_id id,status,queued_at FROM bo_provider_outbox ORDER BY queued_at DESC,event_id LIMIT 100").all();return ok({rows:r.results,configured:Boolean(config(env,'order')&&config(env,'chat')),orderConfigured:Boolean(config(env,'order')),chatConfigured:Boolean(config(env,'chat'))});}
  if(c.type==='verify'&&exact(c,['type'])){const order=createTelegramProvider(env,transport,'order'),chat=createTelegramProvider(env,transport,'chat');return ok({orderVerified:Boolean(order&&await order.verify()),chatVerified:Boolean(chat&&await chat.verify()),sent:false});}
  if(c.type!=='dispatch'||!exact(c,['type','kind','id'])||!validId(c.kind,c.id))return no(400,'invalid_notification_command');
  return dispatchCommittedNotification({db,kind:c.kind,id:c.id,env,transport,now});
 }catch{return no(503,'notification_unconfirmed');}
}
// Only called server-side after a confirmed order/chat write or authenticated owner command.
export async function dispatchCommittedNotification({db,kind,id,env,transport,now=Date.now()}){
 const c={kind,id};if(!validId(kind,id))return no(400,'invalid_notification_command');
 try{if(!await releaseActive(db))return no(503,'release_not_active');
  const p=createTelegramProvider(env,transport,c.kind);if(!p)return no(503,'live_telegram_not_configured');
  const read=()=>db.prepare('SELECT status,queued_at FROM bo_provider_outbox WHERE event_kind=? AND event_id=?').bind(c.kind,c.id).first();const old=await read();if(!old)return no(404,'committed_event_required');if(old.status==='sent')return ok({sent:true,replayed:true});if(old.status!=='queued'||now<old.queued_at)return no(409,'notification_requires_reconciliation');
  if(!await p.verify()||!await releaseActive(db))return no(503,'telegram_identity_unconfirmed');
  const claim=await db.prepare("UPDATE bo_provider_outbox SET status='claimed',claimed_at=? WHERE event_kind=? AND event_id=? AND status='queued' AND EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='active' AND archive_verified=1 AND writer_fence_verified=1)").bind(now,c.kind,c.id).run();if(claim.meta?.changes!==1)return no(409,'notification_requires_reconciliation');
  try{if(!await releaseActive(db))throw Error('frozen');const providerId=await p.send(c.kind);if(!providerId)throw Error('unconfirmed');const saved=await db.prepare("UPDATE bo_provider_outbox SET status='sent',provider_id=? WHERE event_kind=? AND event_id=? AND status='claimed'").bind(providerId,c.kind,c.id).run();if(saved.meta?.changes!==1)throw Error('unconfirmed');return ok({sent:true,replayed:false});}catch{try{await db.prepare("UPDATE bo_provider_outbox SET status='uncertain' WHERE event_kind=? AND event_id=? AND status='claimed'").bind(c.kind,c.id).run();}catch{}return no(409,'notification_requires_reconciliation');}

 }catch{return no(503,'notification_unconfirmed');}
}
