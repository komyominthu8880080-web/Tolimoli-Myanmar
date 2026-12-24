// QA-only authenticated route. Exact approved rehearsal origin, scope,
// binding and known Test accounts. No generic customer signups or real prizes.
import {BUSINESS_ORIGIN as ORIGIN,BUSINESS_SCOPE as SCOPE,releaseActive} from './release-gate.mjs';
import {googleShopHttp} from './google-shop-test-http.mjs';
import {WHEEL_SCOPE,boundedQaWheel} from './lucky-wheel-test-ledger.mjs';
const PROJECT='tolimoli-myanmar-test',DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2',apiKey='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',ownerUid='bckZYAKHSOce2BCK4qVSvYxILhm1';
const result=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const no=(status=404,code='qa_wheel_unavailable')=>result(status,{ok:false,code,testOnly:true,simulation:true});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const shot=s=>Array.from(new Uint8Array(s),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>shot(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const routes=Object.freeze({
 status:['shopper','status',[]],history:['shopper','history',[]],draw:['shopper','draw',[]],redeem:['shopper','redeem',['grantId','operationId','subtotal','deliveryFee','vip','otherCoupon']],
 'owner-status':['owner','owner_status',[]], 'owner-config':['owner','owner_config',['expectedVersion']], 'owner-toggle':['owner','owner_toggle',['expectedVersion','enabled']],migrate:['owner','migrate',[]]
});
async function body(r){
 if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)return null;
 const reader=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let total=0,str='';
 for(;;){const a=await reader.read();if(a.done)break;total+=a.value.length;if(total>512){await reader.cancel();return null;}str+=dec.decode(a.value,{stream:true});}
 try{return JSON.parse(str+dec.decode());}catch{return null;}
}
const bearer=r=>/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(r.headers.get('authorization')||'')?.[1];
async function verifyOwner(request,options,now){
 // IdentityToolkit verifies the token; claims are an early rejection filter
 // for exact TEST owner UID/password provider, project and fresh auth only.
 const token=bearer(request);if(!token||token.length>12000)return null;
 let claims;try{claims=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return null;}
 const t=Math.floor(now/1000);
 if(claims?.aud!==PROJECT||claims.iss!=='https://securetoken.google.com/'+PROJECT||claims.sub!==ownerUid||claims.firebase?.sign_in_provider!=='password'||!Number.isInteger(claims.iat)||!Number.isInteger(claims.exp)||!Number.isInteger(claims.auth_time)||claims.exp<=t||claims.iat>t+60||claims.auth_time>t+60||t-claims.auth_time>3600)return null;
 const transport=options.transport??fetch,u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',apiKey);
 const r=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(4500)});
 if(r.status!==200)return null;
 const result=await r.json(),user=Array.isArray(result.users)&&result.users.length===1?result.users[0]:null;
 if(!user||user.localId!==ownerUid||user.disabled===true||(user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>claims.auth_time)))return null;
 return {scope:WHEEL_SCOPE,identityVerified:true,role:'owner',binding:await sha(WHEEL_SCOPE+':owner:'+ownerUid)};
}
async function verifyShopper(request,env,options){
 // Delegate exact approved Google Test account/email/UID hash and verified
 // provider checks to the already deployed QA Google identity boundary.
 const token=bearer(request);if(!token||token.length>12000)return null;
 const internal=new Request(ORIGIN+'/api/google-shop-test/identity',{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});
 const r=await googleShopHttp({request:internal,env},options);
 if(!r.ok)return null;
 const x=await r.json();if(x.ok!==true||x.testOnly!==true||!/^[a-f0-9]{64}$/.test(x.binding??''))return null;
 return {scope:WHEEL_SCOPE,identityVerified:true,role:'shopper',binding:await sha(WHEEL_SCOPE+':shopper:'+x.binding)};
}
export async function luckyWheelTestHttp({request,env},options={}){
 const u=new URL(request.url),db=env.TLM_REHEARSAL_DB;
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||!db?.prepare||!db?.batch)return no();
 const prefix='/api/lucky-wheel-test/',path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
 if(!Object.hasOwn(routes,path))return no();
 try{
  // Both account types need authenticated server verification; never downgrade.
  if(!bearer(request))return no(401,'qa_wheel_test_account_required');
  const [role,type,keys]=routes[path],command=await body(request);
  if(!exact(command,keys))return no(400,'qa_wheel_invalid_request');
  const now=options.clock?.()??Date.now();
  const actor=role==='owner'?await verifyOwner(request,options,now):await verifyShopper(request,env,options);
  if(!actor)return no(403,'qa_wheel_test_account_required');
  // D1 session reads first-primary when supported, subsequent statements share
  // bookmark; authoritative triggers also check release and toggle at write.
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  if(!await releaseActive(primary))return no(503,'qa_wheel_rehearsal_not_ready');
  const r=await boundedQaWheel({db:primary,origin:ORIGIN,mode:'qa-lucky-wheel-only',actor,command:{type,...command},now,randomByte:options.randomByte});
  return result(r.status,r);
 }catch{return no(503,'qa_wheel_unconfirmed');}
}
