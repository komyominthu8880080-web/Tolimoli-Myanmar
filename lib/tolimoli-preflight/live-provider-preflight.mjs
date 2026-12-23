// Offline narrow preflight candidate. This endpoint deliberately does not
// open a D1 connection, change Firebase, issue notifications or activate
// the business release. Only the already approved exact owner can verify.
import {createTelegramReadOnlyVerifier} from './telegram-provider-identity.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from './release-gate.mjs';
const PROJECT='tolimoli-myanmar',UID=/^[A-Za-z0-9_-]{1,128}$/,KEY=/^[A-Za-z0-9_-]{30,100}$/;
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const answer=(status,body)=>Response.json(body,{status,headers});
const fail=(status,code)=>answer(status,{ok:false,code});
async function confirmedOwner(request,env,transport,now){
 const m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('authorization')||'');
 if(!m||m[1].length>12000)return false;
 let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return false;}
 const t=Math.floor(now/1000);
 if(c.aud!==PROJECT||c.iss!=='https://securetoken.google.com/'+PROJECT||c.sub!==env.BUSINESS_OWNER_UID||!Number.isInteger(c.exp)||!Number.isInteger(c.iat)||!Number.isInteger(c.auth_time)||c.exp<=t||c.iat>t+60||c.auth_time>t+60||t-c.auth_time>3600)return false;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',env.FIREBASE_WEB_API_KEY);
 try{const r=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:m[1]}),signal:AbortSignal.timeout(4500)});if(r.status!==200)return false;const x=await r.json(),a=x.users?.length===1?x.users[0]:null;return !!a&&a.localId===c.sub&&a.disabled!==true&&(a.validSince==null||(Number.isFinite(Number(a.validSince))&&Number(a.validSince)<=c.auth_time));}catch{return false;}
}
export async function liveProviderPreflight({request,env},{transport=fetch,clock=Date.now}={}){
 const u=new URL(request.url);
 if(u.origin!==BUSINESS_ORIGIN||u.pathname!=='/api/tolimoli-owner-preflight'||u.search||request.method!=='POST'||request.headers.get('origin')!==BUSINESS_ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||env.BUSINESS_PREFLIGHT_ENABLED!=='1'||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.FIREBASE_AUTH_PROJECT!==PROJECT||!UID.test(env.BUSINESS_OWNER_UID||'')||!KEY.test(env.FIREBASE_WEB_API_KEY||''))return fail(404,'unavailable');
 // Tiny fixed request; no data or route commands accepted.
 if(request.headers.get('content-type')!=='application/json')return fail(400,'invalid_request');
 const reader=request.body?.getReader();if(!reader)return fail(400,'invalid_request');let length=0,s='';try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>16){await reader.cancel();return fail(400,'invalid_request');}s+=new TextDecoder().decode(value);}if(s.trim()!=='{}')return fail(400,'invalid_request');}catch{return fail(400,'invalid_request');}
 if(!await confirmedOwner(request,env,transport,clock()))return fail(403,'owner_required');
 const order=createTelegramReadOnlyVerifier(env,transport,'order'),chat=createTelegramReadOnlyVerifier(env,transport,'chat');
 // Read-only provider API; fixed diagnostic codes only, no secrets or IDs.
 const [orderStatus,chatStatus]=await Promise.all([order?.diagnose()??'configuration_invalid',chat?.diagnose()??'configuration_invalid']);
 return answer(200,{ok:true,ownerVerified:true,orderVerified:orderStatus==='verified',chatVerified:chatStatus==='verified',orderStatus,chatStatus,sent:false});
}
