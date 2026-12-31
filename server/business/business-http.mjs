import {ADMIN_ORIGIN} from '../../client/admin-origin.mjs';
import {installReallocationSchema,reallocationInstallOffer} from './reallocation-topology-install.mjs';
import {reallocationPolicy} from './variant-stock-reallocation.mjs';
import {installHistoryTopologySchema,historyInstallOffer} from './history-topology-install.mjs';
import {historyPolicy} from './variant-topology-history.mjs';
import {communityInstallOffer,communityInstallStatus,installCommunitySchema} from './community-schema-install.mjs';
import {communityInstallRuntimeEnv} from './community-install-runtime-env.mjs';
import {validatedPublicPayments} from './public-payment-accounts.mjs';
import {ownerNotifications,dispatchCommittedNotification,telegramAutoDispatchEnabled} from './business-telegram.mjs';
import {notificationSchema} from './notification-schema.mjs';
import {readOrderPresentation,ensureOrderPresentation,shortOrderId,resolveOwnedOrderId} from './order-presentation.mjs';
import {orderPresentationInstallStatus,installOrderPresentation} from './order-presentation-install.mjs';
import {freeChatMedia,chatMediaSchema} from './free-chat-media.mjs';
import {boundedPrivateChat} from './bounded-private-chat.mjs';
import {chatSchema} from './chat-schema.mjs';
import {community} from './community.mjs';
import {googleShopperAuthority} from './google-shopper-auth.mjs';
import {zeroStockSchema,checkoutEnabled} from './zero-stock-opening.mjs';
import {emergencyInstallOffer,installCheckoutEmergency} from './checkout-emergency-install.mjs';
import {memberEnrollment,memberEnrollmentSchema} from './member-enrollment.mjs';
// Production-shaped HTTP boundary. Routes are not mounted in root Pages yet.
// The browser cannot supply an actor, D1 binding, release evidence, or SQL.
import {BUSINESS_ORIGIN,BUSINESS_SCOPE,releaseActive} from './release-gate.mjs';
import {boundedCheckout,readBoundedQuote} from './bounded-checkout.mjs';
import {validateProof} from './payment-proof.mjs';
import {publicCatalog,ownedReceipt,publicPolicy,publicNews} from './storefront-read.mjs';
import {boundedAdmin} from './bounded-admin.mjs';
import {variantTopologyPolicy} from './variant-topology.mjs';
import {installGeneralTopologySchema,generalInstallOffer} from './general-topology-install.mjs';
import {generalPolicy} from './variant-topology-general.mjs';
const PROJECT='tolimoli-myanmar',UID=/^[A-Za-z0-9_-]{1,128}$/,KEY=/^[A-Za-z0-9_-]{30,100}$/,ID=/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/,GUEST=/^[a-f0-9]{64}$/;
const COOKIE='__Host-tlm_guest', GUEST_TTL=7*86400000;
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const out=(status,body,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});
const error=(status,code)=>out(status,{ok:false,code});
const bytes=new TextEncoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const hash=async v=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.encode(v))));
export const boundarySchema=[
 "CREATE TABLE bo_member_identities(uid TEXT PRIMARY KEY,member_code TEXT NOT NULL UNIQUE,verified INTEGER NOT NULL CHECK(verified IN(0,1)))",
 "CREATE TABLE bo_guest_sessions(token_hash TEXT PRIMARY KEY,uid TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL,revoked INTEGER NOT NULL CHECK(revoked IN(0,1)))",...memberEnrollmentSchema,...zeroStockSchema,...chatSchema,...chatMediaSchema,...notificationSchema
];
function config(env){return env.APP_ENV==='production'&&env.BUSINESS_RELEASE_SCOPE===BUSINESS_SCOPE&&env.FIREBASE_AUTH_PROJECT===PROJECT&&UID.test(env.BUSINESS_OWNER_UID||'')&&KEY.test(env.FIREBASE_WEB_API_KEY||'')&&env.TLM_BUSINESS_DB?.prepare&&env.TLM_BUSINESS_DB?.batch;}
function sameOrigin(r,origin=BUSINESS_ORIGIN){return r.headers.get('origin')===origin&&(!r.headers.has('sec-fetch-site')||r.headers.get('sec-fetch-site')==='same-origin');}
function guestCookie(r){const entries=(r.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));return entries.length===1&&GUEST.test(entries[0].slice(COOKIE.length+1))?entries[0].slice(COOKIE.length+1):null;}
const cookie=(token,seconds)=>COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;
async function guestActor(request,db,now){const token=guestCookie(request);if(!token)return null;const r=await db.prepare('SELECT uid,expires,revoked FROM bo_guest_sessions WHERE token_hash=?').bind(await hash(token)).first();return r&&r.expires>now&&r.revoked===0&&/^guest_[a-f0-9]{32}$/.test(r.uid)?{scope:BUSINESS_SCOPE,role:'shopper',identityVerified:true,uid:r.uid}:null;}
async function firebaseActor(request,env,db,transport,now){
 const raw=request.headers.get('authorization')||'',m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(raw);
 if(!m||m[1].length>12000)return null;let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return null;}
 const t=Math.floor(now/1000);
 if(!UID.test(c.sub||'')||(c.sub.startsWith('guest_')||c.sub.startsWith('google_'))||!Number.isInteger(c.exp)||!Number.isInteger(c.iat)||!Number.isInteger(c.auth_time)||c.exp<=t||c.iat>t+60||c.auth_time>t+60)return null;
 // A decoded claim can reject, but cannot grant identity until Firebase verifies the token.
 const provider=c.firebase?.sign_in_provider;
 if(provider!=='password'&&provider!=='google.com')return null;
 // Never permit the old production Firebase project's Google provider,
 // even if enabled accidentally. Password/owner remains on that authority.
 const authority=provider==='google.com'?await googleShopperAuthority(env):null;
 if(provider==='google.com'&&(!authority||c.sub===env.BUSINESS_OWNER_UID||c.sub===env.M810_OWNER_UID))return null;
 const project=authority?.config.projectId??PROJECT,apiKey=authority?.config.apiKey??env.FIREBASE_WEB_API_KEY;
 if(c.aud!==project||c.iss!=='https://securetoken.google.com/'+project||c.firebase?.tenant!=null)return null;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',apiKey);
 const resp=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:m[1]}),signal:AbortSignal.timeout(4500)});
 if(resp.status!==200)return null;const result=await resp.json(),user=Array.isArray(result.users)&&result.users.length===1?result.users[0]:null;
 if(!user||user.localId!==c.sub||user.disabled===true||(user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>c.auth_time)))return null;
 if(provider==='google.com'){
  // Separate Firebase project plus stable provider subject and namespaced
  // business UID. The old password authority cannot participate in Firebase's
  // same-email linking in this project; never join histories by email or raw UID.
  const subject=c.firebase?.identities?.['google.com'];
  const providers=user.providerUserInfo;
  if(c.email_verified!==true||user.emailVerified!==true||typeof c.email!=='string'||c.email.length>320||!c.email.includes('@')||c.email!==user.email||
    !Array.isArray(subject)||subject.length!==1||typeof subject[0]!=='string'||!/^[0-9]{1,128}$/.test(subject[0])||
    !Array.isArray(providers)||providers.length!==1||providers[0]?.providerId!=='google.com'||providers[0]?.rawId!==subject[0])return null;
  const actorUid='google_'+await hash(project+':google.com:'+subject[0]);
  const binding=await db.prepare('SELECT member_code FROM bo_member_identities WHERE uid=?').bind(actorUid).first();
  if(binding)return null;
  return {scope:BUSINESS_SCOPE,role:'shopper',identityVerified:true,uid:actorUid,emailVerified:true,provider:'google.com'};
 }
 if(c.sub===env.BUSINESS_OWNER_UID){if(t-c.auth_time>3600)return null;return {scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:c.sub};}
 const member=await db.prepare('SELECT member_code FROM bo_member_identities WHERE uid=? AND verified=1').bind(c.sub).first();
 return {scope:BUSINESS_SCOPE,role:'shopper',identityVerified:true,uid:c.sub,emailVerified:user.emailVerified===true,...(member?{memberCode:member.member_code,memberOwnershipVerified:true}:{})};
}
async function body(request,max=150000){if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw Error('invalid_body');const reader=request.body?.getReader();if(!reader)throw Error('invalid_body');let total=0;const chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max){await reader.cancel();throw Error('request_too_large');}chunks.push(value);}const data=new Uint8Array(total);let p=0;for(const c of chunks){data.set(c,p);p+=c.length;}const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid_body');return x;}
const exact=(x,keys)=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const validCommand=x=>(exact(x,['id','cart','pricing','contact','expectedTotal'])||exact(x,['id','cart','pricing','contact','expectedTotal','proof']))&&ID.test(x.id||'');
const publicResult=r=>r.ok?out(r.status,r):error(r.status,typeof r.code==='string'&&/^[a-z_]{3,70}$/.test(r.code)?r.code:'request_unconfirmed');
export async function businessHttp({request,env,waitUntil},{transport=fetch,clock=Date.now}={}){
 const url=new URL(request.url),db=env.TLM_BUSINESS_DB,now=clock();
 const adminOnly=url.origin===ADMIN_ORIGIN;
 if((url.origin!==BUSINESS_ORIGIN&&!adminOnly)||url.search||request.method!=='POST'||!sameOrigin(request,url.origin)||!config(env))return error(404,'unavailable');
 // Strictly isolate admin-side requests from shopper routes. No CORS,
 // guest fallback, or network rewrite. The existing Firebase owner proof
 // is still checked against the same production owner UID.
 if(adminOnly&&(!['/api/business/admin','/api/business/notifications','/api/business/chat','/api/business/chat-media','/api/business/community','/api/business/payment-proof','/api/business/member'].includes(url.pathname)||!request.headers.has('authorization')))return error(404,'unavailable');
 // Notification attempts never hold up, fail or replay a committed business operation.
 const queueNotify=(kind,id,result)=>{if(telegramAutoDispatchEnabled(env,kind)&&typeof waitUntil==='function'&&result?.ok&&id){try{waitUntil(dispatchCommittedNotification({db,kind,id,env,transport,now}).catch(()=>{}));}catch{}}};
 const allowed=['/api/business/guest','/api/business/identity','/api/business/quote','/api/business/checkout','/api/business/recover','/api/business/admin','/api/business/payment-proof','/api/business/catalog','/api/business/receipt','/api/business/policy','/api/business/member','/api/business/chat','/api/business/chat-media','/api/business/notifications','/api/business/news','/api/business/browse','/api/business/delivery-info','/api/business/community','/api/business/google-config'];
 if(!allowed.includes(url.pathname))return error(404,'unavailable');
 try{
  if(url.pathname.endsWith('/community')&&env.BUSINESS_COMMUNITY_READY!=='1')return error(404,'unavailable');
  if(!await releaseActive(db))return error(503,'release_not_active');
  if(url.pathname.endsWith('/google-config')){
   if(request.headers.has('authorization')||!exact(await body(request,128),[]))return error(400,'invalid_request');
   const authority=await googleShopperAuthority(env);
   return authority?out(200,{ok:true,config:authority.config,fingerprint:authority.fingerprint}):error(404,'unavailable');
  }
  if(['/api/business/catalog','/api/business/policy','/api/business/quote','/api/business/checkout','/api/business/guest'].includes(url.pathname)&&!await checkoutEnabled(db))return error(503,'physical_recount_required');
  // Separate, read-only catalog during physical count. No guest, order, quote,
  // payment accounts, or partial/unconfirmed stock quantities are exposed.
  if(url.pathname.endsWith('/delivery-info')){
   if(!exact(await body(request,128),[]))return error(400,'invalid_request');
   const {companies,stations,branches}=await publicPolicy(db,{directory:true});
   if(!await releaseActive(db))return error(503,'release_not_active');
   return out(200,{ok:true,companies,stations,branches});
  }
  if(url.pathname.endsWith('/browse')){
   const c=await body(request,256);if(!exact(c,['after']))return error(400,'invalid_request');
   if(await checkoutEnabled(db))return error(409,'catalog_available');
   const result=await publicCatalog(db,c.after);
   if(!await releaseActive(db)||await checkoutEnabled(db))return error(503,'release_changed');
   return out(200,{ok:true,next:result.next,products:result.products.map(p=>({...p,stock:0,colorVariants:p.colorVariants.map(v=>({color:v.color,qty:0}))}))});
  }
  if(url.pathname.endsWith('/news')){
   if(!exact(await body(request,128),[]))return error(400,'invalid_request');const news=await publicNews(db);if(!await releaseActive(db))return error(503,'release_not_active');return out(200,{ok:true,news});
  }
  if(url.pathname.endsWith('/policy')){
   if(!exact(await body(request,128),[]))return error(400,'invalid_request');const policy=await publicPolicy(db);if(!await releaseActive(db)||!await checkoutEnabled(db))return error(503,'physical_recount_required');return out(200,{ok:true,policy});
  }
  if(url.pathname.endsWith('/catalog')){
   const c=await body(request,256);if(!exact(c,['after']))return error(400,'invalid_request');
   const result=await publicCatalog(db,c.after);if(!await releaseActive(db)||!await checkoutEnabled(db))return error(503,'physical_recount_required');return out(200,{ok:true,...result});
  }
  if(url.pathname.endsWith('/guest')){
   if(request.headers.has('authorization')||!exact(await body(request,128),[]))return error(400,'invalid_request');
   const prev=await guestActor(request,db,now);if(prev)return out(200,{ok:true});
   const token=hex(crypto.getRandomValues(new Uint8Array(32))),uid='guest_'+hex(crypto.getRandomValues(new Uint8Array(16)));
   await db.prepare('INSERT INTO bo_guest_sessions VALUES(?,?,?,0)').bind(await hash(token),uid,now+GUEST_TTL).run();
   return out(200,{ok:true},{'Set-Cookie':cookie(token,Math.floor(GUEST_TTL/1000))});
  }
  // An invalid/expired Bearer cannot silently downgrade to a guest.
  const actor=request.headers.has('authorization')?await firebaseActor(request,env,db,transport,now):await guestActor(request,db,now);
  if(!actor)return error(401,'identity_required');
  if(adminOnly&&actor.role!=='owner')return error(403,'owner_required');
  // New self-registered shoppers must prove email ownership before private messaging.
  // Existing owner-verified member bindings and owner access remain unchanged.
  if(['/api/business/chat','/api/business/chat-media'].includes(url.pathname)&&actor.role==='shopper'&&!actor.uid.startsWith('guest_')&&!actor.memberOwnershipVerified&&!actor.emailVerified)return error(403,'email_verification_required');
  const c=await body(request,url.pathname.endsWith('/community')?4096:url.pathname.endsWith('/checkout')?1100000:url.pathname.endsWith('/chat-media')?5700000:150000);
  if(url.pathname.endsWith('/community'))return publicResult(await community({db,actor,command:c,enabled:env.BUSINESS_COMMUNITY_READY==='1',now}));
  if(url.pathname.endsWith('/notifications'))return publicResult(await ownerNotifications({db,actor,command:c,env,transport,now}));
  if(url.pathname.endsWith('/chat-media')){const r=await freeChatMedia({db,actor,command:c,now});if(actor.role==='shopper'&&c.type==='chat_media_send'&&r.id===c.id)queueNotify('chat',c.id,r);return publicResult(r);}
  if(url.pathname.endsWith('/chat')){const r=await boundedPrivateChat({db,actor,command:c,now});if(actor.role==='shopper'&&c.type==='chat_send'&&r.id===c.id)queueNotify('chat',c.id,r);return publicResult(r);}
  if(url.pathname.endsWith('/member')){
  // This candidate intentionally excludes Google-to-member enrollment. Even a
  // forged claim request or previously issued code cannot grant Wallet or VIP.
  if(actor.provider==='google.com')return exact(c,['type'])&&c.type==='self'?out(200,{ok:true,member:null}):error(403,'google_member_link_not_enabled');
  return publicResult(await memberEnrollment({db,actor,command:c,now}));
 }
  if(url.pathname.endsWith('/payment-proof')){
   if(!exact(c,['id'])||!ID.test(c.id||''))return error(400,'invalid_request');
   const row=await db.prepare('SELECT uid,order_json,proof_data FROM bo_receipts WHERE id=?').bind(c.id).first();
   if(!row||!row.proof_data||(actor.role!=='owner'&&row.uid!==actor.uid))return error(404,'payment_proof_not_available');
   const o=JSON.parse(row.order_json),proof=await validateProof(o.payment,{mime:o.paymentProof?.mime,reference:o.paymentProof?.reference,data:row.proof_data});
   if(proof.digest!==o.paymentProof.digest||proof.size!==o.paymentProof.size||!await releaseActive(db))return error(503,'payment_proof_unconfirmed');
   return out(200,{ok:true,proof,paymentConfirmedByUpload:false});
  }
  if(url.pathname.endsWith('/identity')){if(!exact(c,[])||actor.role!=='shopper')return error(403,'shopper_required');return out(200,{ok:true,binding:await hash(BUSINESS_SCOPE+':'+actor.uid)});}
  if(url.pathname.endsWith('/admin')){
   if(actor.role!=='owner')return error(403,'owner_required');
   if(c.type==='checkout_emergency_install')return publicResult(await installCheckoutEmergency({db,actor,env,command:c,now}));
   if(c.type==='order_presentation_install_status')return publicResult(await orderPresentationInstallStatus({db,actor,env,command:c,now}));
   if(c.type==='order_presentation_install')return publicResult(await installOrderPresentation({db,actor,env,command:c,now}));
   if(c.type==='community_schema_install')return publicResult(await installCommunitySchema({db,actor,env:communityInstallRuntimeEnv(env),command:c,now}));
   if(c.type==='community_schema_install_status')return publicResult(await communityInstallStatus({db,actor,env:communityInstallRuntimeEnv(env),command:c,now}));
   if(c.type==='variant_topology_reallocation_install')return publicResult(await installReallocationSchema({db,actor,env,command:c,now}));
   if(c.type==='variant_topology_history_install')return publicResult(await installHistoryTopologySchema({db,actor,env,command:c,now}));
   if(c.type==='variant_topology_general_install')return publicResult(await installGeneralTopologySchema({db,actor,env,command:c,now}));
   const result=await boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command:c,now,variantPolicy:variantTopologyPolicy(env,actor),generalVariantPolicy:generalPolicy(env,actor,now),historyVariantPolicy:historyPolicy(env,actor,now),reallocationVariantPolicy:reallocationPolicy(env,actor,now)});
   if(result.ok&&c.type==='stock_recount_status'&&env.BUSINESS_CHECKOUT_EMERGENCY_INSTALL_POLICY){const offer=await emergencyInstallOffer({db,actor,env,now});if(offer)result.emergencyInstallOffer=offer;}
   if(result.ok&&c.type==='inventory_view'&&env.BUSINESS_VARIANT_GENERAL_INSTALL_READY==='1'){const offer=await generalInstallOffer({db,actor,env,now});if(offer)result.generalInstallOffer=offer;}if(result.ok&&c.type==='inventory_view'&&env.BUSINESS_VARIANT_HISTORY_POLICY&&!result.generalInstallOffer){const offer=await historyInstallOffer({db,actor,env,now});if(offer)result.generalInstallOffer=offer;}if(result.ok&&c.type==='inventory_view'&&env.BUSINESS_VARIANT_REALLOCATION_POLICY&&!result.generalInstallOffer){const offer=await reallocationInstallOffer({db,actor,env,now});if(offer)result.generalInstallOffer=offer;}if(result.ok&&c.type==='inventory_view'&&env.BUSINESS_COMMUNITY_INSTALL_READY==='1'){const offer=await communityInstallOffer({db,actor,env:communityInstallRuntimeEnv(env),now});if(offer)result.communityInstallOffer=offer;}return publicResult(result);
  }
  if(actor.role!=='shopper')return error(403,'shopper_required');
  if(env.BUSINESS_UI_READY==='1'&&['/api/business/quote','/api/business/checkout'].includes(url.pathname)&&c.pricing?.payment!=='COD'){
   const row=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key='shop_public_payment_accounts'").first();
   const accounts=row&&validatedPublicPayments(JSON.parse(row.body));
   if(!accounts||!Object.values(accounts).some(a=>a.title===c.pricing?.payment))return error(503,'public_payment_destination_unverified');
  }
  if(url.pathname.endsWith('/checkout')&&request.headers.get('x-tlm-checkout-binding')!==await hash(BUSINESS_SCOPE+':'+actor.uid))return error(409,'checkout_identity_changed');
  if(url.pathname.endsWith('/receipt')||url.pathname.endsWith('/recover')){
   const receiptOnly=url.pathname.endsWith('/receipt');
   if(!exact(c,['id'])||(!ID.test(c.id||'')&&!(receiptOnly&&shortOrderId(c.id))))return error(400,'invalid_request');
   // Aliases are lookup presentation only, never a recovery or mutation key.
   const internalId=ID.test(c.id)?c.id:await resolveOwnedOrderId(db,actor.uid,c.id);
   if(!internalId)return error(404,'order_not_found');
   const r=await db.prepare('SELECT r.uid,r.order_json,s.status,o.body AS current_order FROM bo_receipts r JOIN bo_order_state s ON s.id=r.id JOIN bo_orders o ON o.id=r.id WHERE r.id=? AND o.historical=0 AND r.uid=?').bind(internalId,actor.uid).first();
   if(!r||r.uid!==actor.uid)return error(404,'order_not_found');const saved=JSON.parse(r.order_json);
   if(receiptOnly){const {displayId,trackingNumber}=await readOrderPresentation(db,saved.id);return out(200,{ok:true,receipt:{...ownedReceipt(saved,r.status,JSON.parse(r.current_order)),displayId,trackingNumber}});}
   // A recovered committed receipt can re-drive a still-queued notification;
   // claimed/sent/uncertain events cannot send a duplicate. No checkout replay.
   // Retry only the optional alias allocator (not checkout) for this owned receipt.
   const {displayId,trackingNumber}=await ensureOrderPresentation(db,saved.id);
   queueNotify('order',saved.id,{ok:true});
   return out(200,{ok:true,orderId:saved.id,displayId,trackingNumber,total:saved.total,status:r.status});
  }
  if(!validCommand(c))return error(400,'invalid_request');
  if(url.pathname.endsWith('/quote')){
   let r;try{r=await readBoundedQuote(db,actor,c,now);}catch(e){if(e?.code==='prepaid_required')return error(409,'prepaid_required');throw e;}const o=r.prepared.order;if(!await releaseActive(db)||!await checkoutEnabled(db))return error(503,'physical_recount_required');
   return out(200,{ok:true,orderId:o.id,total:o.total,subtotal:o.subtotal,deliveryFee:o.deliveryFee,discount:o.discount,pointsUsed:o.pointsUsed,walletUsed:o.walletUsed,paymentState:o.paymentState});
  }
  const result=await boundedCheckout({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command:c,now});if(result.ok&&result.orderId===c.id){const {displayId,trackingNumber}=await ensureOrderPresentation(db,c.id);Object.assign(result,{displayId,trackingNumber});queueNotify('order',c.id,result);}return publicResult(result);
 }catch(e){return error(503,'request_unconfirmed');}
}

