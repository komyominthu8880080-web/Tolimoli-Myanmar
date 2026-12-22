import {hostedCommunity} from '../lib/original/community-entry.mjs';
import {hostedContent} from '../lib/original/content-entry.mjs';
import {hostedMemberInvite} from '../lib/original/hosted-member-invite.mjs';
import {hostedPaymentSlip} from '../lib/original/hosted-payment-entry.mjs';
import {runDedicatedTelegramTest} from '../lib/original/telegram-dedicated-test.mjs';
import {hostedGuestCommand, enableHostedGuest} from '../lib/original/guest-test-entry.mjs';
import {originalCommand} from '../lib/original/entry.mjs';
import {pendingLifecycle} from '../lib/pending/lifecycle.mjs';
import {integrationLifecycle} from '../lib/integration/lifecycle.mjs';
import {adminBenchmark} from '../lib/bounded/admin-benchmark.mjs';
import {benchmark} from '../lib/bounded/benchmark.mjs';
import {bootstrapStock} from '../lib/bootstrap.mjs';
import {releaseCheckoutQa} from '../lib/service.mjs';
export const HOST='tolimoli-stock-test-20261222.pages.dev';
const ORIGIN='https://'+HOST, PROJECT='tolimoli-myanmar-test';
const SCOPE='tolimoli-stock-test-20261222-dedicated-v1';
const UID=/^[A-Za-z0-9_-]{8,128}$/u, KEY=/^AIza[\w-]{35}$/u;
const publicPaths=new Set(['/','/index.html','/app.mjs','/modules/stock-ui.mjs','/modules/ui-bridge.mjs','/styles.css']);
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
const originalCsp="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; worker-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
const originalPaths=/^\/original\/(?:index\.html|qa-entry\.js|js\/[A-Za-z0-9_-]+\.js|css\/[A-Za-z0-9_-]+\.css|lib\/[A-Za-z0-9_-]+\.mjs|logo\.(?:png|webp)|icon-192\.png)?$/;
const hardened=prior=>{const h=new Headers(prior);for(const [k,v] of Object.entries({'Content-Security-Policy':csp,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','X-Tolimoli-Stock-Test':'dedicated-v1'}))h.set(k,v);return h;};
const out=(status,body)=>Response.json(body,{status,headers:hardened()});
const configOK=env=>env.APP_ENV==='stock-test'&&env.STOCK_TEST_SCOPE===SCOPE&&!env.FIREBASE_DB_URL&&!env.FIREBASE_DB_SECRET&&KEY.test(env.STOCK_TEST_FIREBASE_WEB_API_KEY||'')&&UID.test(env.STOCK_TEST_OWNER_UID||'')&&typeof env.TLM_STOCK_V2_QA_DB?.prepare==='function';
function routingClaims(authorization,now){
 if(typeof authorization!=='string'||authorization.length>8000||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/u.test(authorization))return null;
 try{
  const jwt=authorization.slice(7),c=JSON.parse(atob(jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
  if(c.aud!==PROJECT||c.iss!=='https://securetoken.google.com/'+PROJECT||!UID.test(c.sub||'')||
     !Number.isFinite(c.exp)||c.exp<=now||!Number.isFinite(c.auth_time)||c.auth_time>now+60||now-c.auth_time>3600)return null;
  return {jwt,claims:c};
 }catch{return null;}
}
export async function hostedStock({request,env,next},{transport=fetch,telegramTransport=fetch,clock=Date.now}={}){
 const u=new URL(request.url);
 if(u.origin!==ORIGIN)return out(404,{success:false,code:'test_host_only'});
 if(originalPaths.test(u.pathname)&&['GET','HEAD'].includes(request.method)&&(!u.search||/^\?v=[A-Za-z0-9_-]+$/.test(u.search)||(['/original/','/original/index.html'].includes(u.pathname)&&/^\?article=QA-[A-Za-z0-9_-]{1,115}$/.test(u.search)))){
  if(!configOK(env))return out(503,{ok:false,code:'dedicated_test_not_configured'});
  const r=await next(),h=hardened(r.headers);h.set('Content-Security-Policy',originalCsp);return new Response(r.body,{status:r.status,headers:h});
 }
 if(u.search)return out(404,{success:false,code:'test_host_only'});
 if(publicPaths.has(u.pathname)&&['GET','HEAD'].includes(request.method)){
  const r=await next();return new Response(r.body,{status:r.status,headers:hardened(r.headers)});
 }
 if(!configOK(env))return out(503,{success:false,code:'dedicated_test_not_configured'});
 const db=env.TLM_STOCK_V2_QA_DB;
 if(u.pathname==='/qa-config'&&request.method==='GET')return out(200,{success:true,projectId:PROJECT,apiKey:env.STOCK_TEST_FIREBASE_WEB_API_KEY});
 if(u.pathname==='/api/community-read'||u.pathname==='/api/community-submit'&&!request.headers.has('authorization')){
  if(request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.get('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return out(403,{ok:false,code:'wrong_origin'});
  const response=await hostedCommunity({request,env,db,now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/api/content-read'){
  if(request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.get('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return out(403,{ok:false,code:'wrong_origin'});
  const response=await hostedContent({request,env,db,now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/api/payment-slip'&&!request.headers.has('authorization')){
  if(request.method!=='POST'||request.headers.get('origin')!==ORIGIN||(request.headers.get('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return out(403,{ok:false,code:'wrong_origin'});
  const response=await hostedPaymentSlip({request,env,db,now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(['/api/guest-session','/api/guest-checkout'].includes(u.pathname)){
  if(request.method!=='POST'||request.headers.get('origin')!==ORIGIN||request.headers.get('content-type')!=='application/json'||(request.headers.get('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return out(403,{ok:false,code:'wrong_origin'});
  const response=await hostedGuestCommand({request,env,db,now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(!['/api/release-checkout','/qa-bootstrap','/qa-bounded-benchmark','/qa-bounded-admin','/qa-integration-lifecycle','/qa-pending-lifecycle','/qa-original-setup','/qa-original-role','/api/stock-v2-command','/qa-telegram-notify','/qa-guest-enable','/api/payment-slip','/api/member-enrollment','/api/content-admin','/api/community-admin','/api/community-submit'].includes(u.pathname)||request.method!=='POST')return out(410,{success:false,code:'legacy_writer_disabled'});
 if(u.pathname==='/api/release-checkout'){
 try{
  const m=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();
  if(m.results.length!==1||m.results[0].marker!==SCOPE)return out(503,{success:false,code:'dedicated_test_db_required'});
 }catch{return out(503,{success:false,code:'dedicated_test_db_required'});}
 }
 const site=request.headers.get('sec-fetch-site');
 if(request.headers.get('origin')!==ORIGIN||(site&&site!=='same-origin'))return out(403,{success:false,code:'wrong_origin'});
 const r=routingClaims(request.headers.get('authorization'),Math.floor(clock()/1000));
 if(!r)return out(401,{success:false,code:'test_identity_required'});
 const role=r.claims.sub===env.STOCK_TEST_OWNER_UID?'owner':
  UID.test(env.STOCK_TEST_PACKING_UID||'')&&r.claims.sub===env.STOCK_TEST_PACKING_UID?'packing':
  UID.test(env.STOCK_TEST_SHOPPER_UID||'')&&r.claims.sub===env.STOCK_TEST_SHOPPER_UID?'shopper':null;
 if(!role)return out(403,{success:false,code:'test_identity_required'});
 // Routing JWT fields only reject. Firebase account lookup, not decoded claims,
 // authenticates the token. Never forward it to any other provider.
 try{
  const endpoint=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');endpoint.searchParams.set('key',env.STOCK_TEST_FIREBASE_WEB_API_KEY);
  const verified=await transport(endpoint.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:r.jwt}),signal:AbortSignal.timeout(4500)});
  if(verified.status!==200)return out(401,{success:false,code:'test_identity_required'});
  const result=await verified.json(),user=Array.isArray(result.users)&&result.users.length===1?result.users[0]:null;
  if(!user||user.localId!==r.claims.sub||user.disabled===true||(user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>r.claims.auth_time)))return out(401,{success:false,code:'test_identity_required'});
 }catch{return out(503,{success:false,code:'test_identity_unavailable'});}
 if(['/api/community-admin','/api/community-submit'].includes(u.pathname)){
  const response=await hostedCommunity({request,env,db,actor:{role,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/api/content-admin'){
  const response=await hostedContent({request,env,db,actor:{role,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/api/member-enrollment'){
  const response=await hostedMemberInvite({request,env,db,actor:{role,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/api/payment-slip'){
  const response=await hostedPaymentSlip({request,env,db,actor:{role,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/qa-guest-enable'){
  const response=await enableHostedGuest({request,env,db,actor:{role,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/qa-telegram-notify'){
  const notification=await runDedicatedTelegramTest({request,env,db,actor:{role,uid:r.claims.sub},transport:telegramTransport,now:clock()});return out(notification.status,notification);
 }
 if(['/qa-original-setup','/qa-original-role','/api/stock-v2-command'].includes(u.pathname)){
  const actualRole=role==='packing'?'shopper':role;
  const response=await originalCommand({request,env,db,actor:{role:actualRole,uid:r.claims.sub},now:clock()});return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
 }
 if(u.pathname==='/qa-pending-lifecycle'){
  if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false,code:'invalid_request'});
  let input;try{const raw=await request.text();if(raw.length>128)throw Error();input=JSON.parse(raw);}catch{return out(400,{ok:false,code:'invalid_request'});}
  // Reuse the already enrolled Test packing identity only inside the synthetic
  // pending/member/chat rehearsal. Keep its packing role on every other route.
  const testRole=role==='packing'?'shopper':role;
  const result=await pendingLifecycle({db,env,actor:{role:testRole,uid:r.claims.sub},input,now:clock()});return out(result.status,result.body);
 }
 if(u.pathname==='/qa-integration-lifecycle'){
  if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false,code:'invalid_request'});
  let input;try{const raw=await request.text();if(raw.length>128)throw Error();input=JSON.parse(raw);}catch{return out(400,{ok:false,code:'invalid_request'});}
  const result=await integrationLifecycle({db,env,actor:{role,uid:r.claims.sub},input,now:clock()});return out(result.status,result.body);
 }
 if(u.pathname==='/qa-bounded-admin'){
  if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false,code:'invalid_request'});
  let input;try{const raw=await request.text();if(raw.length>128)throw Error();input=JSON.parse(raw);}catch{return out(400,{ok:false,code:'invalid_request'});}
  const result=await adminBenchmark({db,env,actor:{role,uid:r.claims.sub},input,now:clock()});return out(result.status,result.body);
 }
 if(u.pathname==='/qa-bounded-benchmark'){
  if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false,code:'invalid_request'});
  let input;try{const raw=await request.text();if(raw.length>128)throw Error();input=JSON.parse(raw);}catch{return out(400,{ok:false,code:'invalid_request'});}
  const result=await benchmark({db,env,actor:{role,uid:r.claims.sub},input,now:clock()});
  return out(result.status,result.body);
 }
 if(u.pathname==='/qa-bootstrap'){
  if(request.headers.get('content-type')!=='application/json')return out(400,{success:false,code:'invalid_request'});
  let input;try{const raw=await request.text();if(raw.length>64)throw Error();input=JSON.parse(raw);}catch{return out(400,{success:false,code:'invalid_request'});}
  const result=await bootstrapStock({db,env,actor:{role,uid:r.claims.sub},input});
  return out(result.status,result.body);
 }
 const headers=new Headers(request.headers);headers.set('Origin','https://tolimoli-release.test.invalid');
 const internal=new Request('https://tolimoli-release.test.invalid/api/orders',{method:'POST',headers,body:request.body,duplex:'half'});
 const response=await releaseCheckoutQa({request:internal,env:{APP_ENV:'test',TLM_RELEASE_QA_MODE:'checkout-release-rehearsal',TLM_RELEASE_QA_DB:db},verifyTestActor:async()=>({environment:'checkout-release-rehearsal',role,uid:r.claims.sub}),clock});
 return new Response(response.body,{status:response.status,headers:hardened(response.headers)});
}
export const onRequest=context=>hostedStock(context);
