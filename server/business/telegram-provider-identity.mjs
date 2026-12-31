// Read-only Telegram provider identity; no transport method for sending.
import {BUSINESS_SCOPE} from './release-gate.mjs';
import {decodeTelegramRuntimeMode} from './telegram-runtime-mode.mjs';
const group=x=>typeof x==='string'&&/^-[1-9]\d{3,19}$/.test(x);
const privateChat=x=>typeof x==='string'&&/^[1-9]\d{3,15}$/.test(x)&&Number.isSafeInteger(Number(x));
const tokenOK=x=>typeof x==='string'&&/^[0-9]{5,20}:[A-Za-z0-9_-]{20,100}$/.test(x);
const botOK=x=>typeof x==='string'&&/^[A-Za-z0-9_]{5,32}bot$/i.test(x)&&!/test|_qa/i.test(x);
export const FULL_PRIVATE_ORDER_MODE='existing-live-bots-order-auto-full-private';
const titleOK=x=>typeof x==='string'&&x.trim().length>0&&x.length<=180&&!/test/i.test(x);
export function telegramConfig(env,kind){
 if(env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||!['order','chat'].includes(kind))return null;
 const mode=decodeTelegramRuntimeMode(env.BUSINESS_TELEGRAM_MODE).mode;
 let token,chat,bot,title,destination='group';
 if(['existing-live-bots','existing-live-bots-order-auto',FULL_PRIVATE_ORDER_MODE].includes(mode)){
  const prefix=kind==='order'?'ORDER':'CHAT';token=env[prefix+'_BOT_TOKEN'];chat=kind==='order'?env.ORDER_CHAT_ID:env.CHAT_GROUP_ID;bot=env['BUSINESS_'+prefix+'_BOT_USERNAME'];title=env['BUSINESS_'+prefix+'_GROUP_TITLE'];if(kind==='order'&&env.BUSINESS_ORDER_DESTINATION_TYPE==='private')destination='private';else if(kind==='order'&&env.BUSINESS_ORDER_DESTINATION_TYPE&&env.BUSINESS_ORDER_DESTINATION_TYPE!=='group')return null;
 }else if(mode==='live-owner-notifications'){token=env.BUSINESS_TELEGRAM_TOKEN;chat=env.BUSINESS_TELEGRAM_GROUP;bot=env.BUSINESS_TELEGRAM_BOT;title=env.BUSINESS_TELEGRAM_TITLE;}
 else return null;
 if(mode===FULL_PRIVATE_ORDER_MODE&&kind==='order'&&destination!=='private')return null;
 if(!tokenOK(token)||!botOK(bot)||(destination==='private'?!privateChat(chat):!group(chat)||!titleOK(title)))return null;
 return {kind,group:chat,bot:bot.toLowerCase(),title,token,destination};
}

export function createTelegramReadOnlyVerifier(env,transport,kind='order'){
 const c=telegramConfig(env,kind);if(!c||typeof transport!=='function')return null;
 const call=async(method,body)=>{
  if(!['getMe','getChat'].includes(method))return {code:'request_blocked'};
  try{
   // Cloudflare Workers before 2026-12-22 reject redirect:error before sending.
   // Manual mode never follows a redirect; all non-200 responses fail closed.
   const r=await transport('https://api.telegram.org/bot'+c.token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4500),redirect:'manual',cache:'no-store'});
   if(r.status===401||r.status===404&&method==='getMe')return {code:'bot_token_rejected'};
   if(r.status===429)return {code:'provider_rate_limited'};
   if(r.status>=500)return {code:'provider_unavailable'};
   if(r.status!==200)return {code:method==='getMe'?'bot_request_rejected':'chat_request_rejected'};
   const j=await r.json();return j.ok===true&&j.result?{result:j.result}:{code:method==='getMe'?'bot_request_rejected':'chat_request_rejected'};
  }catch{return {code:'provider_unavailable'};}
 };
 const diagnose=async()=>{
  const me=await call('getMe',{});if(!me.result)return me.code;
  const bot=me.result;if(bot.is_bot!==true||String(bot.username??'').toLowerCase()!==c.bot)return 'bot_identity_mismatch';
  const lookup=await call('getChat',{chat_id:c.group});if(!lookup.result)return lookup.code;
  const chat=lookup.result;
  return String(chat.id)===c.group&&(c.destination==='private'?chat.type==='private'&&Number.isSafeInteger(bot.id)&&bot.id>0&&String(bot.id)!==c.group:['group','supergroup'].includes(chat.type)&&chat.title===c.title)?'verified':'chat_identity_mismatch';
 };
 return {diagnose,async verify(){return (await diagnose())==='verified';}};
}
