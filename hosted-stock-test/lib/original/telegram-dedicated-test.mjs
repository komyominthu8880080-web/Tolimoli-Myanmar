// Actual provider-shaped adapter, only the dedicated synthetic Pages project.
// No production bot fallback, user-supplied browser tokens/group IDs, buyer data,
// payment approvals, arbitrary commands, or automatic retry on uncertain send.
export const TG_TEST_HOST='https://tolimoli-stock-test-20261222.pages.dev';
const marker='tolimoli-stock-test-20261222-dedicated-v1',businessId='f2613dde-8420-423c-afdb-843c2016b5fa';
const positive=n=>Number.isSafeInteger(n)&&n>0, group=x=>typeof x==='string'&&/^-[1-9]\d{3,15}$/u.test(x);
const token=x=>typeof x==='string'&&/^\d{5,20}:[A-Za-z0-9_-]{20,100}$/u.test(x);
const safeId=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{6,120}$/u.test(x);
const result=(status,code,extra={})=>({ok:status===200,status,code,...extra});
const fixed=Object.freeze({order:'TEST ONLY: new synthetic order available in Tolimoli Test Admin',chat:'TEST ONLY: new synthetic private chat available in Tolimoli Test Admin'});
export function dedicatedTelegramConfig(env){
 if(env?.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==marker||env.STOCK_TEST_DATABASE_ID!==businessId||env.STOCK_TEST_TELEGRAM_MODE!=='separate-test-bot'||env.FIREBASE_DB_URL||env.FIREBASE_DB_SECRET)return null;
 const bot=env.STOCK_TEST_TELEGRAM_BOT,chat=env.STOCK_TEST_TELEGRAM_GROUP,title=env.STOCK_TEST_TELEGRAM_TITLE,secret=env.STOCK_TEST_TELEGRAM_TOKEN;
 // A specifically named Test bot and dedicated test-only group, not an
 // existing service account or ordinary business/customer group.
 if(!token(secret)||!/^tolimoli[a-z0-9_]*test[a-z0-9_]*bot$/iu.test(bot??'')||(chat!==undefined&&chat!==''&&!group(chat))||title!=='TOLIMOLI TEST ONLY')return null;
 return {bot:bot.toLowerCase(),chat:chat||null,title,secret};
}
export function createDedicatedTelegramClient(env,transport){
 const c=dedicatedTelegramConfig(env);
 if(!c||typeof transport!=='function')return null;
 const call=async(method,body)=>{
  try{
   const r=await transport('https://api.telegram.org/bot'+c.secret+'/'+method,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
   if(r.status!==200)return null;
   const j=await r.json();return j?.ok===true?j.result:null;
  }catch{return null;}
 };
 async function verifyBot(){
  const me=await call('getMe',{});
  if(me?.is_bot!==true||String(me.username??'').toLowerCase()!==c.bot||!positive(me.id))return false;
  const webhook=await call('getWebhookInfo',{});
  // Never replace/modify an already configured webhook, including a live one.
  if(!webhook||webhook.url!=='')return false;
  return true;
 }
 async function verify(){
  if(!c.chat||!await verifyBot())return false;
  const chat=await call('getChat',{chat_id:c.chat});
  return String(chat?.id)===c.chat&&['group','supergroup'].includes(chat.type)&&chat.title===c.title;
 }
 return Object.freeze({verify,async discover(){
  if(c.chat||!await verifyBot())return null;
  // Discover only a uniquely titled test group from recent test bot updates;
  // never return user message text, names, or unrelated chat identifiers.
  const updates=await call('getUpdates',{limit:100,timeout:0,allowed_updates:['message']});
  if(!Array.isArray(updates))return null;
  const matches=[...new Set(updates.map(x=>x.message?.chat).filter(x=>x?.title===c.title&&['group','supergroup'].includes(x.type)&&group(String(x.id))).map(x=>String(x.id)))];
  return matches.length===1?matches[0]:null;
 },async send(kind){
  if(!c.chat||!Object.hasOwn(fixed,kind))return null;
  const r=await call('sendMessage',{chat_id:c.chat,text:fixed[kind]});
  return positive(r?.message_id)&&String(r.chat?.id)===c.chat&&r.text===fixed[kind]?r.message_id:null;
 }});
}
// Owner authentication is performed by hostedStock before this function;
// re-check the exact project/database marker and restrict commands again.
export async function runDedicatedTelegramTest({request,env,db,actor,transport=fetch,now=Date.now()}){
 const u=new URL(request.url);
 if(u.origin!==TG_TEST_HOST||u.pathname!=='/qa-telegram-notify'||u.search||request.method!=='POST'||request.headers.get('origin')!==TG_TEST_HOST||request.headers.get('content-type')!=='application/json'||actor?.role!=='owner')return result(403,'owner_telegram_test_required');
 const client=createDedicatedTelegramClient(env,transport);if(!client)return result(503,'separate_telegram_test_configuration_required');
 try{
  const scoped=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();
  if(scoped.results.length!==1||scoped.results[0].marker!==marker)return result(503,'dedicated_test_database_required');
  const raw=await request.text();if(raw.length>400)return result(413,'invalid_telegram_test_command');
  const c=JSON.parse(raw);
  if(c.type==='discover'&&Object.keys(c).length===1){const groupId=await client.discover();return groupId?result(200,'test_group_discovered',{groupId}):result(409,'unique_test_group_not_confirmed');}
  if(c.type==='verify'&&Object.keys(c).length===1)return await client.verify()?result(200,'verified_test_bot_and_group'):result(409,'telegram_test_identity_unconfirmed');
  if(c.type==='events'&&Object.keys(c).length===1){
   const [orders,chats]=await db.batch([
    db.prepare("SELECT id FROM bo_receipts WHERE id LIKE 'QA-%' ORDER BY at_ms DESC LIMIT 5"),
    db.prepare("SELECT id FROM bo_chat_messages WHERE id LIKE 'QA-%' AND sender='user' ORDER BY at_ms DESC LIMIT 5")
   ]);
   return result(200,'synthetic_events',{orders:orders.results.map(x=>x.id).filter(safeId),chats:chats.results.map(x=>x.id).filter(safeId)});
  }
  if(c.type!=='notify'||Object.keys(c).sort().join(',')!=='eventId,eventKind,type'||!['order','chat'].includes(c.eventKind)||!safeId(c.eventId)||!Number.isSafeInteger(now))return result(400,'invalid_telegram_test_command');
  const exists=await db.prepare(c.eventKind==='order'?'SELECT id FROM bo_receipts WHERE id=?':"SELECT id FROM bo_chat_messages WHERE id=? AND sender='user'").bind(c.eventId).first();
  if(!exists)return result(404,'committed_synthetic_event_required');
  await db.prepare("CREATE TABLE IF NOT EXISTS bo_test_telegram_notice(event_kind TEXT NOT NULL CHECK(event_kind IN('order','chat')),event_id TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('claimed','sent','uncertain')),at_ms INTEGER NOT NULL,provider_id INTEGER,PRIMARY KEY(event_kind,event_id))").run();
  const read=()=>db.prepare('SELECT status FROM bo_test_telegram_notice WHERE event_kind=? AND event_id=?').bind(c.eventKind,c.eventId).first();
  const previous=await read();if(previous)return previous.status==='sent'?result(200,'sent',{replayed:true}):result(409,'telegram_notification_requires_reconciliation');
  if(!await client.verify())return result(409,'telegram_test_identity_unconfirmed');
  const claim=await db.prepare("INSERT INTO bo_test_telegram_notice VALUES(?,?,'claimed',?,NULL) ON CONFLICT(event_kind,event_id) DO NOTHING").bind(c.eventKind,c.eventId,now).run();
  if(claim?.meta?.changes!==1){const p=await read();return p?.status==='sent'?result(200,'sent',{replayed:true}):result(409,'telegram_notification_requires_reconciliation');}
  // No second send on transport timeout or unconfirmed provider response.
  try{
   const id=await client.send(c.eventKind);if(!positive(id))throw Error('unconfirmed');
   const receipt=await db.prepare("UPDATE bo_test_telegram_notice SET status='sent',provider_id=? WHERE event_kind=? AND event_id=? AND status='claimed'").bind(id,c.eventKind,c.eventId).run();
   if(receipt?.meta?.changes!==1)throw Error('unconfirmed');
   return result(200,'sent',{replayed:false});
  }catch{
   try{await db.prepare("UPDATE bo_test_telegram_notice SET status='uncertain' WHERE event_kind=? AND event_id=? AND status='claimed'").bind(c.eventKind,c.eventId).run();}catch{}
   return result(409,'telegram_notification_requires_reconciliation');
  }
 }catch{return result(503,'telegram_test_unconfirmed');}
}
