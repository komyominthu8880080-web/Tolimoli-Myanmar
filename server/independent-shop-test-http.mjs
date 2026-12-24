import {independentShopperActor} from './independent-google-test-http.mjs';
import {isolatedChat,ownerBinding} from './independent-shop-test-ledger.mjs';
import {releaseActive,BUSINESS_SCOPE as SCOPE,BUSINESS_ORIGIN as ORIGIN} from './release-gate.mjs';
const DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2',OWNER_PROJECT='tolimoli-myanmar-test',OWNER_KEY='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',OWNER_HASH='406768e879cf841ff842478d8b38d1eb7b6e18020d00c60dbb3a2c3478127902';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','X-Robots-Tag':'noindex,nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const no=(status=404,code='test_only_unavailable')=>out(status,{ok:false,testOnly:true,code});
const prefix='/api/independent-shop-test/',buyers=['identity','read','send'],owners=['owner-identity','owner-init','owner-toggle','owner-read','owner-reply'];
async function readBody(r){if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)throw Error('invalid');const reader=r.body.getReader(),d=new TextDecoder('utf-8',{fatal:true});let n=0,text='';for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>768){await reader.cancel();throw Error('invalid');}text+=d.decode(p.value,{stream:true});}const v=JSON.parse(text+d.decode());if(!v||Array.isArray(v)||typeof v!=='object')throw Error('invalid');return v;}
async function owner(request,options,now){
 const token=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('authorization')||'')?.[1];if(!token||token.length>12000)return null;
 let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return null;}
 const t=Math.floor(now/1000),expected=typeof options.transport==='function'&&/^[a-f0-9]{64}$/.test(options.ownerUidHash||'')?options.ownerUidHash:OWNER_HASH;
 // Hash only the previously designated TEST password owner; no raw account
 // details in source or response. Confirm the actual token via exact TEST key.
 if(c.aud!==OWNER_PROJECT||c.iss!=='https://securetoken.google.com/'+OWNER_PROJECT||c.firebase?.sign_in_provider!=='password'||c.firebase?.tenant!=null||typeof c.sub!=='string'||await sha(c.sub)!==expected||![c.exp,c.auth_time,c.iat].every(Number.isSafeInteger)||c.exp<=t||c.iat>t+60||c.auth_time>t+60||t-c.auth_time>3600)return null;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',OWNER_KEY);
 const r=await (options.transport??fetch)(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(4500)});
 if(r.status!==200)return null;const j=await r.json(),v=Array.isArray(j.users)&&j.users.length===1?j.users[0]:null;
 if(!v||v.localId!==c.sub||v.disabled===true||(v.validSince!=null&&(!Number.isFinite(Number(v.validSince))||Number(v.validSince)>c.auth_time)))return null;
 return {role:'owner',verified:true,binding:await ownerBinding()};
}
export async function independentShopTestHttp({request,env},options={}){
 const u=new URL(request.url),path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||![...buyers,...owners].includes(path))return no();
 try{
  const c=await readBody(request),now=(options.clock??Date.now)();
  const actor=owners.includes(path)?await owner(request,options,now):await independentShopperActor({request,env},options);
  if(!actor)return no(403,'test_identity_required');
  // Only the exact rehearsal D1 binding; never read a production binding.
  const db=env.TLM_REHEARSAL_DB;if(!db?.prepare||!db?.batch)return no(503,'test_not_ready');
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const r=await isolatedChat({db:primary,actor,path,command:c,now,releaseActive});return out(r.status,r.body);
 }catch{return no(503,'test_unconfirmed');}
}
