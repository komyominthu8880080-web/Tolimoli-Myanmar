// TEST-only additive checkout emergency installer, independently approved before any live use.
// Never opens checkout, never rewrites stock, historical orders, customers, bot, or finances.
import {BUSINESS_SCOPE,assertActor,releaseActive} from './release-gate.mjs';
import {physicalRecountPending} from './zero-stock-opening.mjs';
import {emergencySchema,emergencyInitialInsert,emergencySchemaReady,emergencyCheckoutStatus} from './checkout-emergency.mjs';
const KEY='BUSINESS_CHECKOUT_EMERGENCY_INSTALL_POLICY',KEYS=['ownerUid','sourceSha','backupSha','reviewedCommit','bookmarkSha','day','schemaSha'];
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),v=>v.toString(16).padStart(2,'0')).join('');
export const emergencySchemaDigest=()=>hash([...emergencySchema,emergencyInitialInsert]);
export const emergencyInstallDigest=p=>hash(['CHECKOUT-EMERGENCY-ADDITIVE-V1',...KEYS.map(k=>p[k])]);
const no=(status,code)=>({ok:false,status,code});
function manifest(env){try{const m=JSON.parse(env[KEY]??'null');return exact(m,['installPacket','installDigest'])?m:null}catch{return null}}
function conversionDisabled(env){
 if(['BUSINESS_VARIANT_GENERAL_REVIEW_READY','BUSINESS_VARIANT_GENERAL_CONVERT_READY','BUSINESS_VARIANT_TOPOLOGY_REVIEW_READY','BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY','BUSINESS_VARIANT_GENERAL_INSTALL_READY','BUSINESS_VARIANT_TOPOLOGY_INSTALL_READY','BUSINESS_COMMUNITY_INSTALL_READY'].some(k=>env[k]==='1'))return false;
 try{for(const k of ['BUSINESS_VARIANT_HISTORY_POLICY','BUSINESS_VARIANT_REALLOCATION_POLICY'])if(env[k]){const p=JSON.parse(env[k]);if(!p||p.reviewReady===true||p.convertReady===true||p.installPacket||p.installDigest)return false}}catch{return false}
 return true;
}
async function verified({db,actor,env,now}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.BUSINESS_UI_READY!=='1'||actor.uid!==env.BUSINESS_OWNER_UID||!conversionDisabled(env))return null;
 const m=manifest(env),p=m?.installPacket;
 if(!exact(p,KEYS)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||!hex(p.schemaSha,64)||p.day!==new Date(now).toISOString().slice(0,10)||p.schemaSha!==await emergencySchemaDigest()||m.installDigest!==await emergencyInstallDigest(p))return null;
 if(!await releaseActive(db)||!await physicalRecountPending(db)||(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha!==p.sourceSha)return null;
 return {p,digest:m.installDigest};
}
const namespaceCount=async db=>(await db.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_checkout_emergency_v1*' AND type IN('table','trigger')").first())?.n;
export async function emergencyInstallOffer({db,actor,env,now=Date.now()}){
 try{const a=await verified({db,actor,env,now});if(!a)return null;
  if(await emergencySchemaReady(db)){const s=await emergencyCheckoutStatus(db);return s.ready&&s.paused&&s.version===0&&!s.physicalActivated?{schemaReady:true}:null;}
  if(await namespaceCount(db)!==0)return null;
  return {schemaReady:false,approvalDigest:a.digest};
 }catch{return null}
}
export async function installCheckoutEmergency({db,actor,env,command:c,now=Date.now()}){
 try{
  const a=await verified({db,actor,env,now});if(!a)return no(403,'checkout_emergency_install_disabled');
  if(!exact(c,['type','approvalDigest','confirmInstall'])||c.type!=='checkout_emergency_install'||c.confirmInstall!==true||c.approvalDigest!==a.digest)return no(400,'checkout_emergency_install_invalid');
  const installed=async()=>{if(!await emergencySchemaReady(db))return false;const s=await emergencyCheckoutStatus(db);return s.ready&&s.paused&&s.version===0&&!s.physicalActivated&&!s.checkoutEnabled;};
  if(await installed())return {ok:true,status:200,alreadyInstalled:true,schemaReady:true,checkoutEnabled:false};
  if(await namespaceCount(db)!==0)return no(409,'checkout_emergency_install_conflict');
  const fence='bo_checkout_emergency_install_fence';
  const check=`INSERT INTO ${fence} SELECT CASE WHEN (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=? AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts)) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0 AND owner_uid=?) AND (SELECT count(*) FROM sqlite_master WHERE name GLOB 'bo_checkout_emergency_v1*' AND type IN('table','trigger'))=0 THEN 1 ELSE 0 END`;
  try{
   const steps=[db.prepare('CREATE TABLE '+fence+'(ok INTEGER NOT NULL CHECK(ok=1))'),db.prepare(check).bind(BUSINESS_SCOPE,a.p.sourceSha,a.p.ownerUid),...emergencySchema.map(q=>db.prepare(q)),db.prepare(emergencyInitialInsert),db.prepare('DROP TABLE '+fence)];
   await db.batch(steps);
  }catch{/* Verify exact outcome, never unconditionally retry DDL. */}
  if(!await installed()||!await verified({db,actor,env,now}))return no(409,'checkout_emergency_install_unconfirmed');
  return {ok:true,status:200,alreadyInstalled:false,schemaReady:true,checkoutEnabled:false};
 }catch{return no(409,'checkout_emergency_install_unconfirmed')}
}

