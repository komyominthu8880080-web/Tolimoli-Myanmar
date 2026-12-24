// Dormant general color conversion candidate: default OFF and exact schema
// required. Existing v1 evidence and triggers remain immutable. No setup
// executor. A separate reviewed/approved migration and deployment is required.
import {variantTopologySchema,variantTopologyMigrationPlan} from './variant-topology.mjs';
import {optimizeReferenceScan} from './general-reference-prefilter.mjs';
import {GENERAL_SCAN_BUDGET_SCHEMA,quotaGrant,reserveGeneralScan} from './general-scan-budget.mjs';
const V1='bo_variant_topology_',V2='bo_variant_general_';
const marker='bo-variant-general-depth-v2';
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('general_candidate_source_drift');return s.replace(a,b)};
function newSchema(sql){
 let s=sql.replaceAll(V1,V2).replaceAll('bo-variant-topology-depth-v1',marker)
   .replaceAll('variant_topology_convert','variant_topology_general_convert').replaceAll('variantConversion','generalVariantConversion');
 if(s.startsWith('CREATE TABLE '+V2+'control(')){
   s=once(s,'singleton INTEGER PRIMARY KEY CHECK(singleton=1)','singleton INTEGER NOT NULL CHECK(singleton=1)');
   s=once(s,'product_id TEXT NOT NULL,sku','product_id TEXT PRIMARY KEY,sku');
 }
 if(s.startsWith('CREATE TRIGGER '+V2+'approval_guard')||s.startsWith('CREATE TRIGGER '+V2+'receipt_guard')){
   // Enforce both audit generations. Any v1/v2 conversion or prior count must
   // remain ineligible; never reopen a retired blank row.
   s=once(s,'NOT EXISTS(SELECT 1 FROM '+V2+'retired WHERE product_id=t.pid)',
      'NOT EXISTS(SELECT 1 FROM '+V2+'retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM '+V1+'retired WHERE product_id=t.pid)');
   s=once(s,"'create_product','variant_topology_general_convert'","'create_product','variant_topology_convert','variant_topology_general_convert'");
   s=optimizeReferenceScan(s);
 }
 if(s.startsWith('CREATE TRIGGER '+V2+'receipt_guard')){
   s=once(s,"'approvalDigest','confirmNoHistoricalMapping'","'approvalDigest','approvedAt','confirmNoHistoricalMapping'");
   s=once(s,"a.approval_digest=json_extract(NEW.intent,'$.approvalDigest')","a.approval_digest=json_extract(NEW.intent,'$.approvalDigest') AND a.approved_at=json_extract(NEW.intent,'$.approvedAt')");
   s=once(s,'(SELECT approved_aliases FROM '+V2+'control WHERE singleton=1)',
      "(SELECT approved_aliases FROM "+V2+"control WHERE product_id=json_extract(NEW.intent,'$.productId'))");
 }
 return s;
}
export const generalSchema=[...variantTopologySchema.map(newSchema),GENERAL_SCAN_BUDGET_SCHEMA];
export async function generalApprovalStatement(packet){
 const v1=await variantTopologyMigrationPlan(packet); // reuse exact packet validation
 const old=v1.statements.at(-1),args=old.params.slice();
 const digest=await hash({marker,scope:args[1],...packet});
 args[0]=marker;args[6]=digest;
 return {digest,sql:old.sql.replaceAll(V1,V2),params:args};
}
export const generalIntent=(packet,digest,id)=>({type:'variant_topology_general_convert',id,productId:packet.productId,expectedSKU:packet.sku,expectedMetadataVersion:packet.expectedMetadataVersion,expectedStockVersion:packet.expectedStockVersion,colors:packet.colors.map(x=>({counted:x.counted,name:x.name})),approvalDigest:digest,confirmNoHistoricalMapping:true,confirmPhysicalCounts:true});
export const generalPlan=(body,colors)=>({stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],generalVariantConversion:{oldBody:body,colors:colors.map(x=>({counted:x.counted,name:x.name}))}});
export const generalResult=(intent)=>({id:intent.id,productId:intent.productId,sku:intent.expectedSKU,metadataVersion:intent.expectedMetadataVersion+1,draftCounts:intent.colors.map(x=>({productId:intent.productId,variantKey:x.name,counted:x.counted,expectedVersion:0})),recountRequired:true,checkout:'OFF',variantTopologyGeneral:true,approvalDigest:intent.approvalDigest});

// Dormant candidate policy. Scope can be enabled only by separately reviewed
// configuration and a preinstalled exact V2 namespace. No schema auto-install.
import {BUSINESS_SCOPE,assertActor} from './release-gate.mjs';
import {variantTopologyDiagnosticQueries,topologyNamespace} from './variant-topology.mjs';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const sku=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ownerUid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!x.startsWith('guest_')&&!x.startsWith('google_');
const validTime=x=>Number.isSafeInteger(x)&&x>0;
const no=(status,code)=>({ok:false,status,code});
const normalize=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const expectedObjects=generalSchema.map(sql=>{const m=/^CREATE (TABLE|TRIGGER) ([a-z_]+)/.exec(sql);return {name:m[2],type:m[1].toLowerCase(),sql:normalize(sql)}}).sort((a,b)=>a.name.localeCompare(b.name));
export async function generalTopologyNamespace(db){
 const rows=(await db.prepare("SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_general_*' ORDER BY name").all()).results;
 if(!Array.isArray(rows))return 'conflict';if(!rows.length)return 'empty';
 const actual=rows.map(r=>({name:r.name,type:r.type,sql:normalize(r.sql)})).sort((a,b)=>a.name.localeCompare(b.name));
 return canonical(actual)===canonical(expectedObjects)?'installed':'conflict';
}
export function generalPolicy(env,actor,now=Date.now()){
 if(env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.BUSINESS_VARIANT_GENERAL_REVIEW_READY!=='1'||env.BUSINESS_UI_READY!=='1'||!assertActor(actor,'owner')||actor.uid!==env.BUSINESS_OWNER_UID||!ownerUid(actor.uid)||!sha(env.BUSINESS_VARIANT_GENERAL_SOURCE_SHA)||!sha(env.BUSINESS_VARIANT_GENERAL_BACKUP_SHA)||!/^[a-f0-9]{40}$/.test(env.BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT??''))return null;
 try{
  const aliases=JSON.parse(env.BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES??'[]');
  return Object.freeze({ownerUid:actor.uid,sourceSha:env.BUSINESS_VARIANT_GENERAL_SOURCE_SHA,backupSha:env.BUSINESS_VARIANT_GENERAL_BACKUP_SHA,reviewedCommit:env.BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT,legacyAliases:aliases,budget:quotaGrant(env,now),convertReady:env.BUSINESS_VARIANT_GENERAL_CONVERT_READY==='1'});
 }catch{return null}
}
export const generalTarget=(policy,actor,id,s)=>!!policy&&assertActor(actor,'owner')&&actor.uid===policy.ownerUid&&ownerUid(actor.uid)&&sid(id)&&sku(s);
const reviewKeys=['type','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors'];
const convertKeys=[...reviewKeys,'id','approvedAt','approvalDigest','confirmNoHistoricalMapping','confirmPhysicalCounts'];
async function inspectGeneral(db,actor,policy,c,approvedAt,now,units,expectedDigest=null){
 if(!generalTarget(policy,actor,c.productId,c.expectedSKU)||!validTime(approvedAt)||!Number.isSafeInteger(c.expectedMetadataVersion)||c.expectedMetadataVersion<0||c.expectedStockVersion!==1)return no(400,'variant_topology_command_invalid');
 if(await topologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed')return no(409,'variant_topology_schema_unconfirmed');
 const gate=await db.prepare("SELECT source_sha FROM bo_release_gate WHERE singleton=1").first();if(gate?.source_sha!==policy.sourceSha)return no(409,'gate_unconfirmed');
 const p=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
 if(!p||p.version!==c.expectedMetadataVersion||JSON.parse(p.body).sku!==c.expectedSKU)return no(409,'catalog_unconfirmed');
 const retired=await db.prepare("SELECT (EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=? ) OR EXISTS(SELECT 1 FROM bo_variant_general_retired WHERE product_id=?)) AS retired").bind(c.productId,c.productId).first();
 if(retired?.retired!==0)return no(409,'original_blank_unconfirmed');
 // Per-proposal evidence binds authenticated owner, current product body, exact
 // colors/counts, freshness, archived source plus the separately reviewed manifest.
 const packet={productId:c.productId,sku:c.expectedSKU,expectedMetadataVersion:c.expectedMetadataVersion,expectedStockVersion:c.expectedStockVersion,colors:c.colors,ownerUid:actor.uid,sourceSha:policy.sourceSha,backupSha:policy.backupSha,reviewedCommit:policy.reviewedCommit,ownerApprovalSha:await hash({scope:BUSINESS_SCOPE,ownerUid:actor.uid,productBody:p.body,approvedAt,colors:c.colors}),approvedAt,legacyAliases:policy.legacyAliases};
 let statement,queries;try{statement=await generalApprovalStatement(packet);queries=variantTopologyDiagnosticQueries({...packet,expectedSKU:packet.sku})}catch{return no(400,'variant_topology_command_invalid')}
 if(expectedDigest!==null&&statement.digest!==expectedDigest)return no(409,'variant_topology_approval_unconfirmed');
 const reserved=await reserveGeneralScan(db,policy.budget,units,now);
 if(!reserved)return no(429,'variant_topology_daily_budget_unavailable');
 const result=await db.prepare(optimizeReferenceScan(queries[0].sql)).bind(...queries[0].params).first();if(!result)return no(409,'reference_scan_shape_unconfirmed');
 const blockers=Object.keys(result).filter(k=>result[k]!==1);
 return {ok:true,status:200,eligible:blockers.length===0,blockers,checkout:result.gate_unconfirmed===1?'OFF':'UNCONFIRMED',productId:c.productId,sku:c.expectedSKU,metadataVersion:c.expectedMetadataVersion,stockVersion:c.expectedStockVersion,blankQty:0,approvedColors:c.colors,approvedAt,approvalDigest:statement.digest,convertReady:blockers.length===0&&policy.convertReady===true&&(units===3||reserved.remaining>=3),dailyBudgetRemaining:reserved.remaining,statement,body:p.body};
}
export async function reviewGeneralTopology({db,actor,policy,command:c,now}){
 if(!generalTarget(policy,actor,c?.productId,c?.expectedSKU))return no(403,'variant_topology_disabled');
 if(!exact(c,reviewKeys)||c.type!=='variant_topology_general_review')return no(400,'variant_topology_command_invalid');
 try{const r=await inspectGeneral(db,actor,policy,c,now,now,1);if(!r.ok)return r;const {statement,body,...safe}=r;return safe}catch{return no(409,'reference_scan_shape_unconfirmed')}
}
export async function planGeneralTopology({db,actor,policy,command:c,now}){
 if(!generalTarget(policy,actor,c?.productId,c?.expectedSKU)||policy.convertReady!==true)throw Error('variant_topology_disabled');
 if(!exact(c,convertKeys)||c.type!=='variant_topology_general_convert'||!/^OP-[a-f0-9]{32}$/.test(c.id)||!sha(c.approvalDigest)||!validTime(c.approvedAt)||!validTime(now)||c.approvedAt>now||now-c.approvedAt>10*60*1000||c.confirmNoHistoricalMapping!==true||c.confirmPhysicalCounts!==true)throw Error('variant_topology_command_invalid');
 const r=await inspectGeneral(db,actor,policy,c,c.approvedAt,now,3,c.approvalDigest);if(!r.ok||!r.eligible||!r.convertReady)throw Error(r.blockers?.[0]??r.code??'variant_topology_approval_unconfirmed');
 if(r.approvalDigest!==c.approvalDigest)throw Error('variant_topology_approval_unconfirmed');
 return {approval:r.statement,plan:generalPlan(r.body,c.colors),result:{...generalResult(c),approvedAt:c.approvedAt}};
}
export async function verifyGeneralTopologyReceipt(db,intent,result){
 if(intent?.type!=='variant_topology_general_convert')return true;
 if(!intent||!result||canonical({...generalResult(intent),approvedAt:intent.approvedAt})!==canonical(result))return false;
 try{
  if(await generalTopologyNamespace(db)!=='installed'||await topologyNamespace(db)!=='installed')return false;
  const r=await db.prepare("SELECT product_id,variant_key,old_qty,old_version,old_body,metadata_version,colors,approval_digest FROM bo_variant_general_retired WHERE op=?").bind(intent.id).first();
  return !!r&&r.product_id===intent.productId&&r.variant_key===''&&r.old_qty===0&&r.old_version===1&&r.metadata_version===intent.expectedMetadataVersion&&r.approval_digest===intent.approvalDigest&&JSON.parse(r.old_body).sku===intent.expectedSKU&&canonical(JSON.parse(r.colors))===canonical(intent.colors);
 }catch{return false;}
}
