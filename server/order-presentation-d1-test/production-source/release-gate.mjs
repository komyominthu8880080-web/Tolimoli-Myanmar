import {releaseSealSchema} from './release-gate-seal.mjs';
export const BUSINESS_SCOPE='tolimoli-business-live-v1';
export const BUSINESS_ORIGIN='https://www.tolimolimyanmar.com';
// Internal server contract only; HTTP bodies must never supply actor or gate.
export const assertActor=(a,role)=>a?.scope===BUSINESS_SCOPE&&a?.role===role&&a?.identityVerified===true&&typeof a.uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(a.uid);
export const legacyReleaseSQL=`SELECT 1 AS ready WHERE (SELECT COUNT(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
// Require the exact sealed schema on the cheap path: absent/altered guards
// fall back to the previous full proof, rather than trusting a stale seal.
const schemaCases=releaseSealSchema.map(q=>{const name=/^CREATE (?:TABLE|TRIGGER) (\w+)/.exec(q)[1];return [name,q]});
const exactSealSchemaSQL="(SELECT count(*) FROM sqlite_master WHERE CASE name "+schemaCases.map(()=>"WHEN ? THEN sql=?").join(" ")+" ELSE 0 END)="+schemaCases.length;
export const sealedReleaseParams=[...schemaCases.flat(),BUSINESS_SCOPE];
// The installation verifies the full original predicate and seals both opening
// tables atomically. Always re-read current phase, scope, archive/fence and
// source/receipt binding: never cache release state across requests or writes.
// Existing transaction/write triggers retain their full original validation.
export const sealedReleaseSQL=`SELECT CASE WHEN NOT (${exactSealSchemaSQL}) THEN -1 WHEN (SELECT COUNT(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha
 WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=p.source_sha
 AND json_array_length(r.counts)>0 AND json_array_length(r.counts)=p.movement_count)
 THEN 1 ELSE 0 END AS ready FROM bo_release_proof_v1 p WHERE p.singleton=1`;
export async function releaseActive(db){
 try{
  const sealed=await db.prepare(sealedReleaseSQL).bind(...sealedReleaseParams).first();
  if(sealed!=null&&sealed.ready!==-1)return sealed.ready===1;
 }catch(e){
  // Old deployments and unsealed test/migration databases still use the exact
  // original predicate. Never treat any other query error as readiness.
  if(!/no such table:\s*(?:main\.)?bo_release_proof_v1\b/i.test(String(e?.message??e)))throw e;
 }
 const r=await db.prepare(legacyReleaseSQL).bind(BUSINESS_SCOPE).first();
 return r?.ready===1;
}
