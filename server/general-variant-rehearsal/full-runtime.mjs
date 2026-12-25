// Fixed exact candidate installer and runtime rehearsal on prior cost fixture.
// Namespace adapter transforms schema identifiers only; never reads/writes other tables.
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from './runtime-source/release-gate.mjs';
import {variantTopologyMigrationPlan,topologyNamespace} from './runtime-source/variant-topology.mjs';
import {generalPolicy,generalTopologyNamespace} from './runtime-source/variant-topology-general.mjs';
import {installGeneralTopologySchema,generalInstallDigest} from './runtime-source/general-topology-install.mjs';
import {boundedAdmin} from './runtime-source/bounded-admin.mjs';
const prefix='qa_cost25_',ctl=prefix+'runtime_control',CANDIDATE='e3d703a95a4439a6a1e1688618b9354e7e9705f9',owner='SYNTHETIC-COST-OWNER',source='a'.repeat(64),now=1798156800000;
const colors=[{name:'Clear',counted:1},{name:'Pink',counted:0}];
const actor={scope:BUSINESS_SCOPE,role:'owner',uid:owner,identityVerified:true};
const aliases=Array.from({length:4},(_,i)=>({oldId:i%2?'COST-OLD-'+i:'COST-P'+(i+4),oldSku:i%2?'COST-SKU-'+(i+4):'COST-OLD-SKU-'+i,currentId:'COST-P'+(i+4),currentSku:'COST-SKU-'+(i+4),count:1}));
const base={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',BUSINESS_OWNER_UID:owner,BUSINESS_VARIANT_GENERAL_SOURCE_SHA:source,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:CANDIDATE,BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:JSON.stringify(aliases)};
const policy=t=>generalPolicy({...base,BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(t).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'4'},actor,t);
const op=n=>'OP-'+String(n).padStart(32,'0');
const ns=q=>q.replace(/\bbo_[a-z_]+/g,x=>prefix+x);
const de=x=>x.replaceAll(prefix+'bo_','bo_');
const ensure=(v,c)=>{if(!v)throw Error('qa_'+c);};
const first=async(db,q,...p)=>(await (p.length?db.prepare(q).bind(...p):db.prepare(q)).all()).results?.[0];
const all=async(db,q,...p)=>(await (p.length?db.prepare(q).bind(...p):db.prepare(q)).all()).results;
const exec=async(db,q,...p)=>(p.length?db.prepare(q).bind(...p):db.prepare(q)).run();
function adapter(db){
 const meter={reads:0,writes:0,known:true,failedBatches:0};
 const record=(q,r)=>{const m=r.meta;if(Number.isFinite(m?.rows_read)&&Number.isFinite(m?.rows_written)){meter.reads+=m.rows_read;meter.writes+=m.rows_written;}else meter.known=false;
  if(q.includes('sqlite_master')&&Array.isArray(r.results))return {...r,results:r.results.map(row=>row.name&&row.sql?{...row,name:de(row.name),sql:de(row.sql)}:row)};return r;};
 const stmt=(q,p=[])=>{const raw=p.length?db.prepare(ns(q)).bind(...p):db.prepare(ns(q));return {q,raw,bind:(...a)=>stmt(q,q.includes('install_fence')?a.map((x,i)=>i>=2?ns(x):x):a),all:async()=>record(q,await raw.all()),first:async()=>record(q,await raw.all()).results?.[0]??null,run:async()=>record(q,await raw.run())}};
 return {meter,db:{prepare:stmt,batch:async a=>{try{return (await db.batch(a.map(x=>x.raw))).map((r,i)=>record(a[i].q,r))}catch(e){meter.failedBatches++;throw e}}}};
}
const review={type:'variant_topology_general_review',productId:'COST-P3',expectedSKU:'COST-SKU-3',expectedMetadataVersion:1,expectedStockVersion:1,colors};
const command=(r,n)=>({...review,type:'variant_topology_general_convert',id:op(n),approvedAt:r.approvedAt,approvalDigest:r.approvalDigest,confirmNoHistoricalMapping:true,confirmPhysicalCounts:true});
const admin=(db,c,t)=>boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command:c,now:t,generalVariantPolicy:policy(t)});
const status=async db=>{const exists=await first(db,'SELECT count(*) n FROM sqlite_master WHERE name=?',ctl);if(!exists?.n)return {runtimePhase:'runtime-empty',checks:[]};const row=await first(db,'SELECT * FROM '+ctl);return {runtimePhase:row.phase,checks:JSON.parse(row.checks),runtimeMetrics:JSON.parse(row.metrics),candidate:row.source};};
async function claim(db,before,after){const r=await first(db,'UPDATE '+ctl+' SET phase=? WHERE singleton=1 AND phase=? RETURNING phase',after,before);ensure(r?.phase===after,'runtime_already_claimed');}
async function complete(db,phase,running,checks,metrics){const old=await first(db,'SELECT checks,metrics FROM '+ctl);await exec(db,'UPDATE '+ctl+' SET phase=?,checks=?,metrics=? WHERE singleton=1 AND phase=?',phase,JSON.stringify([...JSON.parse(old.checks),...checks]),JSON.stringify([...JSON.parse(old.metrics),metrics]),running);}
export const runtimeActions=['runtime-status','runtime-install','runtime-fault','runtime-convert','runtime-recover'];
export async function runRuntime(raw,action){
 const baseState=await first(raw,'SELECT source,stage FROM qa_cost25_control');ensure(baseState?.source==='58bd96d91aa149a0c56fba83767faaf75494622c'&&baseState.stage==='complete','benchmark_unconfirmed');
 const prior=await first(raw,"SELECT phase,fault,json_array_length(checks) n FROM qa_general_variant_hosted_stage");ensure(prior?.phase==='complete'&&prior.fault===0&&prior.n===19,'prior_evidence');
 const s=await status(raw);if(action==='runtime-status')return s;
 const a=adapter(raw),db=a.db;
 if(action==='runtime-install'){
  ensure(s.runtimePhase==='runtime-empty','runtime_stage');
  await raw.batch([raw.prepare('CREATE TABLE '+ctl+'(singleton INTEGER PRIMARY KEY CHECK(singleton=1),source TEXT,phase TEXT,checks TEXT,metrics TEXT)'),raw.prepare('INSERT INTO '+ctl+" VALUES(1,?,'install-running','[]','[]')").bind(CANDIDATE)]);
  ensure(await topologyNamespace(db)==='empty'&&await generalTopologyNamespace(db)==='empty','runtime_namespace_conflict');
  const v1=await variantTopologyMigrationPlan({productId:'COST-P2',sku:'COST-SKU-2',expectedMetadataVersion:1,expectedStockVersion:1,colors,ownerUid:owner,sourceSha:source,backupSha:'b'.repeat(64),reviewedCommit:CANDIDATE,ownerApprovalSha:'d'.repeat(64),approvedAt:now,legacyAliases:aliases});
  await db.batch(v1.statements.map(x=>x.params.length?db.prepare(x.sql).bind(...x.params):db.prepare(x.sql)));
  ensure(await topologyNamespace(db)==='installed','runtime_v1_not_installed');
  const packet={ownerUid:owner,sourceSha:source,backupSha:'b'.repeat(64),reviewedCommit:CANDIDATE,bookmarkSha:'e'.repeat(64),day:new Date(now).toISOString().slice(0,10)},digest=await generalInstallDigest(packet);
  const env={...base,BUSINESS_VARIANT_GENERAL_INSTALL_READY:'1',BUSINESS_VARIANT_GENERAL_INSTALL_PACKET:JSON.stringify(packet),BUSINESS_VARIANT_GENERAL_INSTALL_DIGEST:digest};
  const r=await installGeneralTopologySchema({db,actor,env,command:{type:'variant_topology_general_install',approvalDigest:digest,confirmInstall:true},now});
  ensure(r.ok===true&&await generalTopologyNamespace(db)==='installed','runtime_install_failed');
  ensure((await first(db,'SELECT count(*) n FROM bo_variant_general_control')).n===0,'runtime_install_data_changed');
  ensure(a.meter.known,'runtime_meter_unknown');await complete(raw,'installed','install-running',['actual additive installer; exact V1/V2 namespaces; no product writes'],{action,...a.meter});
 }else if(action==='runtime-fault'){
  await claim(raw,'installed','fault-running');
  const r=await admin(db,review,now);ensure(r.ok&&r.eligible&&r.convertReady,'runtime_fault_review');
  const c=command(r,971);await exec(raw,"CREATE TRIGGER qa_cost25_runtime_fault BEFORE INSERT ON qa_cost25_bo_admin_receipts WHEN NEW.id='"+c.id+"' BEGIN SELECT RAISE(ABORT,'synthetic_fault'); END");
  let failed;try{failed=await admin(db,c,now);}finally{await exec(raw,'DROP TRIGGER qa_cost25_runtime_fault');}
  ensure(failed&&!failed.ok,'runtime_fault_not_observed');
  ensure((await first(db,'SELECT count(*) n FROM bo_variant_general_control')).n===0&&(await first(db,'SELECT count(*) n FROM bo_admin_receipts WHERE id=?',c.id)).n===0&&(await first(db,"SELECT count(*) n FROM bo_stock WHERE product_id='COST-P3' AND variant_key='' AND qty=0 AND version=1")).n===1,'runtime_fault_partial_write');
  ensure((await first(db,'SELECT reserved FROM bo_variant_general_budget WHERE day=?',new Date(now).toISOString().slice(0,10))).reserved===4,'runtime_fault_budget_not_charged');
  ensure(a.meter.known,'runtime_meter_unknown');await complete(raw,'fault-verified','fault-running',['atomic rollback; no control/receipt/stock change; failed scans charged'],{action,...a.meter});
 }else if(action==='runtime-convert'){
  await claim(raw,'fault-verified','convert-running');const t=now+86400000;
  const r=await admin(db,review,t);ensure(r.ok&&r.eligible&&r.convertReady,'runtime_convert_review');
  const reviewMetrics={...a.meter};const c=command(r,972);const converted=await admin(db,c,t);ensure(converted.ok&&converted.variantTopologyGeneral&&converted.draftCounts.length===2,'runtime_convert_failed');
  ensure((await first(db,"SELECT count(*) n FROM bo_stock WHERE product_id='COST-P3' AND qty=0 AND version=0")).n===2,'runtime_initial_zero');
  ensure((await first(db,'SELECT reserved FROM bo_variant_general_budget WHERE day=?',new Date(t).toISOString().slice(0,10))).reserved===4,'runtime_budget_bad');
  // Independent target must be denied before an additional scan.
  const denied=await admin(db,{...review,productId:'COST-P2',expectedSKU:'COST-SKU-2'},t);ensure(denied.code==='variant_topology_daily_budget_unavailable','runtime_budget_not_enforced');
  ensure(a.meter.known,'runtime_meter_unknown');await complete(raw,'converted','convert-running',['actual full-size review and conversion; two new zero rows; daily cap blocked next review'],{action,reviewMetrics,...a.meter});
 }else if(action==='runtime-recover'){
  await claim(raw,'converted','recovery-running');const t=now+86400000;
  const rec=await admin(db,{type:'operation_recover',id:op(972)},t);ensure(rec.ok&&rec.replayed===true&&rec.draftCounts.length===2,'runtime_recovery');
  for(const [i,row] of rec.draftCounts.entries()){const r=await admin(db,{type:'count',id:op(980+i),rows:[row]},t);ensure(r.ok,'runtime_count_failed');}
  const result=await all(db,"SELECT variant_key,qty,version FROM bo_stock WHERE product_id='COST-P3' ORDER BY variant_key");
  ensure(result.length===2&&result[0].variant_key==='Clear'&&result[0].qty===1&&result[1].variant_key==='Pink'&&result[1].qty===0&&result[0].version===1&&result[1].version===0&&(await first(db,"SELECT count(DISTINCT receipt_id) n FROM bo_stock_recount_confirmed WHERE product_id='COST-P3'")).n===2,'runtime_count_bad');
  const other=await first(db,"SELECT count(*) n FROM bo_orders");ensure(other.n===457&&(await first(db,"SELECT checkout_enabled FROM bo_stock_opening_mode")).checkout_enabled===0&&await topologyNamespace(db)==='installed','runtime_preservation');
  ensure(a.meter.known,'runtime_meter_unknown');await complete(raw,'complete','recovery-running',['loss recovery; synthetic 1/0 distinct count; historical 457 and Checkout OFF intact'],{action,...a.meter});
 }else throw Error('qa_runtime_action');
 return status(raw);
}
