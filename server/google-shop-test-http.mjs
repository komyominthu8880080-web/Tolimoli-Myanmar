// TEST-only hosted customer read surface. No application data writes, seeds,
// checkout, order, payment, wallet mutations, guest creation or notifications.
import {BUSINESS_ORIGIN as ORIGIN,BUSINESS_SCOPE as SCOPE,releaseActive} from './release-gate.mjs';
import {businessHttp} from './business-http.mjs';
const PROJECT='tolimoli-myanmar-test',DB_ID='5c0ad4a1-819d-40c3-987a-002508d5a7a2';
const uidHash='d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c';
const emailUidHash='d99f9a2cc7829f2eff2d2f36c5c21a3bb3cea39cfbf80700f3e23b5fa2c6e8b6';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const apiKey='AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',ownerUid='bckZYAKHSOce2BCK4qVSvYxILhm1';
const result=(status,v)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const no=(status=404,code='test_only_unavailable')=>result(status,{ok:false,code});
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
async function readBody(r){
 if(r.headers.get('content-type')?.split(';')[0]!=='application/json'||!r.body)return null;
 let total=0,text='';const decoder=new TextDecoder(),reader=r.body.getReader();
 for(;;){const x=await reader.read();if(x.done)break;total+=x.value.length;if(total>4096){await reader.cancel();return null;}text+=decoder.decode(x.value,{stream:true});}
 try{return JSON.parse(text+decoder.decode());}catch{return null;}
}
const testEnv=e=>({...e,FIREBASE_AUTH_PROJECT:PROJECT,FIREBASE_WEB_API_KEY:apiKey,BUSINESS_OWNER_UID:ownerUid});
const internal=(path,body,auth=null)=>new Request(ORIGIN+'/api/business/'+path,{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},body:JSON.stringify(body)});
async function verifyGoogleShopper(request,env,options){
 const auth=request.headers.get('authorization')||'',m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(auth);
 if(!m||m[1].length>12000)return null;
 let claims;try{claims=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));}catch{return null;}
 // Token claims are only a rejection filter; provider verification below is mandatory.
 if(claims.aud!==PROJECT||claims.iss!=='https://securetoken.google.com/'+PROJECT||claims.firebase?.sign_in_provider!=='google.com'||claims.email_verified!==true||typeof claims.sub!=='string'||claims.sub===ownerUid||await sha(claims.sub)!==uidHash||typeof claims.email!=='string'||await sha(claims.sub+String.fromCharCode(92,48)+claims.email.trim().toLowerCase())!==emailUidHash)return null;
 const transport=options.transport??fetch;
 let observed=null;
 const lookup=async(url,init)=>{
  const u=new URL(url);
  if(u.origin!=='https://identitytoolkit.googleapis.com'||u.pathname!=='/v1/accounts:lookup'||u.searchParams.get('key')!==apiKey||init.method!=='POST'||JSON.parse(init.body).idToken!==m[1])throw Error('test_provider_lookup_unavailable');
  // Delegate token verification to the existing real business HTTP verifier.
  const response=await transport(url,init);if(response.status!==200)return response;
  const data=await response.clone().json(),user=Array.isArray(data.users)&&data.users.length===1?data.users[0]:null;
  if(!user||user.localId!==claims.sub||user.disabled===true||user.emailVerified!==true||typeof user.email!=='string'||await sha(user.localId+String.fromCharCode(92,48)+user.email.trim().toLowerCase())!==emailUidHash||!Array.isArray(user.providerUserInfo)||!user.providerUserInfo.some(p=>p?.providerId==='google.com'))return result(403,{error:{message:'TEST_GOOGLE_ONLY'}});
  observed=user.localId;return response;
 };
 const response=await businessHttp({request:internal('identity',{},auth),env:testEnv(env)},{...options,transport:lookup});
 if(!response.ok||observed!==claims.sub)return null;
 const verified=await response.json(),binding=await sha(SCOPE+':'+observed);
 if(verified.ok!==true||verified.binding!==binding)return null;
 return {uid:observed,binding,threadId:'CHAT-'+binding};
}
export async function googleShopHttp({request,env},options={}){
 const u=new URL(request.url),db=env.TLM_REHEARSAL_DB;
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==SCOPE||env.REHEARSAL_DB_ID!==DB_ID||!db?.prepare||!db?.batch)return no();
 const prefix='/api/google-shop-test/',path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
 if(!['policy','browse','identity','member','chat'].includes(path))return no();
 try{
  const c=await readBody(request);if(!c||!await releaseActive(db))return no(503,'test_unconfirmed');
  if(path==='policy'){if(!exact(c,[])||request.headers.has('authorization'))return no(400,'invalid_request');return no(503,'physical_recount_required');}
  if(path==='browse'){
   if(!exact(c,['after'])||typeof c.after!=='string'||request.headers.has('authorization'))return no(400,'invalid_request');
   const r=await businessHttp({request:internal('catalog',c),env:testEnv(env)},options);
   if(!r.ok)return no(503,'test_catalog_unconfirmed');
   const j=await r.json();
   if(!j.ok||!Array.isArray(j.products)||j.products.some(p=>p.id!=='QA-P1'&&(!String(p.name).startsWith('TEST ONLY')||!String(p.sku).startsWith('QA-')))||!await releaseActive(db))return no(503,'test_catalog_unconfirmed');
   // Use actual existing synthetic catalog, never show stock counts, raw docs,
   // production images, videos, or payment details on this read-only surface.
   return result(200,{ok:true,next:j.next,products:j.products.map(p=>({...p,stock:0,colorVariants:p.colorVariants.map(v=>({color:v.color,qty:0})),images:['/original/logo.webp'],videos:[]}))});
  }
  if(path==='identity'&&!exact(c,[])||path==='member'&&(!exact(c,['type'])||c.type!=='self')||path==='chat'&&!['chat_self','chat_read'].includes(c.type))return no(403,'test_read_only');
  const identity=await verifyGoogleShopper(request,env,options);
  if(!identity||!await releaseActive(db))return no(403,'test_google_identity_required');
  if(path==='identity')return result(200,{ok:true,binding:identity.binding,testOnly:true});
  if(path==='member'){
   const row=await db.prepare("SELECT 1 AS linked FROM bo_member_identities b JOIN bo_documents d ON d.kind='member' AND d.key=b.member_code WHERE b.uid=? AND b.verified=1").bind(identity.uid).first();
   if(!await releaseActive(db))return no(503,'test_unconfirmed');
   return result(200,{ok:true,member:null,memberLinked:row?.linked===1,readOnly:true});
  }
  // Read-only own private Chat: no insert/create if no thread exists, no media,
  // Send remains closed on QA even if actual synthetic thread is open.
  const thread=await db.prepare('SELECT owner_uid,status,version FROM bo_chat_threads WHERE id=?').bind(identity.threadId).first();
  if(thread&&thread.owner_uid!==identity.uid)return no(403,'chat_not_available');
  if(c.type==='chat_self'){
   if(!exact(c,['type']))return no(400,'invalid_request');
   return result(200,{ok:true,threadId:identity.threadId,statusText:'closed',version:thread?.version??0,readOnly:true});
  }
  if(!exact(c,['type','threadId','after','limit'])||c.threadId!==identity.threadId||!Number.isSafeInteger(c.after)||c.after<0||!Number.isInteger(c.limit)||c.limit<1||c.limit>100)return no(403,'chat_not_available');
  if(!thread)return result(200,{ok:true,threadId:identity.threadId,rows:[],next:null,statusText:'closed',readOnly:true});
  const list=await db.prepare('SELECT seq,id,sender,text,at_ms FROM bo_chat_messages WHERE thread_id=? AND seq>? ORDER BY seq LIMIT ?').bind(identity.threadId,c.after,c.limit+1).all();
  if(!await releaseActive(db))return no(503,'test_unconfirmed');
  const page=list.results.slice(0,c.limit);
  return result(200,{ok:true,threadId:identity.threadId,rows:page.map(v=>({seq:v.seq,id:v.id,sender:v.sender,text:v.text,timestamp:v.at_ms,timeStr:new Date(v.at_ms).toISOString()})),next:list.results.length>c.limit?page.at(-1).seq:null,statusText:'closed',readOnly:true});
 }catch{return no(503,'test_unconfirmed');}
}
