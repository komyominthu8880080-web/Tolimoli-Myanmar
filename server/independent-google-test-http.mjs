// Read-only TEST adapter. No D1 handle, seed, member, order, payment, or production route.
import {googleShopperAuthority} from './independent-google-test-pin.mjs';
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',SCOPE='tolimoli-business-rehearsal-v1',DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2';
const PROJECT='tolimoli-shopper-auth-qa24',NUMBER='863659181413',DOMAIN=PROJECT+'.firebaseapp.com',APP='1:'+NUMBER+':web:002acb696520ac33de8d8c',KEY='AIzaSyDQbnzI9okYnXfUvcmRfM-F4pw1lGbQfPU';
const EMAIL_HASH='e3863eb2a89c02b9124af97d4340cf96fa63fdd9270f83c3d6dd9bc3c319f1d9',OLD_UID_HASH='d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c',PIN='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc';
// The exact released production candidate pure pin validator is reused in this
// isolated adapter with literal fixture configuration, NOT caller env/bindings.
// This is validation of shape/fingerprint only; no production route or data call.
const pinInput=Object.freeze({APP_ENV:'production',FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',FIREBASE_WEB_API_KEY:'disabled-placeholder-no-key',BUSINESS_GOOGLE_BUYER_ENABLED:'1',BUSINESS_GOOGLE_ACCOUNT_POLICY:'separate-project-unbound-v1',GOOGLE_SHOPPER_AUTH_PROJECT:PROJECT,GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER:NUMBER,GOOGLE_SHOPPER_AUTH_DOMAIN:DOMAIN,GOOGLE_SHOPPER_AUTH_APP_ID:APP,GOOGLE_SHOPPER_AUTH_WEB_API_KEY:KEY,GOOGLE_SHOPPER_AUTH_CONFIG_SHA256:PIN});
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const no=(status=404,code='test_only_unavailable')=>result(status,{ok:false,code});
const result=(status,v)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
async function emptyJson(r){
 if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)return false;
 const reader=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let n=0,text='';
 for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>128){await reader.cancel();return false;}text+=dec.decode(x.value,{stream:true});}
 const data=JSON.parse(text+dec.decode());return data&&typeof data==='object'&&!Array.isArray(data)&&Object.keys(data).length===0;
}
async function verify(request,authority,{transport=fetch,clock=Date.now,designatedEmailHash=EMAIL_HASH}={}){
 const m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('authorization')||'');
 if(!m||m[1].length>12000)return false;
 let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return false;}
 const now=Math.floor(clock()/1000),project=authority.config.projectId;
 const subject=c.firebase?.identities?.['google.com'];
 // Decoded claims reject only. Account lookup, made with the approved separate
 // authority key, authenticates the actual token before any positive result.
 if(c.aud!==project||c.iss!=='https://securetoken.google.com/'+project||c.firebase?.sign_in_provider!=='google.com'||c.firebase?.tenant!=null||
    typeof c.sub!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(c.sub)||c.sub.startsWith('guest_')||c.sub.startsWith('google_')||
    !Number.isSafeInteger(c.exp)||!Number.isSafeInteger(c.iat)||!Number.isSafeInteger(c.auth_time)||c.exp<=now||c.iat>now+60||c.auth_time>now+60||now-c.auth_time>3600||
    c.email_verified!==true||typeof c.email!=='string'||c.email.length>320||!c.email.includes('@')||
    await sha(c.email.trim().toLowerCase())!==designatedEmailHash||await sha(c.sub)===OLD_UID_HASH||
    !Array.isArray(subject)||subject.length!==1||typeof subject[0]!=='string'||!/^[0-9]{1,128}$/.test(subject[0]))return false;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',authority.config.apiKey);
 const r=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:m[1]}),signal:AbortSignal.timeout(4500)});
 if(r.status!==200)return false;
 const data=await r.json(),user=Array.isArray(data.users)&&data.users.length===1?data.users[0]:null;
 if(!user||user.localId!==c.sub||user.disabled===true||user.emailVerified!==true||user.email!==c.email||
    await sha(user.email.trim().toLowerCase())!==designatedEmailHash||
    (user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>c.auth_time))||
    !Array.isArray(user.providerUserInfo)||user.providerUserInfo.length!==1||user.providerUserInfo[0]?.providerId!=='google.com'||user.providerUserInfo[0]?.rawId!==subject[0])return false;
 // Exact candidate namespaced UID algorithm, evaluated only in memory. No
 // user ID, provider subject, email, hash, token or business UID is returned.
 const uid='google_'+await sha(project+':google.com:'+subject[0]);
 const old='google_'+await sha('tolimoli-myanmar-test:google.com:'+subject[0]);
 const prod='google_'+await sha('tolimoli-myanmar:google.com:'+subject[0]);
 return uid!==old&&uid!==prod?uid:null;
}
export async function independentGoogleTestHttp({request,env},options={}){
 const u=new URL(request.url);
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||
    env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||!['/api/independent-google-test/config','/api/independent-google-test/identity'].includes(u.pathname))return no();
 try{
  if(!await emptyJson(request))return no(400,'invalid_request');
  const authority=await googleShopperAuthority(pinInput);
  if(!authority)return no(503,'test_unconfirmed');
  if(u.pathname.endsWith('/config')){
   if(request.headers.has('authorization'))return no(400,'invalid_request');
   return result(200,{ok:true,testOnly:true,config:authority.config,fingerprint:authority.fingerprint});
  }
  // Only direct synthetic unit invocations may replace the designated hash
  // alongside a mock transport. The Pages wrapper passes no options at all.
  const designatedEmailHash=typeof options.transport==='function'&&/^[a-f0-9]{64}$/.test(options.designatedEmailHash||'')?options.designatedEmailHash:EMAIL_HASH;
  return await verify(request,authority,{...options,designatedEmailHash})?result(200,{ok:true,testOnly:true,providerVerified:true,separateAuthority:true,designatedAccountVerified:true,distinctFirebaseUid:true,isolatedBusinessUid:true,noBusinessDataAccess:true}):no(401,'test_google_identity_required');
 }catch{return no(503,'test_unconfirmed');}
}

// Internal shopper boundary for the new isolated private-chat TEST only.
// No raw UID, email, provider subject or Firebase token escapes this module.
export async function independentShopperActor({request,env},options={}){
 const u=new URL(request.url);
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||
    env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||
    !['/api/independent-shop-test/identity','/api/independent-shop-test/read','/api/independent-shop-test/send'].includes(u.pathname))return null;
 const authority=await googleShopperAuthority(pinInput);if(!authority)return null;
 const designatedEmailHash=typeof options.transport==='function'&&/^[a-f0-9]{64}$/.test(options.designatedEmailHash||'')?options.designatedEmailHash:EMAIL_HASH;
 const uid=await verify(request,authority,{...options,designatedEmailHash});
 return uid?Object.freeze({role:'shopper',verified:true,binding:await sha('qa-independent-private-chat-v1:'+uid)}):null;
}
