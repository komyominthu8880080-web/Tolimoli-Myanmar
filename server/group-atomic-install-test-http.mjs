// Dedicated TEST-only rehearsal of the exact production atomic installer.
// The production installer source is copied byte-for-byte. No live bindings,
// raw SQL from clients, production credentials, or arbitrary database access.
import {verifiedTestOwner} from './group-migration-rehearsal/test-owner.mjs';
import {SOURCE_COMMIT,clockMs,fixtureStatements,statement,readObjects,schemaHash,fixtureDataHash,readControl,advanceStage,injectedFault} from './group-atomic-install-rehearsal/fixture.mjs';
import {communityInstallDigest,installCommunitySchema} from './group-atomic-install-rehearsal/production-source/community-schema-install.mjs';
import {communityMigrationPlan,inspectCommunityMigration} from './group-atomic-install-rehearsal/production-source/community-migration-plan.mjs';
import {BUSINESS_SCOPE,releaseActive} from './group-atomic-install-rehearsal/production-source/release-gate.mjs';
import {checkoutEnabled} from './group-atomic-install-rehearsal/production-source/zero-stock-opening.mjs';
export const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
// Blue-approved fresh dedicated TEST database UUID; previous QA IDs forbidden.
export const DEDICATED_DB_ID='251a5884-c269-4284-b894-5bd8dd64767a';
export const ATOMIC_SOURCE_SHA='1022f2e61c5ac12c27209abfb1132582bd1bec437ea9adbf8ed663e309920159';
const banned=new Set(['295626e2-9f5c-4dc1-99ab-32a5bcbfb4ad','60e757dd-9344-4213-9367-8bb97be0823a','5c0ad4a1-819d-40c3-987a-002508d5a7a2','8ab6267f-879e-413a-9c63-f2f6dcb98350','2f67e17e-166c-4afa-88ca-b74a78371ad4','4d6c6aa4-6448-4239-9eb4-4af301e09fcd','f2613dde-8420-423c-afdb-843c2016b5fa','7b780a14-f407-434b-9f56-1ef5820f10fa','eaaed1d0-a575-4385-b5fd-1a705124a8c2']);
const BASE_SCHEMA='bc2a4981eb1ecbf090fd0e8e9e7a612e7acdd1b33dc24a7c762f135ff5f49358',BASE_DATA='5cb67ee85feabb4cf969bcadbb9f4ced30f5a925c85e0be060f50d6c0dcdc8c7';
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store,max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const fail=(status,code)=>out(status,{ok:false,code,testOnly:true});
const exact=(c,k)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===k.length&&k.every(x=>Object.hasOwn(c,x));
const prefix='/api/group-atomic-install-test/';
export const atomicQaConfig=env=>UUID.test(DEDICATED_DB_ID)&&!banned.has(DEDICATED_DB_ID)&&env.APP_ENV==='rehearsal'&&env.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&env.QA_COMMUNITY_ATOMIC_ENABLED==='1'&&env.QA_COMMUNITY_ATOMIC_DB_ID===DEDICATED_DB_ID&&!!env.QA_COMMUNITY_ATOMIC_DB?.prepare&&!!env.QA_COMMUNITY_ATOMIC_DB?.batch&&![env.TLM_REHEARSAL_DB,env.TLM_BUSINESS_DB,env.QA_GROUP_MIGRATION_DB,env.QA_GENERAL_VARIANT_DB,env.QA_VARIANT_TOPOLOGY_DB].some(x=>x&&x===env.QA_COMMUNITY_ATOMIC_DB);
async function body(request){if(request.headers.get('content-type')?.split(';')[0]!=='application/json'||!request.body)throw Error('bad');const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,s='';for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>256){await reader.cancel();throw Error('too_large')}s+=decoder.decode(x.value,{stream:true})}const c=JSON.parse(s+decoder.decode());if(!c||Array.isArray(c)||typeof c!=='object')throw Error('bad');return c;}
async function fixtureInput(db,id){
 // Synthetic production-shaped packet fixed only for this exact isolated fixture.
 const actor={uid:'synthetic-owner',scope:BUSINESS_SCOPE,role:'owner',identityVerified:true};
 const packet={ownerUid:actor.uid,databaseId:id,sourceSha:'a'.repeat(64),backupSha:'b'.repeat(64),reviewedCommit:SOURCE_COMMIT,bookmarkSha:'e'.repeat(64),day:new Date(clockMs).toISOString().slice(0,10),approvedAt:clockMs-200};
 const digest=await communityInstallDigest(packet),metadata={archiveSha:packet.sourceSha,reviewedCommit:packet.reviewedCommit,approvalDigest:digest,at:packet.approvedAt};
 // This mock env is never the outer TEST runtime's env and never exposes Live.
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_OWNER_UID:actor.uid,BUSINESS_UI_READY:'1',BUSINESS_COMMUNITY_INSTALL_READY:'1',BUSINESS_COMMUNITY_INSTALL_DB_ID:id,BUSINESS_COMMUNITY_INSTALL_PACKET:JSON.stringify(packet),BUSINESS_COMMUNITY_INSTALL_DIGEST:digest};
 return {id,metadata,plan:await communityMigrationPlan(metadata),input:{db,actor,env,command:{type:'community_schema_install',approvalDigest:digest,confirmInstall:true},now:clockMs}};
}
const conflict={ok:false,phase:'conflict'};
async function state(db,fixture){
 const objects=await readObjects(db);
 if(!objects.length)return {ok:true,phase:'empty'};
 // Unknown/nonempty databases fail before any potentially private row content is read.
 if(await schemaHash(objects)!==BASE_SCHEMA)return conflict;
 const marker=await readControl(db,fixture.id);if(!marker)return conflict;
 if(await fixtureDataHash(db,objects)!==BASE_DATA||await checkoutEnabled(db)||!await releaseActive(db))return conflict;
 const migration=await inspectCommunityMigration(db,fixture.metadata);
 const installed=migration.ok&&migration.state==='installed_fresh_off';
 if(!installed&&migration.state!=='maintenance_fence_required')return conflict;
 if(marker.stage==='ready'&&installed||['loss_recovered','complete'].includes(marker.stage)&&!installed)return conflict;
 return {ok:true,phase:marker.stage,installed};
}
function report(s,f,repeated=false){const complete=s.phase==='complete'&&s.installed===true;
 return out(200,{ok:true,testOnly:true,phase:s.phase,sourceCommit:SOURCE_COMMIT,installerFingerprint:ATOMIC_SOURCE_SHA,planFingerprint:f.plan.schemaSha,fixturePreserved:s.phase!=='empty',faultRollbackVerified:['rollback_verified','loss_recovered','complete'].includes(s.phase),exactMigrationVerified:complete,lostResponseRecovered:['loss_recovered','complete'].includes(s.phase)&&s.installed===true,duplicateRefused:complete,defaultOff:s.installed===true,checkoutBlocked:s.phase!=='empty',releaseRestored:s.phase!=='empty',alreadyVerified:repeated});}
async function batch(db,rows){const r=await db.batch(rows.map(s=>statement(db,s)));if(!Array.isArray(r)||r.length!==rows.length||r.some(x=>x.success!==true))throw Error('qa_batch_unconfirmed');return r;}
async function move(db,from,to,fixture){try{if((await advanceStage(db,from,to))?.stage===to)return true;}catch{}return (await readControl(db,fixture.id))?.stage===to;}
const wrap=(db,batch)=>({prepare:q=>db.prepare(q),batch});
const expectedBatchCount=34;
async function run(db,f){
 let s=await state(db,f);if(!s.ok)return fail(409,'qa_fixture_conflict');
 if(s.phase==='complete')return report(s,f,true);
 if(s.phase==='empty'){
  try{await batch(db,fixtureStatements(f.id));}catch{}
  s=await state(db,f);if(!s.ok||s.phase!=='ready')return fail(503,'qa_fixture_setup_unconfirmed');
 }
 if(s.phase==='ready'){
  let calls=0,expectedFault=false;
  const faultDb=wrap(db,async rows=>{calls++;if(rows.length!==expectedBatchCount)throw Error('qa_unexpected_batch_count');
   const fault=statement(db,injectedFault),copy=[...rows];copy.splice(Math.floor(rows.length/2),0,fault);
   try{return await db.batch(copy);}catch(e){expectedFault=String(e?.message??'').includes('qa_group_intentional_mid_batch_failure');throw e;}
  });
  const result=await installCommunitySchema({...f.input,db:faultDb});
  s=await state(db,f);
  if(result.ok||calls!==1||!expectedFault||!s.ok||s.phase!=='ready'||s.installed)return fail(503,'qa_injected_rollback_unconfirmed');
  if(!await move(db,'ready','rollback_verified',f))return fail(503,'qa_stage_unconfirmed');
  s=await state(db,f);if(!s.ok)return fail(409,'qa_fixture_conflict');
 }
 if(s.phase==='rollback_verified'){
  let calls=0,committed=false;
  if(!s.installed){
   // Exact wrapper batch (no added statements). Suppress only its successful response;
   // installer must recover durable result in the very same request.
   const lostDb=wrap(db,async rows=>{calls++;if(rows.length!==expectedBatchCount)throw Error('qa_unexpected_batch_count');
    const r=await db.batch(rows);if(!Array.isArray(r)||r.length!==rows.length||r.some(x=>x.success!==true))throw Error('qa_batch_unconfirmed');committed=true;throw Error('qa_simulated_lost_install_response');
   });
   const r=await installCommunitySchema({...f.input,db:lostDb});
   if(!r.ok||r.alreadyInstalled!==false||calls!==1||!committed)return fail(503,'qa_exact_recovery_unconfirmed');
  }else{
   // A request may have been interrupted just after commit. Manifest/state readback
   // proves installation; independently recover without ever sending another batch.
   const noBatch=wrap(db,async()=>{calls++;throw Error('qa_repeat_batch_forbidden')});
   const r=await installCommunitySchema({...f.input,db:noBatch});
   if(!r.ok||r.alreadyInstalled!==true||calls!==0)return fail(503,'qa_lost_response_recovery_unconfirmed');
  }
  s=await state(db,f);
  if(!s.ok||s.phase!=='rollback_verified'||!s.installed)return fail(503,'qa_exact_install_unconfirmed');
  if(!await move(db,'rollback_verified','loss_recovered',f))return fail(503,'qa_stage_unconfirmed');
  s=await state(db,f);
 }
 if(!s.ok)return fail(409,'qa_fixture_conflict');
 if(s.phase==='loss_recovered'){
  let calls=0;const noBatch=wrap(db,async()=>{calls++;throw Error('qa_repeat_batch_forbidden')});
  const repeat=await installCommunitySchema({...f.input,db:noBatch});
  if(!repeat.ok||repeat.alreadyInstalled!==true||calls!==0)return fail(503,'qa_repeat_refusal_unconfirmed');
  if(!await move(db,'loss_recovered','complete',f))return fail(503,'qa_stage_unconfirmed');
 }
 s=await state(db,f);return s.ok&&s.phase==='complete'&&s.installed?report(s,f):fail(503,'qa_report_unconfirmed');
}
export async function groupAtomicInstallTestHttp({request,env},options={}){
 const u=new URL(request.url),id=DEDICATED_DB_ID;
 if(u.origin!==TEST_ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==TEST_ORIGIN||request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'||!atomicQaConfig(env))return fail(404,'test_only_unavailable');
 const path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';if(!['status','rehearse'].includes(path))return fail(404,'test_only_unavailable');
 if(!await verifiedTestOwner(request,options))return fail(403,'test_owner_required');
 let c;try{c=await body(request);}catch{return fail(400,'invalid_request')}
 if(path==='status'?!exact(c,[]):!exact(c,['ack'])||c.ack!=='TEST ONLY GROUP ATOMIC INSTALL REHEARSAL')return fail(400,'invalid_request');
 const db=env.QA_COMMUNITY_ATOMIC_DB;
 try{const fixture=await fixtureInput(db,id);if(path==='rehearse')return await run(db,fixture);const s=await state(db,fixture);return s.ok?report(s,fixture,s.phase==='complete'):fail(409,'qa_fixture_conflict');}catch{return fail(503,'qa_rehearsal_unconfirmed')}
}
