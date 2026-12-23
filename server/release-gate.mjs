export const BUSINESS_SCOPE='tolimoli-business-rehearsal-v1';
export const BUSINESS_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
// Internal server contract only; HTTP bodies must never supply actor or gate.
export const assertActor=(a,role)=>a?.scope===BUSINESS_SCOPE&&a?.role===role&&a?.identityVerified===true&&typeof a.uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(a.uid);
export async function releaseActive(db){
 const r=await db.prepare(`SELECT 1 AS ready WHERE (SELECT COUNT(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?)
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`).bind(BUSINESS_SCOPE).first();
 return r?.ready===1;
}
