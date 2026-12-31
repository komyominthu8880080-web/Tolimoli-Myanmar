// Isolated production-shaped release candidate. Provision only after cutover approval.
// Native v7 protocol: auth_<milliseconds>_<64 hex>, short encrypted ticket,
// x-m810-action/device/ticket. Unlike legacy PIN HMAC, token is random,
// issued only after authenticated owner lookup, and stored as a hash.
import {ADMIN_ORIGIN} from '../../../client/admin-origin.mjs';
import {readM810Candidate,LIVE_BUSINESS_SCOPE} from './m810-d1-reader.mjs';
const ORIGIN='https://www.tolimolimyanmar.com', PATH='/api/m810-daily';
const PROJECT='tolimoli-myanmar', TTL=300000, SESSION=600000, NATIVE_SHIFT=28800000, PAIR_TTL=120000;
const UID=/^[A-Za-z0-9_-]{1,128}$/, HEX=/^[a-f0-9]{64}$/, TOKEN=/^auth_(\d{13})_[a-f0-9]{64}$/, DEVICE=/^[A-Za-z0-9_-]{43}$/, ORDER=/^ORD-\d{8}-[A-Za-z0-9_-]{1,32}$/;
const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
const b64=b=>btoa(String.fromCharCode(...b)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const response=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const unavailable=()=>response(404,{error:'Unavailable'});
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
export const sessionSchema=[
 `CREATE TABLE bo_m810_sessions(token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, issued INTEGER NOT NULL, expires INTEGER NOT NULL, fleet TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),kind TEXT NOT NULL CHECK(kind IN('browser','native')),CHECK(expires>issued))`,
 `CREATE TABLE bo_m810_pairs(code_hash TEXT PRIMARY KEY, issuer TEXT NOT NULL, uid TEXT NOT NULL, fleet TEXT NOT NULL,expires INTEGER NOT NULL, redeemed INTEGER NOT NULL DEFAULT 0 CHECK(redeemed IN(0,1)))`
];
const fleetList=env=>{const values=(env.M810_DAILY_DEVICE_SHA256||'')+','+(env.M810_DAILY_EXTRA_DEVICE_SHA256||'');const a=values.replace(/,$/,'').split(',');return a.length<=3&&a.every(x=>HEX.test(x))&&new Set(a).size===a.length?a.sort():null;};
function config(env){
 const devices=fleetList(env);
 // Existing D1 business scope and owner identity are authoritative. A new,
 // separately approved mode is mandatory; legacy Firebase standard mode is inert.
 return env.APP_ENV==='production'&&env.BUSINESS_RELEASE_SCOPE===LIVE_BUSINESS_SCOPE&&env.M810_DAILY_ENABLED==='1'&&env.M810_DAILY_MODE==='standard-d1'&&env.FIREBASE_AUTH_PROJECT===PROJECT&&UID.test(env.BUSINESS_OWNER_UID||'')&&/^[A-Za-z0-9_-]{30,100}$/.test(env.FIREBASE_WEB_API_KEY||'')&&HEX.test(env.M810_DAILY_LINK_KEY||'')&&devices&&env.TLM_BUSINESS_DB?.prepare?devices:null;
}
async function ownerFromFirebase(request,env,transport,now){
 const m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('authorization')||'');
 if(!m||m[1].length>12000)return null;
 const jwt=m[1];let c;
 try{c=JSON.parse(dec.decode(unb64(jwt.split('.')[1])));}catch{return null;}
 const t=Math.floor(now/1000);
 // Decoded routing claims can only reject. Account lookup authenticates JWT.
 if(c.firebase?.sign_in_provider!=='password'||c.aud!==PROJECT||c.iss!=='https://securetoken.google.com/'+PROJECT||c.sub!==env.BUSINESS_OWNER_UID||!Number.isInteger(c.exp)||!Number.isInteger(c.iat)||!Number.isInteger(c.auth_time)||c.exp<=t||c.iat>t+60||c.auth_time>t+60||t-c.auth_time>3600)return null;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',env.FIREBASE_WEB_API_KEY);
 const r=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:jwt}),signal:AbortSignal.timeout(4500)});
 if(r.status!==200)return null;
 const result=await r.json(), user=Array.isArray(result.users)&&result.users.length===1?result.users[0]:null;
 if(!user||user.localId!==c.sub||user.disabled===true||(user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>c.auth_time)))return null;
 return c.sub;
}
const sameOrigin=r=>r.headers.get('origin')===new URL(r.url).origin&&(!r.headers.has('sec-fetch-site')||r.headers.get('sec-fetch-site')==='same-origin');
// Some runtimes expose an empty browser POST as a stream and omit Origin
// under a no-referrer policy. The actual client now uses an explicit
// same-origin JSON control envelope; never accept a null/foreign Origin.
// Legacy truly empty requests remain valid, but streamed bodies must be
// exactly two literal bytes and may contain no credentials or other fields.
const empty=async r=>{
 if(r.headers.has('transfer-encoding'))return false;
 const length=r.headers.get('content-length');
 if(r.body===null)return length===null||length==='0';
 if(r.headers.get('content-type')!=='application/json'||(length!==null&&length!=='2'))return false;
 const reader=r.body.getReader();let bytes=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(bytes.length+value.length>2){await reader.cancel();return false;}bytes.push(...value);}return bytes.length===2&&bytes[0]===123&&bytes[1]===125;}catch{return false;}
};
async function scopeOK(db){let row=await db.prepare('SELECT count(*) n, min(marker) marker FROM bo_scope').first();return row?.n===1&&row.marker===LIVE_BUSINESS_SCOPE;}
async function session(db,token,uid,fleet,now){
 const m=TOKEN.exec(token||'');if(!m)return null;
 const issued=Number(m[1]);if(issued>now||now-issued>=NATIVE_SHIFT)return null;
 const tokenHash=await hash(token);
 const row=await db.prepare('SELECT uid,issued,expires,fleet,revoked,kind FROM bo_m810_sessions WHERE token_hash=?').bind(tokenHash).first();
 if(!row||!['browser','native'].includes(row.kind)||row.uid!==uid||row.issued!==issued||row.expires<=now||row.expires!==issued+(row.kind==='native'?NATIVE_SHIFT:SESSION)||row.revoked!==0||!equal(row.fleet,fleet))return null;
 return {tokenHash,expires:row.expires,uid:row.uid,kind:row.kind};
}
async function ticketKey(env,usage){return crypto.subtle.importKey('raw',bytes(env.M810_DAILY_LINK_KEY),'AES-GCM',false,[usage]);}
const aad=(s,fleet)=>enc.encode('tolimoli-m810-production-v2:'+s.uid+':'+fleet);
async function seal(id,s,fleet,env,now){const iv=crypto.getRandomValues(new Uint8Array(12)), payload=enc.encode(JSON.stringify([id,Math.min(now+TTL,s.expires),s.tokenHash]));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(s,fleet)},await ticketKey(env,'encrypt'),payload));return b64(new Uint8Array([...iv,...c]));}
async function open(ticket,s,fleet,env,now){try{if(!/^[A-Za-z0-9_-]{56,234}$/.test(ticket||''))return null;const b=unb64(ticket);if(b64(b)!==ticket)return null;const v=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:aad(s,fleet)},await ticketKey(env,'decrypt'),b.subarray(12))));if(!Array.isArray(v)||v.length!==3||!ORDER.test(v[0])||!Number.isSafeInteger(v[1])||v[1]<=now||v[1]>now+TTL||v[1]>s.expires||!HEX.test(v[2]))return null;return {id:v[0],issuer:v[2]};}catch{return null;}}
export async function productionM810({request,env},{transport=fetch,clock=Date.now}={}){
 const u=new URL(request.url), devices=config(env), now=clock();
 const admin=u.origin===ADMIN_ORIGIN, action=request.headers.get('x-m810-action')||'available';
 if((u.origin!==ORIGIN&&!admin)||u.pathname!==PATH||u.search||!devices||!Number.isSafeInteger(now))return unavailable();
 // The new host can issue browser-only credentials, never receive a native read
 // or redeem device pairing. Both routes use the exact existing business Owner.
 if(admin&&!['available','issue','prepare','pair','revoke'].includes(action))return unavailable();
 const db=env.TLM_BUSINESS_DB;
 try{
  if(!await scopeOK(db))return unavailable();
  const fleet=await hash(devices.join(','));
  if(action==='available'&&request.method==='GET')return response(200,{available:true});
  if(action==='issue'&&request.method==='POST'){
   if(!sameOrigin(request)||!await empty(request))return unavailable();
   const uid=await ownerFromFirebase(request,env,transport,now);if(!uid)return response(401,{error:'Sign in again'});
   const issued=clock();if(issued<now||issued-now>10000)return unavailable();
   const token='auth_'+issued+'_'+hex(crypto.getRandomValues(new Uint8Array(32)));
   await db.prepare('INSERT INTO bo_m810_sessions(token_hash,uid,issued,expires,fleet,revoked,kind) VALUES(?,?,?,?,?,0,?)').bind(await hash(token),uid,issued,issued+SESSION,fleet,'browser').run();
   return response(200,{token,expires:issued+SESSION});
  }
  if(!((action==='prepare'&&request.method==='POST')||(action==='read'&&request.method==='GET')||(['revoke','pair'].includes(action)&&request.method==='POST')))return unavailable();
  const token=request.headers.get('x-admin-token'), s=await session(db,token,env.BUSINESS_OWNER_UID,fleet,now);if(!s)return unavailable();
  if(action==='revoke'){
   if(!sameOrigin(request)||!await empty(request))return unavailable();
   await db.prepare('UPDATE bo_m810_sessions SET revoked=1 WHERE token_hash=? AND uid=?').bind(s.tokenHash,s.uid).run();return response(200,{revoked:true});
  }
  if(action==='pair'){
   if(s.kind!=='browser'||!sameOrigin(request)||!await empty(request))return unavailable();
   const pairingCode='M810-'+hex(crypto.getRandomValues(new Uint8Array(16)));
   await db.prepare('INSERT INTO bo_m810_pairs(code_hash,issuer,uid,fleet,expires,redeemed) VALUES(?,?,?,?,?,0)').bind(await hash(pairingCode),s.tokenHash,s.uid,fleet,Math.min(now+PAIR_TTL,s.expires)).run();
   return response(200,{pairingCode,expires:Math.min(now+PAIR_TTL,s.expires)});
  }
  if(action==='prepare'){
   if(s.kind!=='browser')return unavailable();
   if(!sameOrigin(request)||!await empty(request)||!ORDER.test(request.headers.get('x-m810-order')||''))return unavailable();
   const ticket=await seal(request.headers.get('x-m810-order'),s,fleet,env,now);return response(200,{ticket});
  }
  if(s.kind!=='native')return unavailable();
  const device=request.headers.get('x-m810-device');if(!DEVICE.test(device||''))return unavailable();
  const digest=await hash(device);if(!devices.map(d=>equal(d,digest)).some(Boolean))return unavailable();
  const opened=await open(request.headers.get('x-m810-ticket'),s,fleet,env,clock());if(!opened)return unavailable();
  const issuerActive=async()=>{const q=await db.prepare('SELECT uid,expires,fleet,revoked,kind FROM bo_m810_sessions WHERE token_hash=?').bind(opened.issuer).first();return q?.uid===s.uid&&q.kind==='browser'&&q.revoked===0&&q.expires>clock()&&equal(q.fleet,fleet);};
  if(!await issuerActive())return unavailable();
  const id=opened.id;
  const r=await readM810Candidate({db,actor:{scope:LIVE_BUSINESS_SCOPE,role:'owner',uid:s.uid,sessionVerified:true,deviceVerified:true},orderId:id});
  // Check authorization again after database read; revoked sessions cannot receive results.
  if(!await session(db,token,env.BUSINESS_OWNER_UID,fleet,clock())||!await scopeOK(db)||!await issuerActive())return unavailable();
  return r.ok?response(200,{order:r.order}):response(r.status,{error:r.status===422?'Order not printable':'Unavailable'});
 }catch{return response(503,{error:'Temporarily unavailable'});}
}

// Native v7 submits a text PIN to /api/admin-auth. In the new runtime this
// endpoint accepts ONLY an owner-issued, single-use random pairing code.
// Tokens are scoped to M810 only and cannot authenticate any legacy writer.
export async function nativeM810Pair({request,env},{clock=Date.now}={}){
 const u=new URL(request.url),devices=config(env),now=clock();
 if(u.origin!==ORIGIN||u.pathname!=='/api/admin-auth'||u.search||request.method!=='POST'||!devices||request.headers.get('content-type')!=='application/json')return unavailable();
 const db=env.TLM_BUSINESS_DB;
 try{
  if(!await scopeOK(db))return unavailable();
  const declared=request.headers.get('content-length');if(declared!==null&&(!/^\d{1,3}$/.test(declared)||Number(declared)>128))return unavailable();
  const reader=request.body?.getReader();if(!reader)return unavailable();
  let raw='',size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>128){await reader.cancel();return unavailable();}raw+=new TextDecoder().decode(value);}
  const input=JSON.parse(raw);if(!input||Object.keys(input).length!==1||typeof input.pin!=='string'||!/^M810-[a-f0-9]{32}$/.test(input.pin))return unavailable();
  const fleet=await hash(devices.join(','));
  // Atomic conditional claim: parallel resubmissions cannot both succeed.
  const row=await db.prepare(`UPDATE bo_m810_pairs SET redeemed=1 WHERE code_hash=? AND uid=? AND fleet=? AND expires>? AND redeemed=0 AND EXISTS(SELECT 1 FROM bo_m810_sessions s WHERE s.token_hash=bo_m810_pairs.issuer AND s.uid=bo_m810_pairs.uid AND s.fleet=bo_m810_pairs.fleet AND s.kind='browser' AND s.revoked=0 AND s.expires>?) RETURNING uid`).bind(await hash(input.pin),env.BUSINESS_OWNER_UID,fleet,now,now).first();
  if(row?.uid!==env.BUSINESS_OWNER_UID)return unavailable();
  const issued=clock();if(issued<now||issued-now>10000)return unavailable();
  const token='auth_'+issued+'_'+hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare('INSERT INTO bo_m810_sessions(token_hash,uid,issued,expires,fleet,revoked,kind) VALUES(?,?,?,?,?,0,?)').bind(await hash(token),row.uid,issued,issued+NATIVE_SHIFT,fleet,'native').run();
  return response(200,{success:true,token});
 }catch{return response(503,{error:'Temporarily unavailable'});}
}
