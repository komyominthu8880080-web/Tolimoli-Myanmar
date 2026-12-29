// Owner-only exact bounded one-time Group schema installation.
// Must remain disabled until isolated hosted D1 verification and exact operator approval.
import {assertActor,BUSINESS_SCOPE,releaseActive} from './release-gate.mjs';
import {physicalRecountPending} from './zero-stock-opening.mjs';
import {communityMigrationPlan,communityMigrationNames,inspectCommunityMigration} from './community-migration-plan.mjs';
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const packetKeys=['ownerUid','databaseId','sourceSha','backupSha','reviewedCommit','bookmarkSha','day','approvedAt'];
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export const communityInstallDigest=p=>sha(['COMMUNITY-ADDITIVE-INSTALL-v1',...packetKeys.map(k=>p[k])]);
const no=(status,code)=>({ok:false,status,code});
const allowed=(actor,env)=>assertActor(actor,'owner')&&env.APP_ENV==='production'&&env.BUSINESS_RELEASE_SCOPE===BUSINESS_SCOPE&&actor.uid===env.BUSINESS_OWNER_UID&&env.BUSINESS_UI_READY==='1'&&env.BUSINESS_COMMUNITY_INSTALL_READY==='1'&&env.BUSINESS_COMMUNITY_READY!=='1';
async function approved(actor,env,now){
 const p=JSON.parse(env.BUSINESS_COMMUNITY_INSTALL_PACKET??'null');
 if(!keys(p,packetKeys)||p.ownerUid!==actor.uid||p.databaseId!==env.BUSINESS_COMMUNITY_INSTALL_DB_ID||!(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/).test(p.databaseId)||!hex(p.sourceSha,64)||!hex(p.backupSha,64)||!hex(p.reviewedCommit,40)||!hex(p.bookmarkSha,64)||p.day!==new Date(now).toISOString().slice(0,10)||!Number.isSafeInteger(p.approvedAt)||p.approvedAt<=0||p.approvedAt>now||now-p.approvedAt>7200000)return null;
 const digest=await communityInstallDigest(p);
 if(env.BUSINESS_COMMUNITY_INSTALL_DIGEST!==digest)return null;
 return {p,digest,metadata:{archiveSha:p.sourceSha,reviewedCommit:p.reviewedCommit,approvalDigest:digest,at:p.approvedAt}};
}
const gateSQL="(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=? AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts)) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0)";
export async function communityInstallOffer({db,actor,env,now=Date.now()}){
 if(!allowed(actor,env))return null;
 try{
  const a=await approved(actor,env,now);
  if(!a||!await releaseActive(db)||!await physicalRecountPending(db)||(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha!==a.p.sourceSha)return null;
  const s=await inspectCommunityMigration(db,a.metadata);
  if(s.ok&&s.state==='installed_fresh_off')return {schemaReady:true};
  if(s.state!=='maintenance_fence_required')return null;
  return {schemaReady:false,approvalDigest:a.digest};
 }catch{return null}
}
export async function communityInstallStatus({db,actor,env,command:c,now=Date.now()}){
 if(!keys(c,['type'])||c.type!=='community_schema_install_status')return no(400,'community_install_invalid');
 const offer=await communityInstallOffer({db,actor,env,now});
 return offer?{ok:true,status:200,...offer}:no(403,'community_install_disabled');
}
const fenced='bo_community_install_fence',ddl='CREATE TABLE '+fenced+'(ok INTEGER NOT NULL CHECK(ok=1))',drop='DROP TABLE '+fenced;
const nsCount="(SELECT count(*) FROM sqlite_master WHERE lower(name) GLOB 'bo_community_*')";
export async function installCommunitySchema({db,actor,env,command:c,now=Date.now()}){
 if(!allowed(actor,env))return no(403,'community_install_disabled');
 if(!keys(c,['type','approvalDigest','confirmInstall'])||c.type!=='community_schema_install'||c.confirmInstall!==true||!hex(c.approvalDigest,64))return no(400,'community_install_invalid');
 try{
  const a=await approved(actor,env,now);
  if(!a||a.digest!==c.approvalDigest)return no(409,'community_install_approval_unconfirmed');
  const {p,metadata}=a;
  const checkpoint=async()=>await releaseActive(db)&&await physicalRecountPending(db)&&(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha===p.sourceSha;
  if(!await checkpoint())return no(409,'community_install_gate_unconfirmed');
  const initial=await inspectCommunityMigration(db,metadata);
  if(initial.ok&&initial.state==='installed_fresh_off')return {ok:true,status:200,alreadyInstalled:true,community:'OFF',checkout:'OFF'};
  if(initial.state!=='maintenance_fence_required')return no(409,'community_install_namespace_conflict');
  const plan=await communityMigrationPlan(metadata);
  // Initial CHECK protects existing active phase; frozen and restore are inside
  // SAME transaction as exact plan. A fault aborts the full batch and old active phase remains.
  const startFence='INSERT INTO '+fenced+' SELECT CASE WHEN '+gateSQL+' AND '+nsCount+'=1 THEN 1 ELSE 0 END';
  // Final CHECK proves original active gate restored, original source and OFF checkout
  // and the exact manifest from the guard-protected plan; fence must be removed before response.
  const endFence='INSERT INTO '+fenced+' SELECT CASE WHEN '+gateSQL+' AND '+nsCount+'=? AND EXISTS(SELECT 1 FROM bo_community_migration_manifest WHERE singleton=1 AND revision=? AND scope=? AND schema_sha=? AND release_source_sha=? AND reviewed_commit=? AND approval_digest=? AND installed_at=?) AND EXISTS(SELECT 1 FROM bo_community_config WHERE singleton=1 AND enabled=0 AND version=0) THEN 1 ELSE 0 END';
  const statements=[db.prepare(ddl),db.prepare(startFence).bind(BUSINESS_SCOPE,p.sourceSha),db.prepare("UPDATE bo_release_gate SET phase='frozen' WHERE singleton=1 AND phase='active' AND source_sha=?").bind(p.sourceSha),db.prepare(drop),...plan.statements.map(x=>x.params.length?db.prepare(x.sql).bind(...x.params):db.prepare(x.sql)),db.prepare("UPDATE bo_release_gate SET phase='active' WHERE singleton=1 AND phase='frozen' AND source_sha=?").bind(p.sourceSha),db.prepare(ddl),db.prepare(endFence).bind(BUSINESS_SCOPE,p.sourceSha,communityMigrationNames.length+1,plan.revision,BUSINESS_SCOPE,plan.schemaSha,p.sourceSha,p.reviewedCommit,a.digest,p.approvedAt),db.prepare(drop)];
  try{
   const results=await db.batch(statements);
   if(!Array.isArray(results)||results.length!==statements.length||results.some(x=>x.success!==true))throw Error('community_install_batch_unconfirmed');
  }catch{/* NEVER repeat uncertain writes. Read exact durable outcome. */}
  const after=await inspectCommunityMigration(db,metadata);
  if(!after.ok||after.state!=='installed_fresh_off'||!await checkpoint())return no(409,'community_install_schema_unconfirmed');
  return {ok:true,status:200,alreadyInstalled:false,community:'OFF',checkout:'OFF'};
 }catch{return no(409,'community_install_schema_unconfirmed')}
}
