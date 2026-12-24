// Offline release operator planning only. Not imported by the HTTP runtime.
// Produces an immutable, additive D1 batch description; DOES NOT execute SQL.
import {communitySchema,COMMUNITY_POLICY} from './community.mjs';
import {BUSINESS_SCOPE} from './release-gate.mjs';
const manifestName='bo_community_migration_manifest';
const guardName='bo_community_migration_guard';
const revision='community-v1';
const nameRE=/^CREATE\s+(?:UNIQUE\s+)?(TABLE|INDEX|TRIGGER)\s+(bo_community_[a-z0-9_]+)\b/i;
const scopePrefix="lower(name) GLOB 'bo_community_*'";
const normalizeSQL=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const hex=(x,n)=>typeof x==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(x);
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const names=communitySchema.flatMap(statement=>{const m=nameRE.exec(statement);return m?[m[2]]:[]});
if(names.length!==new Set(names).size||communitySchema.some(s=>!nameRE.test(s)&&!/^INSERT INTO bo_community_config VALUES\(1,0,0,'community-consent-v1'\)$/.test(s)))throw Error('unexpected_community_schema');
const manifestSQL=`CREATE TABLE ${manifestName}(singleton INTEGER PRIMARY KEY CHECK(singleton=1),revision TEXT NOT NULL CHECK(revision='${revision}'),scope TEXT NOT NULL CHECK(scope='${BUSINESS_SCOPE}'),schema_sha TEXT NOT NULL CHECK(length(schema_sha)=64),release_source_sha TEXT NOT NULL CHECK(length(release_source_sha)=64),reviewed_commit TEXT NOT NULL CHECK(length(reviewed_commit)=40),approval_digest TEXT NOT NULL CHECK(length(approval_digest)=64),installed_at INTEGER NOT NULL CHECK(installed_at>0))`;
const immutableUpdate=`CREATE TRIGGER bo_community_migration_no_update BEFORE UPDATE ON ${manifestName} BEGIN SELECT RAISE(ABORT,'immutable_community_migration_manifest'); END`;
const immutableDelete=`CREATE TRIGGER bo_community_migration_no_delete BEFORE DELETE ON ${manifestName} BEGIN SELECT RAISE(ABORT,'immutable_community_migration_manifest'); END`;
const allNames=[...names,manifestName,guardName,'bo_community_migration_no_update','bo_community_migration_no_delete'].sort();
const quotedNames=allNames.map(n=>"'"+n+"'").join(',');
const releaseCheck=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='frozen' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=NEW.release_source_sha AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const guardSQL=`CREATE TRIGGER ${guardName} BEFORE INSERT ON ${manifestName} BEGIN
 SELECT CASE WHEN NOT (${releaseCheck}) THEN RAISE(ABORT,'community_migration_scope_or_fence_unconfirmed') END;
 SELECT CASE WHEN (SELECT count(*) FROM sqlite_master WHERE ${scopePrefix})<>${allNames.length} OR EXISTS(SELECT 1 FROM sqlite_master WHERE ${scopePrefix} AND name NOT IN(${quotedNames})) THEN RAISE(ABORT,'community_namespace_collision') END;
 SELECT CASE WHEN (SELECT count(*) FROM bo_community_config)<>1 OR NOT EXISTS(SELECT 1 FROM bo_community_config WHERE singleton=1 AND enabled=0 AND version=0 AND policy='${COMMUNITY_POLICY}') OR EXISTS(SELECT 1 FROM bo_community_requests) OR EXISTS(SELECT 1 FROM bo_community_members) OR EXISTS(SELECT 1 FROM bo_community_posts) OR EXISTS(SELECT 1 FROM bo_community_reports) OR EXISTS(SELECT 1 FROM bo_community_receipts) THEN RAISE(ABORT,'community_migration_not_fresh_off') END;
 END`;
const statements=Object.freeze([...communitySchema,manifestSQL,immutableUpdate,immutableDelete,guardSQL]);
const schemaObjects=Object.freeze(statements.flatMap(sql=>{const m=nameRE.exec(sql);return m?[Object.freeze({type:m[1].toLowerCase(),name:m[2],sql:normalizeSQL(sql)})]:[]}).sort((a,b)=>a.name.localeCompare(b.name)));
export const communityMigrationNames=Object.freeze([...allNames]);
const schemaFingerprint=()=>digest(JSON.stringify(statements));
const valuesValid=x=>x&&hex(x.reviewedCommit,40)&&hex(x.archiveSha,64)&&hex(x.approvalDigest,64)&&Number.isSafeInteger(x.at)&&x.at>0;
// Exact reviewed metadata is bound, never interpolated into SQL. A later operator
// may use all statements in a single authorized D1 batch; no apply function here.
export async function communityMigrationPlan(metadata){
 if(!valuesValid(metadata))throw Error('invalid_community_migration_metadata');
 const schemaSha=await schemaFingerprint();
 const rows=statements.map(sql=>Object.freeze({sql,params:Object.freeze([])}));
 rows.push(Object.freeze({sql:`INSERT INTO ${manifestName}(singleton,revision,scope,schema_sha,release_source_sha,reviewed_commit,approval_digest,installed_at) VALUES(1,?,?,?,?,?,?,?)`,params:Object.freeze([revision,BUSINESS_SCOPE,schemaSha,metadata.archiveSha,metadata.reviewedCommit,metadata.approvalDigest,metadata.at])}));
 return Object.freeze({revision,scope:BUSINESS_SCOPE,schemaSha,names:communityMigrationNames,statements:Object.freeze(rows)});
}
// Metadata/schema-only preflight; no record content or D1 writes. Read verification
// is not authorization. Recheck the exact approved frozen source at batch commit.
export async function inspectCommunityMigration(db,metadata){
 if(!db?.prepare||!valuesValid(metadata))return {ok:false,state:'invalid_metadata'};
 try{
  const release=await db.prepare("SELECT g.phase,g.source_sha,g.archive_verified,g.writer_fence_verified, (SELECT count(*) FROM bo_scope) AS scope_count, (SELECT marker FROM bo_scope LIMIT 1) AS marker, (SELECT count(*) FROM bo_opening_movements) AS movements,json_array_length(r.counts) AS counts FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1").first();
  if(!release||release.scope_count!==1||release.marker!==BUSINESS_SCOPE||release.source_sha!==metadata.archiveSha||release.archive_verified!==1||release.writer_fence_verified!==1||!(release.counts>0)||release.movements!==release.counts)return {ok:false,state:'scope_or_opening_unconfirmed'};
  const objects=(await db.prepare("SELECT type,name,sql FROM sqlite_master WHERE "+scopePrefix+" ORDER BY name").all()).results;
  if(!objects.length)return {ok:release.phase==='frozen',state:release.phase==='frozen'?'empty_frozen':'maintenance_fence_required'};
  const found=objects.map(x=>({type:x.type,name:x.name,sql:normalizeSQL(x.sql)})).sort((a,b)=>a.name.localeCompare(b.name));
  if(JSON.stringify(found)!==JSON.stringify(schemaObjects))return {ok:false,state:'namespace_conflict'};
  const record=await db.prepare(`SELECT revision,scope,schema_sha,release_source_sha,reviewed_commit,approval_digest,installed_at FROM ${manifestName} WHERE singleton=1`).first();
  if(!record||record.revision!==revision||record.scope!==BUSINESS_SCOPE||record.schema_sha!==await schemaFingerprint()||record.release_source_sha!==metadata.archiveSha||record.reviewed_commit!==metadata.reviewedCommit||record.approval_digest!==metadata.approvalDigest||record.installed_at!==metadata.at)return {ok:false,state:'manifest_mismatch'};
  const config=await db.prepare("SELECT enabled,version,policy FROM bo_community_config WHERE singleton=1").first();
  if(!config||config.policy!==COMMUNITY_POLICY||![0,1].includes(config.enabled)||!Number.isSafeInteger(config.version)||config.version<0)return {ok:false,state:'invalid_config'};
  const counts=await db.prepare("SELECT (SELECT count(*) FROM bo_community_requests) requests,(SELECT count(*) FROM bo_community_members) members,(SELECT count(*) FROM bo_community_posts) posts,(SELECT count(*) FROM bo_community_reports) reports,(SELECT count(*) FROM bo_community_receipts) receipts").first();
  if(!counts||Object.values(counts).some(x=>!Number.isSafeInteger(x)||x<0))return {ok:false,state:'namespace_unconfirmed'};
  const fresh=config.enabled===0&&config.version===0&&Object.values(counts).every(x=>x===0);
  return {ok:true,state:fresh?'installed_fresh_off':config.enabled===0?'installed_paused':'installed_active',version:config.version,counts};
 }catch{return {ok:false,state:'migration_inspection_unconfirmed'};}
}
