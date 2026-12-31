// Only explicit owner actions create a short-lived browser session and handoff.
// No customer/receipt contents in the app URL, no persistent token storage,
// no automatic printing, no native order read from the Admin web origin.
import {isAdminOrigin,SHOP_ORIGIN} from './admin-origin.mjs';
const API='/api/m810-daily';
const ORDER=/^ORD-\d{8}-[A-Za-z0-9_-]{1,32}$/;
const SESSION=/^auth_\d{13}_[a-f0-9]{64}$/;
const TICKET=/^[A-Za-z0-9_-]{56,234}$/;
const PAIR=/^M810-[a-f0-9]{32}$/;
const PKG='mm.tolimoli.printtest.adminlivepilot';
export function appIntent(ticket){
 if(!TICKET.test(ticket||''))return '';
 return 'intent://www.tolimolimyanmar.com/m810-print/#'+ticket+'#Intent;scheme=https;package='+PKG+';S.browser_fallback_url='+encodeURIComponent(SHOP_ORIGIN+'/m810-print/')+';end';
}
export function mountM810AdminLink({target=window,doc=document,panel,orderId,freshWaybill,getIdToken,isCurrent=()=>true,transport=fetch,clock=Date.now,confirm=target.confirm?.bind(target)}){
 if(!panel||!isAdminOrigin(target.location.origin)||!/Android/i.test(target.navigator?.userAgent||'')||!ORDER.test(orderId))return null;
 const add=(tag,text)=>{const el=doc.createElement(tag);if(text)el.textContent=text;panel.append(el);return el;};
 const label=add('p','M810 · Android တိုက်ရိုက် Waybill');
 const prepare=add('button','M810 ဖြင့်ထုတ်မည်'),pair=add('button','M810 App အသစ် ချိတ်ဆက်မည်');
 prepare.type=pair.type='button';
 const status=add('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const link=add('a','M810 App ဖွင့်မည်');link.hidden=true;link.rel='noreferrer noopener';
 const code=add('p');code.hidden=true;code.style.overflowWrap='anywhere';
 let busy=false,session=null,expiry=0,owner=null,timer=null;
 const clear=()=>{link.hidden=true;link.removeAttribute('href');code.hidden=true;code.textContent='';if(timer!==null){target.clearTimeout(timer);timer=null;}};
 const expireAt=at=>{timer=target.setTimeout(clear,Math.max(0,at-clock()));};
 const call=async(method,headers)=>{const r=await transport(API,{method,headers,redirect:'error',cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('M810-'+r.status);return r.json();};
 const active=async t=>panel.isConnected&&isCurrent()&&(await getIdToken())===t;
 const getSession=async t=>{
  if(owner===t&&session&&expiry>clock()+5000)return session;
  const res=await call('POST',{'x-m810-action':'issue',Authorization:'Bearer '+t});
  if(!SESSION.test(res.token||'')||!Number.isSafeInteger(res.expires)||res.expires<=clock()||res.expires>clock()+600000)throw Error('M810-session');
  if(!await active(t))throw Error('M810-order-changed');
  owner=t;session=res.token;expiry=res.expires;return session;
 };
 const run=async action=>{
  if(busy||!panel.isConnected)return;busy=true;prepare.disabled=pair.disabled=true;clear();
  try{
   const t=await getIdToken();if(!t||!await active(t))return;
   if(!await confirm(action==='pair'?'M810 App အတွက် တစ်ကြိမ်သုံး ချိတ်ဆက်ကုဒ် ထုတ်မည်လား?':'Waybill အချက်အလက် စစ်ပြီး M810 App ဆီပို့မည်လား?'))return;
   if(!await active(t)||(await freshWaybill()).token!==t)throw Error('M810-order-changed');
   const availability=await call('GET',{'x-m810-action':'available'});if(availability.available!==true)throw Error('M810-disabled');
   const token=await getSession(t);
   if(!await active(t))throw Error('M810-order-changed');
   const result=await call('POST',{'x-m810-action':action,'x-admin-token':token,...(action==='prepare'?{'x-m810-order':orderId}:{})});
   if(!await active(t))throw Error('M810-order-changed');
   if(action==='pair'){
    if(!PAIR.test(result.pairingCode||'')||!Number.isSafeInteger(result.expires)||result.expires<=clock()||result.expires>Math.min(clock()+120000,expiry))throw Error('M810-pair');
    code.hidden=false;code.textContent=result.pairingCode;status.textContent='M810 App တွင် တစ်ကြိမ်သုံး code ကိုထည့်ပါ။ ပြီးလျှင် M810 ဖြင့်ထုတ်မည် ကိုနှိပ်ပါ။';expireAt(result.expires);
   }else{
    const intent=appIntent(result.ticket);if(!intent)throw Error('M810-ticket');
    const standalone=target.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
    const href=standalone?intent:SHOP_ORIGIN+'/m810-print/#'+result.ticket;
    link.href=href;link.hidden=false;status.textContent='M810 App ဖွင့်ပြီး Waybill ကိုစစ်ပါ။ အလိုအလျောက် စာရွက်မထွက်ပါ။';expireAt(Math.min(clock()+240000,expiry));
   }
  }catch{session=null;owner=null;expiry=0;clear();status.textContent='M810 ချိတ်ဆက်မှု မရသေးပါ။ Owner session၊ စက်ချိတ်ဆက်မှုကို ပြန်စစ်ပါ။ Waybill PNG / Share ကို ဆက်သုံးနိုင်ပါသည်။';}
  finally{busy=false;prepare.disabled=pair.disabled=false;}
 };
 prepare.onclick=()=>run('prepare');pair.onclick=()=>run('pair');
 return {prepare,pair,link,code,status,clear};
}
