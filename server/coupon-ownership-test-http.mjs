// TEST-only coupon ownership exercise. Directly reuse independent Google verified
// actor, but not chat routes/data. Owner authentication uses exact TEST password pin.
import {independentShopperActor} from './independent-google-test-http.mjs';
import {BUSINESS_SCOPE as SCOPE,BUSINESS_ORIGIN as ORIGIN,releaseActive} from './release-gate.mjs';
import {COUPON_SCOPE,boundedCouponOwnership} from './coupon-ownership-test-ledger.mjs';
const DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2',OWNER_PROJECT='tolimoli-myanmar-test',OWNER_KEY='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',OWNER_HASH='406768e879cf841ff842478d8b38d1eb7b6e18020d00c60dbb3a2c3478127902';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','X-Robots-Tag':'noindex,nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const no=(status=404,code='qa_coupon_unavailable')=>out(status,{ok:false,testOnly:true,simulation:true,financialEffect:false,code});
const prefix='/api/coupon-ownership-test/';
const routes=Object.freeze({status:['shopper','status',[]],history:['shopper','history',[]],claim:['shopper','claim',[]],checkout:['shopper','checkout',['grantId','orderId','subtotal','deliveryFee','vip','otherCoupon','expectedTotal']],recover:['shopper','recover',['orderId']],
 'owner-status':['owner','owner_status',[]], 'owner-init':['owner','migrate',['ack']], 'owner-config':['owner','owner_config',['expectedVersion','sampleKind']], 'owner-toggle':['owner','owner_toggle',['expectedVersion','enabled']]});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
async function body(r){if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)return null;
 const reader=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let total=0,str='';for(;;){const a=await reader.read();if(a.done)break;total+=a.value.length;if(total>768){await reader.cancel();return null;}str+=dec.decode(a.value,{stream:true});}
 try{return JSON.parse(str+dec.decode());}catch{return null;}}
const bearer=r=>/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(r.headers.get('authorization')||'')?.[1];
async function owner(request,options,now){
 const token=bearer(request);if(!token||token.length>12000)return null;
 let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return null;}
 const t=Math.floor(now/1000),expected=typeof options.transport==='function'&&/^[a-f0-9]{64}$/.test(options.ownerUidHash||'')?options.ownerUidHash:OWNER_HASH;
 if(c.aud!==OWNER_PROJECT||c.iss!=='https://securetoken.google.com/'+OWNER_PROJECT||c.firebase?.sign_in_provider!=='password'||c.firebase?.tenant!=null||typeof c.sub!=='string'||await sha(c.sub)!==expected||![c.exp,c.auth_time,c.iat].every(Number.isSafeInteger)||c.exp<=t||c.iat>t+60||c.auth_time>t+60||t-c.auth_time>3600)return null;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',OWNER_KEY);
 const r=await (options.transport??fetch)(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(4500)});
 if(r.status!==200)return null;const j=await r.json(),v=Array.isArray(j.users)&&j.users.length===1?j.users[0]:null;
 if(!v||v.localId!==c.sub||v.disabled===true||(v.validSince!=null&&(!Number.isFinite(Number(v.validSince))||Number(v.validSince)>c.auth_time)))return null;
 return {scope:COUPON_SCOPE,role:'owner',identityVerified:true,binding:await sha(COUPON_SCOPE+':owner:'+expected)};
}
async function shopper(request,env,options){
 const token=bearer(request);if(!token||token.length>12000)return null;
 // Call prior exact independent actor verifier, not its HTTP chat router. It
 // only verifies the pinned Google identity; no chat/owner/order history access.
 const internal=new Request(ORIGIN+'/api/independent-shop-test/identity',{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});
 const a=await independentShopperActor({request:internal,env},options);
 if(!a||a.verified!==true||a.role!=='shopper'||!/^[a-f0-9]{64}$/.test(a.binding))return null;
 return {scope:COUPON_SCOPE,role:'shopper',identityVerified:true,binding:await sha(COUPON_SCOPE+':shopper:'+a.binding)};
}
export async function couponOwnershipTestHttp({request,env},options={}){
 const u=new URL(request.url),path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'',db=env.TLM_REHEARSAL_DB;
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||!Object.hasOwn(routes,path)||!db?.prepare||!db?.batch)return no();
 try{
  if(!bearer(request))return no(401,'qa_coupon_test_account_required');
  const [role,type,keys]=routes[path],command=await body(request);if(!exact(command,keys))return no(400,'qa_coupon_invalid_request');
  const now=options.clock?.()??Date.now(),actor=role==='owner'?await owner(request,options,now):await shopper(request,env,options);
  if(!actor)return no(403,'qa_coupon_test_account_required');
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  if(!await releaseActive(primary))return no(503,'qa_coupon_rehearsal_not_ready');
  const r=await boundedCouponOwnership({db:primary,origin:ORIGIN,mode:'qa-independent-coupon-only',actor,command:{type,...command},now});return out(r.status,r);
 }catch{return no(503,'qa_coupon_unconfirmed');}
}
