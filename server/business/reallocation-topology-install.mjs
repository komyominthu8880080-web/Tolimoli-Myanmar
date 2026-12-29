// Separately armed, owner-only additive schema install. Never converts products,
// never sets counts, never opens checkout; no arbitrary SQL from requests.
import {reallocationSchema,reallocationNamespace} from './variant-stock-reallocation.mjs';
import {historyTopologyNamespace} from './variant-topology-history.mjs';
import {generalTopologyNamespace} from './variant-topology-general.mjs';
import {topologyNamespace} from './variant-topology.mjs';
import {BUSINESS_SCOPE,assertActor,releaseActive} from './release-gate.mjs';
import {physicalRecountPending} from './zero-stock-opening.mjs';
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const packetKeys=['ownerUid','sourceSha','backupSha','reviewedCommit','bookmarkSha','day'];
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export const reallocationInstallDigest=p=>sha(['REALLOCATION-V4-ADDITIVE-INSTALL',...packetKeys.map(k=>p[k])]);
const no=(status,code)=>({ok:false,status,code});
const schemaRead="SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_topology_*' OR name GLOB 'bo_variant_general_*' OR name GLOB 'bo_variant_history_*' ORDER BY name";
const manifest=env=>{try{const m=JSON.parse(env.BUSINESS_VARIANT_REALLOCATION_POLICY??'null');return keys(m,['installPacket','installDigest'])?m:null}catch{return null}};
export async function reallocationInstallOffer({db,actor,env,now=Date.now()}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||actor.uid!==env.BUSINESS_OWNER_UID||env.BUSINESS_UI_READY!=='1'||!manifest(env)||env.BUSINESS_VARIANT_GENERAL_REVIEW_READY==='1'||env.BUSINESS_VARIANT_GENERAL_CONVERT_READY==='1')return null;
 try{
  const p=manifest(env)?.installPacket;
  if(!keys(p,packetKeys)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||p.day!==new Date(now).toISOString().slice(0,10))return null;
  const digest=await reallocationInstallDigest(p);if(manifest(env)?.installDigest!==digest||!await releaseActive(db)||!await physicalRecountPending(db)||(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha!==p.sourceSha||await topologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed'||await historyTopologyNamespace(db)!=='installed')return null;
  const state=await reallocationNamespace(db);if(state==='installed')return {schemaReady:true,kind:'reallocation'};if(state!=='empty')return null;
  return {schemaReady:false,approvalDigest:digest,kind:'reallocation'};
 }catch{return null}
}
export async function installReallocationSchema({db,actor,env,command:c,now=Date.now()}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||actor.uid!==env.BUSINESS_OWNER_UID||env.BUSINESS_UI_READY!=='1'||!manifest(env)||env.BUSINESS_VARIANT_GENERAL_REVIEW_READY==='1'||env.BUSINESS_VARIANT_GENERAL_CONVERT_READY==='1')return no(403,'reallocation_install_disabled');
 if(!keys(c,['type','approvalDigest','confirmInstall'])||c.type!=='variant_topology_reallocation_install'||c.confirmInstall!==true||!hex(c.approvalDigest,64))return no(400,'reallocation_install_invalid');
 try{
  const p=manifest(env)?.installPacket;
  if(!keys(p,packetKeys)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||p.day!==new Date(now).toISOString().slice(0,10)||await reallocationInstallDigest(p)!==c.approvalDigest||manifest(env)?.installDigest!==c.approvalDigest)return no(409,'reallocation_install_approval_unconfirmed');
  const gate=async()=>await releaseActive(db)&&await physicalRecountPending(db)&&(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha===p.sourceSha;
  if(!await gate()||await topologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed'||await historyTopologyNamespace(db)!=='installed')return no(409,'reallocation_install_gate_unconfirmed');
  const state=await reallocationNamespace(db);
  if(state==='installed')return {ok:true,status:200,alreadyInstalled:true,checkout:'OFF',schemaReady:true};
  if(state!=='empty')return no(409,'reallocation_install_schema_conflict');
  const before=(await db.prepare(schemaRead).all()).results;
  if(!Array.isArray(before)||before.length===0||before.some(x=>typeof x.sql!=='string'))return no(409,'reallocation_install_schema_conflict');
  const fence='bo_variant_reallocation_install_fence';
  // A CHECK constraint enforces source and exact unchanged v1/v2/v3 schema within
  // the SAME atomic batch, with all color conversion features OFF and no data rewrites.
  const sql="INSERT INTO "+fence+" SELECT CASE WHEN (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=? AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts)) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0) AND (SELECT count(*) FROM sqlite_master WHERE name GLOB 'bo_variant_topology_*' OR name GLOB 'bo_variant_general_*' OR name GLOB 'bo_variant_history_*')=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM sqlite_master m WHERE m.name=json_extract(j.value,'$.name') AND m.type=json_extract(j.value,'$.type') AND m.sql=json_extract(j.value,'$.sql'))) AND (SELECT count(*) FROM sqlite_master WHERE name GLOB 'bo_variant_reallocation_*')=1 THEN 1 ELSE 0 END";
  const raw=JSON.stringify(before);
  const steps=[db.prepare('CREATE TABLE '+fence+'(ok INTEGER NOT NULL CHECK(ok=1))'),db.prepare(sql).bind(BUSINESS_SCOPE,p.sourceSha,raw,raw),...reallocationSchema.map(q=>db.prepare(q)),db.prepare('DROP TABLE '+fence)];
  try{const r=await db.batch(steps);if(!r.every(x=>x.success===true))throw Error('unconfirmed_batch');}catch{/* verify exact outcome; NEVER blindly retry */}
  if(await reallocationNamespace(db)!=='installed'||await topologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed'||await historyTopologyNamespace(db)!=='installed'||!await gate())return no(409,'reallocation_install_schema_unconfirmed');
  if(JSON.stringify((await db.prepare(schemaRead).all()).results)!==raw)return no(409,'reallocation_install_prior_schema_changed');
  return {ok:true,status:200,alreadyInstalled:false,checkout:'OFF',schemaReady:true};
 }catch{return no(409,'reallocation_install_schema_unconfirmed')}
}
