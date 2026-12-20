import { LIVE, projectPrintable } from './m810-live-pilot.mjs';

const DB = 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
const BASE = '/api/m810-daily';
const ORDER = /^ORD-\d{8}-[0-9A-Za-z_-]{1,32}$/u;
const TOKEN = /^auth_\d{13}_[a-f0-9]{64}$/u;
const DEVICE = /^[A-Za-z0-9_-]{43}$/u;
const HEX32 = /^[a-f0-9]{64}$/u;
const TICKET = /^[A-Za-z0-9_-]{56,234}$/u;
const ACTIVE = /^(?:အော်ဒါလက်ခံရရှိ \(Pending\)|Pending|ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး|ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး|ငွေစာရင်းရှင်းပြီး(?: \(COD Settled\))?|COD Settled|Delivered)$/iu;
const TTL = 5 * 60_000;
const MAX_SHIFT = 10 * 60 * 60_000;
const utf = new TextEncoder();
const decode = new TextDecoder('utf-8', { fatal:true });
const standardAAD = utf.encode('tolimoli-m810-standard-v1');
const trialAAD = utf.encode('tolimoli-m810-daily-v1');
const MAX_ADMIN_SESSION = 8 * 60 * 60_000;
const CLOCK_SKEW = 60_000;
const aadFor = env => env.M810_DAILY_MODE==='standard'?standardAAD:trialAAD;
const headers = {'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const out = (status, payload) => Response.json(payload, {status, headers});
const unavailable = () => out(404, {error:'Unavailable'});
const bytes = hex => Uint8Array.from(hex.match(/../gu), v => Number.parseInt(v,16));
const b64 = b => btoa(String.fromCharCode(...b)).replace(/=/gu,'').replace(/\+/gu,'-').replace(/\//gu,'_');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/gu,'+').replace(/_/gu,'/')), c => c.charCodeAt(0));
const keyFor = (hex, use) => crypto.subtle.importKey('raw',bytes(hex),'AES-GCM',false,[use]);
async function seal(id, expires, env, scope) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = utf.encode(JSON.stringify([id,expires,scope]));
  const value = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aadFor(env)},await keyFor(env.M810_DAILY_LINK_KEY,'encrypt'),data));
  return b64(new Uint8Array([...iv,...value]));
}
async function open(ticket, env, now, scope) {
  if(!TICKET.test(ticket||'')) return null;
  try {
    const b=unb64(ticket);
    if(b64(b)!==ticket) return null;
    const payload=JSON.parse(decode.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:aadFor(env)},await keyFor(env.M810_DAILY_LINK_KEY,'decrypt'),b.subarray(12))));
    if(!Array.isArray(payload)||payload.length!==3) return null;
    const [id,expires,deviceScope]=payload;
    if(typeof id!=='string'||!ORDER.test(id)||!Number.isSafeInteger(expires)||expires<=now||expires>now+TTL||
      deviceScope!==scope) return null;
    return {id,expires};
  } catch { return null; }
}
function enrolledDevices(env, standard) {
  const primary=env.M810_DAILY_DEVICE_SHA256;
  if(typeof primary!=='string'||!HEX32.test(primary)) return null;
  const additional=standard?env.M810_DAILY_EXTRA_DEVICE_SHA256:'';
  if(additional===''||additional===undefined) return [primary];
  if(typeof additional!=='string'||additional.length>129) return null;
  const values=[primary,...additional.split(',')];
  if(values.length>3||values.some(value=>!HEX32.test(value))||new Set(values).size!==values.length) return null;
  return values.sort();
}

async function deviceEnrollmentScope(values) {
  if(values.length===1) return values[0];
  const hash=await crypto.subtle.digest('SHA-256',utf.encode('m810-standard-fleet-v1:'+values.join(',')));
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}

async function sameDevice(value, devices) {
  if(!DEVICE.test(value||'')) return false;
  const proof=new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(value)));
  let matched=0;
  for(const expected of devices) {
    const b=bytes(expected);
    let diff=0; for(let i=0;i<proof.length;i++) diff|=proof[i]^b[i];
    matched|=Number(diff===0);
  }
  return matched===1;
}

export async function dailyRead({request,env},{verifyAdmin,fetcher=fetch,now=Date.now}) {
  const u=new URL(request.url);
  const modeConfig=env.M810_DAILY_MODE || 'trial';
  if(modeConfig!=='standard'&&modeConfig!=='trial')return unavailable();
  const standard=modeConfig==='standard';
  const devices=enrolledDevices(env,standard);
  const until=standard?Infinity:Date.parse(env.M810_DAILY_EXPIRES_AT||'');
  const left=until-now();
  if (u.origin!==LIVE||u.pathname!==BASE||u.search||env.M810_DAILY_ENABLED!=='1'||
      (!standard&&(!Number.isFinite(left)||left<=0||left>MAX_SHIFT))||!HEX32.test(env.M810_DAILY_LINK_KEY||'')||
      !devices||env.M810_DAILY_DB_URL!==DB||
      (env.FIREBASE_DB_URL && env.FIREBASE_DB_URL!==DB)||typeof env.FIREBASE_DB_SECRET!=='string'||!env.FIREBASE_DB_SECRET) return unavailable();

  const mode=request.headers.get('x-m810-action');
  if((mode==='available'||mode===null)&&request.method==='GET') return out(200,{available:true});
  if(!(mode==='prepare'&&request.method==='POST')&&!(mode==='read'&&request.method==='GET')) return unavailable();
  const admin=request.headers.get('x-admin-token');
  if(!TOKEN.test(admin||'')) return unavailable();
  const issued=Number(admin.split('_')[1]);
  const age=now()-issued;
  if(standard&&(age< -CLOCK_SKEW||age>=MAX_ADMIN_SESSION))return mode==='prepare'?out(401,{error:'Sign in again'}):unavailable();
  try {
    let id, link;
    const scope=await deviceEnrollmentScope(devices);
    if(mode==='prepare'){
      const browserSite=request.headers.get('sec-fetch-site');
      if(request.headers.get('origin')!==LIVE||(browserSite!==null&&browserSite!=='same-origin')) return unavailable();
      id=request.headers.get('x-m810-order');
      // Workers can expose an empty stream for a bodyless browser POST.
      // No payload is used or forwarded. Reject requests declaring a body.
      const length=request.headers.get('content-length');
      if(!ORDER.test(id||'')||(length!==null&&length!=='0')||request.headers.has('transfer-encoding')) return unavailable();
    } else {
      if(!await sameDevice(request.headers.get('x-m810-device'),devices)) return unavailable();
      link=await open(request.headers.get('x-m810-ticket'),env,now(),scope);
      if(!link) return unavailable();
      id=link.id;
    }
    const get=async path=>{
      const target=new URL(path,DB);
      target.searchParams.set('auth',env.FIREBASE_DB_SECRET);
      const resp=await fetcher(target,{method:'GET',redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(7000)});
      if(!resp.ok) throw new Error('Upstream unavailable');
      return resp.json();
    };
    const pin=await get('/shop_admin_pin.json');
    const fallback=String(env.ADMIN_SECRET_PIN||env.ADMIN_PIN||'').trim();
    const current=pin&&String(pin).trim().length>=4?String(pin).trim():fallback;
    if(now()>=until||(standard&&now()-issued>=MAX_ADMIN_SESSION)) return unavailable();
    if(!current||!await verifyAdmin(admin,current)) return mode==='prepare'?out(401,{error:'Sign in again'}):unavailable();
    if(mode==='prepare'){
      const expires=Math.min(now()+TTL,until);
      const ticket=await seal(id,expires,env,scope);
      if(!TICKET.test(ticket)||now()>=expires) return unavailable();
      return out(200,{ticket});
    }
    if(now()>=link.expires) return unavailable();
    const raw=await get('/shop_orders/'+encodeURIComponent(id)+'.json');
    if(now()>=link.expires||now()>=until||(standard&&now()-issued>=MAX_ADMIN_SESSION)) return unavailable();
    const order=projectPrintable(raw,id);
    if(!order||!ACTIVE.test(order.status)) return out(422,{error:'Order not printable'});
    return out(200,{order});
  } catch { return out(503,{error:'Temporarily unavailable'}); }
}
