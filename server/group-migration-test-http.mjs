// Dedicated synthetic D1 rehearsal. No production/other TEST database binding,
// no real account invitations, no arbitrary SQL, no migration API in Live.
import {verifiedTestOwner} from './group-migration-rehearsal/test-owner.mjs';
import {SOURCE_COMMIT,metadata,fixtureStatements,statement,readObjects,schemaHash,fixtureDataHash,readControl,advanceStage,injectedFault} from './group-migration-rehearsal/fixture.mjs';
import {communityMigrationPlan,inspectCommunityMigration} from './group-migration-rehearsal/production-source/community-migration-plan.mjs';
import {checkoutEnabled} from './group-migration-rehearsal/production-source/zero-stock-opening.mjs';
export const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const DEDICATED_DB_ID='295626e2-9f5c-4dc1-99ab-32a5bcbfb4ad';
const BASE_SCHEMA='22babd195454832220550d3a6a127a3942c591a2cf5fe70265930edc8b31285c',BASE_DATA='cc682b89b447d48401e7f3b3a70b16dd000f0981d7488b438d6fa338730e5ee1';
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store,max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const fail=(status,code)=>out(status,{ok:false,code,testOnly:true});
const exact=(c,k)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===k.length&&k.every(x=>Object.hasOwn(c,x));
const prefix='/api/group-migration-test/';
export const testConfig=env=>env.APP_ENV==='rehearsal'&&env.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&env.QA_GROUP_MIGRATION_ENABLED==='1'&&env.QA_GROUP_MIGRATION_DB_ID===DEDICATED_DB_ID&&!!env.QA_GROUP_MIGRATION_DB?.prepare&&!!env.QA_GROUP_MIGRATION_DB?.batch;
async function body(request){if(request.headers.get('content-type')?.split(';')[0]!=='application/json'||!request.body)throw Error('bad');const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,s='';for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>256){await reader.cancel();throw Error('too_large')}s+=decoder.decode(x.value,{stream:true})}const c=JSON.parse(s+decoder.decode());if(!c||Array.isArray(c)||typeof c!=='object')throw Error('bad');return c;}
const afterEmpty={ok:true,phase:'empty'};
const conflict={ok:false,phase:'conflict'};
async function state(db,plan){
 const objects=await readObjects(db);
 if(!objects.length)return afterEmpty;
 // Unknown unrelated databases are rejected using schema-only metadata first.
 // Never read row contents before exact known synthetic schema and marker.
 if(await schemaHash(objects)!==BASE_SCHEMA)return conflict;
 const marker=await readControl(db,DEDICATED_DB_ID);if(!marker)return conflict;
 if(await fixtureDataHash(db,objects)!==BASE_DATA||await checkoutEnabled(db))return conflict;
 const m=await inspectCommunityMigration(db,metadata);
 if(!m.ok||!['empty_frozen','installed_fresh_off'].includes(m.state))return conflict;
 if(marker.stage==='ready'&&m.state!=='empty_frozen'||marker.stage==='complete'&&m.state!=='installed_fresh_off')return conflict;
 return {ok:true,phase:marker.stage,installed:m.state==='installed_fresh_off',schemaSha:plan.schemaSha};
}
function report(s,plan,repeat=false){
 const rollbackVerified=['rollback_verified','complete'].includes(s.phase),complete=s.phase==='complete'&&s.installed===true;
 return out(200,{ok:true,testOnly:true,phase:s.phase,sourceCommit:SOURCE_COMMIT,planFingerprint:plan.schemaSha,fixturePreserved:s.phase!=='empty',faultRollbackVerified:rollbackVerified,exactMigrationVerified:complete,duplicateRefused:complete,defaultOff:complete,checkoutBlocked:s.phase!=='empty',alreadyVerified:repeat});
}
async function batch(db,rows){
 const results=await db.batch(rows.map(s=>statement(db,s)));
 if(!Array.isArray(results)||results.length!==rows.length||results.some(x=>x?.success===false))throw Error('qa_batch_unconfirmed');return results;
}
async function move(db,from,to){
 try{const r=await advanceStage(db,from,to);if(r?.stage===to)return true;}catch{}
 const s=await readControl(db,DEDICATED_DB_ID);return s?.stage===to||s?.stage==='complete';
}
async function run(db,plan){
 let s=await state(db,plan);if(!s.ok)return fail(409,'qa_fixture_conflict');
 if(s.phase==='complete')return report(s,plan,true);
 if(s.phase==='empty'){
  // Guard inside initial batch also rejects a namespace introduced after
  // the metadata read. No DROP/ALTER or repair of unknown objects.
  try{await batch(db,fixtureStatements(DEDICATED_DB_ID));}catch{}
  s=await state(db,plan);if(!s.ok||s.phase==='empty')return fail(503,'qa_fixture_setup_unconfirmed');
 }
 if(s.phase==='ready'){
  if(s.installed)return fail(409,'qa_stage_conflict');
  const rows=[...plan.statements];rows.splice(Math.floor(rows.length/2),0,injectedFault);
  let correctFault=false;try{await batch(db,rows);}catch(e){correctFault=String(e?.message??'').includes('qa_group_intentional_mid_batch_failure');}
  s=await state(db,plan);
  if(!correctFault||!s.ok||s.phase!=='ready'||s.installed)return fail(503,'qa_injected_rollback_unconfirmed');
  if(!await move(db,'ready','rollback_verified'))return fail(503,'qa_stage_unconfirmed');
  s=await state(db,plan);if(!s.ok)return fail(409,'qa_fixture_conflict');
 }
 if(s.phase==='complete')return report(s,plan,true);
 if(s.phase!=='rollback_verified')return fail(409,'qa_stage_conflict');
 // Lost response recovery: exact installed_fresh_off readback is sufficient
 // to avoid reapplying the migration; rollback proof was persisted first.
 if(!s.installed){
  try{await batch(db,plan.statements);}catch{}
  s=await state(db,plan);if(!s.ok||!s.installed)return fail(503,'qa_exact_migration_unconfirmed');
 }
 if(s.phase==='complete')return report(s,plan,true);
 // Repeat the exact same batch only in this dedicated synthetic DB. It must
 // fail because the objects already exist, leaving all prior state intact.
 let repeatRejected=false;try{await batch(db,plan.statements);}catch(e){const message=String(e?.message??'');repeatRejected=/bo_community_config.*already exists|already exists.*bo_community_config/i.test(message);}
 s=await state(db,plan);
 if(!repeatRejected||!s.ok||!s.installed||s.phase!=='rollback_verified')return fail(503,'qa_repeat_refusal_unconfirmed');
 if(!await move(db,'rollback_verified','complete'))return fail(503,'qa_stage_unconfirmed');
 s=await state(db,plan);return s.ok&&s.phase==='complete'&&s.installed?report(s,plan):fail(503,'qa_report_unconfirmed');
}
export async function groupMigrationTestHttp({request,env},options={}){
 const u=new URL(request.url);if(u.origin!==TEST_ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==TEST_ORIGIN||request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'||!testConfig(env))return fail(404,'test_only_unavailable');
 const path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';if(!['status','rehearse'].includes(path))return fail(404,'test_only_unavailable');
 if(!await verifiedTestOwner(request,options))return fail(403,'test_owner_required');
 let c;try{c=await body(request);}catch{return fail(400,'invalid_request')}
 if(path==='status'?!exact(c,[]):!exact(c,['ack'])||c.ack!=='TEST ONLY GROUP MIGRATION REHEARSAL')return fail(400,'invalid_request');
 const db=env.QA_GROUP_MIGRATION_DB;
 try{const plan=await communityMigrationPlan(metadata);if(path==='rehearse')return await run(db,plan);const s=await state(db,plan);return s.ok?report(s,plan,s.phase==='complete'):fail(409,'qa_fixture_conflict');}catch{return fail(503,'qa_rehearsal_unconfirmed')}
}
