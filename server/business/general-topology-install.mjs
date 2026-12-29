// Separately armed, owner-only additive schema install. Never converts products,
// never sets counts, never opens checkout; no arbitrary SQL from requests.
import {generalSchema,generalTopologyNamespace} from './variant-topology-general.mjs';
import {topologyNamespace} from './variant-topology.mjs';
import {BUSINESS_SCOPE,assertActor,releaseActive} from './release-gate.mjs';
import {physicalRecountPending} from './zero-stock-opening.mjs';
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const packetKeys=['ownerUid','sourceSha','backupSha','reviewedCommit','bookmarkSha','day'];
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export const generalInstallDigest=p=>sha(['GENERAL-V2-ADDITIVE-INSTALL',...packetKeys.map(k=>p[k])]);
const no=(status,code)=>({ok:false,status,code});
const schemaRead="SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_topology_*' ORDER BY name";
export async function generalInstallOffer({db,actor,env,now=Date.now()}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||actor.uid!==env.BUSINESS_OWNER_UID||env.BUSINESS_UI_READY!=='1'||env.BUSINESS_VARIANT_GENERAL_INSTALL_READY!=='1'||env.BUSINESS_VARIANT_GENERAL_REVIEW_READY==='1'||env.BUSINESS_VARIANT_GENERAL_CONVERT_READY==='1')return null;
 try{
  const p=JSON.parse(env.BUSINESS_VARIANT_GENERAL_INSTALL_PACKET??'null');
  if(!keys(p,packetKeys)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||p.day!==new Date(now).toISOString().slice(0,10))return null;
  const digest=await generalInstallDigest(p);if(env.BUSINESS_VARIANT_GENERAL_INSTALL_DIGEST!==digest||!await releaseActive(db)||!await physicalRecountPending(db)||(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha!==p.sourceSha||await topologyNamespace(db)!=='installed')return null;
  const state=await generalTopologyNamespace(db);if(state==='installed')return {schemaReady:true};if(state!=='empty')return null;
  return {schemaReady:false,approvalDigest:digest};
 }catch{return null}
}
export async function installGeneralTopologySchema({db,actor,env,command:c,now=Date.now()}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||actor.uid!==env.BUSINESS_OWNER_UID||env.BUSINESS_UI_READY!=='1'||env.BUSINESS_VARIANT_GENERAL_INSTALL_READY!=='1'||env.BUSINESS_VARIANT_GENERAL_REVIEW_READY==='1'||env.BUSINESS_VARIANT_GENERAL_CONVERT_READY==='1')return no(403,'general_install_disabled');
 if(!keys(c,['type','approvalDigest','confirmInstall'])||c.type!=='variant_topology_general_install'||c.confirmInstall!==true||!hex(c.approvalDigest,64))return no(400,'general_install_invalid');
 try{
  const p=JSON.parse(env.BUSINESS_VARIANT_GENERAL_INSTALL_PACKET??'null');
  if(!keys(p,packetKeys)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||p.day!==new Date(now).toISOString().slice(0,10)||await generalInstallDigest(p)!==c.approvalDigest||env.BUSINESS_VARIANT_GENERAL_INSTALL_DIGEST!==c.approvalDigest)return no(409,'general_install_approval_unconfirmed');
  const gate=async()=>await releaseActive(db)&&await physicalRecountPending(db)&&(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha===p.sourceSha;
  if(!await gate()||await topologyNamespace(db)!=='installed')return no(409,'general_install_gate_unconfirmed');
  const state=await generalTopologyNamespace(db);
  if(state==='installed')return {ok:true,status:200,alreadyInstalled:true,checkout:'OFF',schemaReady:true};
  if(state!=='empty')return no(409,'general_install_schema_conflict');
  const before=(await db.prepare(schemaRead).all()).results;
  if(!Array.isArray(before)||before.length===0||before.some(x=>typeof x.sql!=='string'))return no(409,'general_install_schema_conflict');
  const fence='bo_variant_general_install_fence';
  // A CHECK constraint enforces source and exact unchanged v1 schema within
  // the SAME atomic batch, with all general features OFF and no data rewrites.
  const sql="INSERT INTO "+fence+" SELECT CASE WHEN (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=? AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts)) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0) AND (SELECT count(*) FROM sqlite_master WHERE name GLOB 'bo_variant_topology_*')=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM sqlite_master m WHERE m.name=json_extract(j.value,'$.name') AND m.type=json_extract(j.value,'$.type') AND m.sql=json_extract(j.value,'$.sql'))) AND (SELECT count(*) FROM sqlite_master WHERE name GLOB 'bo_variant_general_*')=1 THEN 1 ELSE 0 END";
  const raw=JSON.stringify(before);
  const steps=[db.prepare('CREATE TABLE '+fence+'(ok INTEGER NOT NULL CHECK(ok=1))'),db.prepare(sql).bind(BUSINESS_SCOPE,p.sourceSha,raw,raw),...generalSchema.map(q=>db.prepare(q)),db.prepare('DROP TABLE '+fence)];
  try{const r=await db.batch(steps);if(!r.every(x=>x.success===true))throw Error('unconfirmed_batch');}catch{/* verify exact outcome; NEVER blindly retry */}
  if(await generalTopologyNamespace(db)!=='installed'||await topologyNamespace(db)!=='installed'||!await gate())return no(409,'general_install_schema_unconfirmed');
  if(JSON.stringify((await db.prepare(schemaRead).all()).results)!==raw)return no(409,'general_install_v1_changed');
  return {ok:true,status:200,alreadyInstalled:false,checkout:'OFF',schemaReady:true};
 }catch{return no(409,'general_install_schema_unconfirmed')}
}
