// Dormant exact-target V3 candidate. No auto-install. Default OFF.
// Preserve all ordinary v2 gates, except the *specific* historical order
// reference predicate. Permit only exact direct, blank-color order lines in
// immutable imported orders; never permit current orders, nested gifts, combos,
// loose SKU aliases, ambiguous keys, or previously enrolled legacy state.
import {generalSchema,generalApprovalStatement,generalIntent,generalPlan,generalResult} from './variant-topology-general.mjs';
import {optimizedReference} from './general-reference-prefilter.mjs';
const from='bo_variant_general_',to='bo_variant_history_',marker='bo-variant-history-depth-v3';
const replaceOnce=(s,a,b)=>{if(s.split(a).length!==2)throw Error('preview_schema_transform_drift');return s.replace(a,b);};
const match="((j.type='text' AND lower(trim(j.atom)) IN (lower(t.pid),lower(t.sku))) OR (j.type='text' AND lower(j.key) IN ('cartkey','cart_key') AND (instr(lower(j.atom),lower(t.pid)||'_')>0 OR instr(lower(j.atom),lower(t.sku)||'_')>0)) OR (typeof(j.key)='text' AND (instr(lower(j.key),lower(t.pid))>0 OR instr(lower(j.key),lower(t.sku))>0)))";
// Every reference needs to be a direct property of a valid non-combo historical
// item, not just a matching reference somewhere in the order document.
const exactLine="EXISTS(SELECT 1 FROM json_each(o.body,'$.items') i WHERE i.type='object' AND i.fullkey=j.path AND json_extract(i.value,'$.id')=t.pid AND json_extract(i.value,'$.sku')=t.sku AND coalesce(json_extract(i.value,'$.color'),'')='' AND coalesce(json_extract(i.value,'$.isCombo'),0)=0 AND coalesce(json_type(i.value,'$.bundleItems'),'missing') IN ('missing','null') AND json_type(i.value,'$.qty')='integer' AND json_extract(i.value,'$.qty')>0 AND ((j.key='id' AND j.atom=t.pid) OR (j.key='sku' AND j.atom=t.sku) OR (j.key='cartKey' AND j.atom=t.pid)))";
const eligibleHistory="o.historical=1 AND NOT EXISTS(SELECT 1 FROM bo_legacy_state ls WHERE ls.id=o.id) AND NOT EXISTS(SELECT 1 FROM json_tree(o.body) j WHERE "+match+" AND NOT ("+exactLine+"))";
const ref=optimizedReference('o.body');
function transform(q){
 let s=q.replaceAll(from,to).replaceAll('bo-variant-general-depth-v2',marker).replaceAll('variant_topology_general_convert','variant_topology_history_convert').replaceAll('generalVariantConversion','historyVariantConversion');
 if(s.startsWith('CREATE TRIGGER '+to+'approval_guard')||s.startsWith('CREATE TRIGGER '+to+'receipt_guard')){
  s=replaceOnce(s,'NOT EXISTS(SELECT 1 FROM bo_orders o WHERE '+ref+')','NOT EXISTS(SELECT 1 FROM bo_orders o WHERE '+ref+' AND NOT ('+eligibleHistory+'))');
  s=replaceOnce(s,'NOT EXISTS(SELECT 1 FROM '+to+'retired WHERE product_id=t.pid)','NOT EXISTS(SELECT 1 FROM '+to+'retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM '+from+'retired WHERE product_id=t.pid)');
  s=replaceOnce(s,"'create_product','variant_topology_convert','variant_topology_history_convert'","'create_product','variant_topology_convert','variant_topology_general_convert','variant_topology_history_convert'");
 }
 return s;
}
export const historySchema=generalSchema.filter(q=>!q.startsWith('CREATE TABLE '+from+'budget')).map(transform);
const canonical=x=>JSON.stringify(x, function(k,v){return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export async function proposeHistory(packet,oldBody,id){
 const ap=await generalApprovalStatement(packet);const digest=await hash({marker,previousDigest:ap.digest,packet});const args=ap.params.slice();args[0]=marker;args[6]=digest;
 const intent={...generalIntent(packet,digest,id),type:'variant_topology_history_convert',approvedAt:packet.approvedAt};
 const {generalVariantConversion,...ordinary}=generalPlan(oldBody,intent.colors);
 const plan={...ordinary,historyVariantConversion:generalVariantConversion};
 const {variantTopologyGeneral,...result}=generalResult(intent);
 return {sql:ap.sql.replaceAll(from,to),args,intent,plan,result:{...result,approvedAt:packet.approvedAt,variantTopologyHistory:true}};
}

// Dormant candidate policy. Scope can be enabled only by separately reviewed
// configuration and a preinstalled exact V2 namespace. No schema auto-install.
import {generalTopologyNamespace,generalPolicy} from './variant-topology-general.mjs';
import {optimizeReferenceScan} from './general-reference-prefilter.mjs';
import {reserveGeneralScan} from './general-scan-budget.mjs';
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
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const normalize=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const expectedObjects=historySchema.map(sql=>{const m=/^CREATE (TABLE|TRIGGER) ([a-z_]+)/.exec(sql);return {name:m[2],type:m[1].toLowerCase(),sql:normalize(sql)}}).sort((a,b)=>a.name.localeCompare(b.name));
export async function historyTopologyNamespace(db){
 const rows=(await db.prepare("SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_history_*' ORDER BY name").all()).results;
 if(!Array.isArray(rows))return 'conflict';if(!rows.length)return 'empty';
 const actual=rows.map(r=>({name:r.name,type:r.type,sql:normalize(r.sql)})).sort((a,b)=>a.name.localeCompare(b.name));
 return canonical(actual)===canonical(expectedObjects)?'installed':'conflict';
}
// A single explicit manifest preserves the Free plan's environment-variable
// budget. Source and aliases are inherited from the already reviewed V2 policy;
// V3 still has its own backup, reviewed commit, exact target authorization.
export function historyPolicy(env,actor,now=Date.now()){
 const common=generalPolicy(env,actor,now);
 if(!common)return null;
 try{
  const manifest=JSON.parse(env.BUSINESS_VARIANT_HISTORY_POLICY??'null');
  if(!exact(manifest,['reviewReady','convertReady','backupSha','reviewedCommit','targets'])||manifest.reviewReady!==true||typeof manifest.convertReady!=='boolean'||!sha(manifest.backupSha)||!/^[a-f0-9]{40}$/.test(manifest.reviewedCommit??''))return null;
  const targets=manifest.targets;
  if(!Array.isArray(targets)||targets.length===0||targets.length>10||!targets.every(t=>exact(t,['productId','sku'])&&sid(t.productId)&&sku(t.sku))||new Set(targets.map(t=>t.productId)).size!==targets.length||new Set(targets.map(t=>t.sku)).size!==targets.length)return null;
  return Object.freeze({...common,backupSha:manifest.backupSha,reviewedCommit:manifest.reviewedCommit,targets,convertReady:manifest.convertReady});
 }catch{return null}
}
export const historyTarget=(policy,actor,id,s)=>!!policy&&assertActor(actor,'owner')&&actor.uid===policy.ownerUid&&ownerUid(actor.uid)&&sid(id)&&sku(s)&&Array.isArray(policy.targets)&&policy.targets.some(t=>t.productId===id&&t.sku===s);
const reviewKeys=['type','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors'];
const convertKeys=[...reviewKeys,'id','approvedAt','approvalDigest','confirmNoHistoricalMapping','confirmPhysicalCounts'];
async function inspectHistory(db,actor,policy,c,approvedAt,now,units,expectedDigest=null){
 if(!historyTarget(policy,actor,c.productId,c.expectedSKU)||!validTime(approvedAt)||!Number.isSafeInteger(c.expectedMetadataVersion)||c.expectedMetadataVersion<0||c.expectedStockVersion!==1)return no(400,'variant_topology_command_invalid');
 if(await topologyNamespace(db)!=='installed'||await historyTopologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed')return no(409,'variant_topology_schema_unconfirmed');
 const gate=await db.prepare("SELECT source_sha FROM bo_release_gate WHERE singleton=1").first();if(gate?.source_sha!==policy.sourceSha)return no(409,'gate_unconfirmed');
 const p=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
 if(!p||p.version!==c.expectedMetadataVersion||JSON.parse(p.body).sku!==c.expectedSKU)return no(409,'catalog_unconfirmed');
 const retired=await db.prepare("SELECT (EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=? ) OR EXISTS(SELECT 1 FROM bo_variant_history_retired WHERE product_id=?) OR EXISTS(SELECT 1 FROM bo_variant_general_retired WHERE product_id=?)) AS retired").bind(c.productId,c.productId,c.productId).first();
 if(retired?.retired!==0)return no(409,'original_blank_unconfirmed');
 // Per-proposal evidence binds authenticated owner, current product body, exact
 // colors/counts, freshness, archived source plus the separately reviewed manifest.
 const packet={productId:c.productId,sku:c.expectedSKU,expectedMetadataVersion:c.expectedMetadataVersion,expectedStockVersion:c.expectedStockVersion,colors:c.colors,ownerUid:actor.uid,sourceSha:policy.sourceSha,backupSha:policy.backupSha,reviewedCommit:policy.reviewedCommit,ownerApprovalSha:await hash({scope:BUSINESS_SCOPE,ownerUid:actor.uid,productBody:p.body,approvedAt,colors:c.colors}),approvedAt,legacyAliases:policy.legacyAliases};
 let statement,queries;try{const proposed=await proposeHistory(packet,p.body,c.id??"OP-00112233445566778899aabbccddeeff");statement={sql:proposed.sql,params:proposed.args,digest:proposed.intent.approvalDigest};queries=variantTopologyDiagnosticQueries({...packet,expectedSKU:packet.sku})}catch{return no(400,'variant_topology_command_invalid')}
 if(expectedDigest!==null&&statement.digest!==expectedDigest)return no(409,'variant_topology_approval_unconfirmed');
 const reserved=await reserveGeneralScan(db,policy.budget,units,now);
 if(!reserved)return no(429,'variant_topology_daily_budget_unavailable');
 const result=await db.prepare(replaceOnce(optimizeReferenceScan(queries[0].sql),'NOT EXISTS(SELECT 1 FROM bo_orders o WHERE '+ref+')','NOT EXISTS(SELECT 1 FROM bo_orders o WHERE '+ref+' AND NOT ('+eligibleHistory+'))')).bind(...queries[0].params).first();if(!result)return no(409,'reference_scan_shape_unconfirmed');
 const blockers=Object.keys(result).filter(k=>result[k]!==1);
 return {ok:true,status:200,eligible:blockers.length===0,blockers,checkout:result.gate_unconfirmed===1?'OFF':'UNCONFIRMED',productId:c.productId,sku:c.expectedSKU,metadataVersion:c.expectedMetadataVersion,stockVersion:c.expectedStockVersion,blankQty:0,approvedColors:c.colors,approvedAt,approvalDigest:statement.digest,convertReady:blockers.length===0&&policy.convertReady===true&&(units===3||reserved.remaining>=3),dailyBudgetRemaining:reserved.remaining,statement,body:p.body};
}
export async function reviewHistoryTopology({db,actor,policy,command:c,now}){
 if(!historyTarget(policy,actor,c?.productId,c?.expectedSKU))return no(403,'variant_topology_disabled');
 if(!exact(c,reviewKeys)||c.type!=='variant_topology_history_review')return no(400,'variant_topology_command_invalid');
 try{const r=await inspectHistory(db,actor,policy,c,now,now,1);if(!r.ok)return r;const {statement,body,...safe}=r;return safe}catch{return no(409,'reference_scan_shape_unconfirmed')}
}
export async function planHistoryTopology({db,actor,policy,command:c,now}){
 if(!historyTarget(policy,actor,c?.productId,c?.expectedSKU)||policy.convertReady!==true)throw Error('variant_topology_disabled');
 if(!exact(c,convertKeys)||c.type!=='variant_topology_history_convert'||!/^OP-[a-f0-9]{32}$/.test(c.id)||!sha(c.approvalDigest)||!validTime(c.approvedAt)||!validTime(now)||c.approvedAt>now||now-c.approvedAt>10*60*1000||c.confirmNoHistoricalMapping!==true||c.confirmPhysicalCounts!==true)throw Error('variant_topology_command_invalid');
 const r=await inspectHistory(db,actor,policy,c,c.approvedAt,now,3,c.approvalDigest);if(!r.ok||!r.eligible||!r.convertReady)throw Error(r.blockers?.[0]??r.code??'variant_topology_approval_unconfirmed');
 if(r.approvalDigest!==c.approvalDigest)throw Error('variant_topology_approval_unconfirmed');
 const {generalVariantConversion,...ordinary}=generalPlan(r.body,c.colors);
 const {variantTopologyGeneral,...result}=generalResult(c);
 return {approval:r.statement,plan:{...ordinary,historyVariantConversion:generalVariantConversion},result:{...result,approvedAt:c.approvedAt,variantTopologyHistory:true}};
}
export async function verifyHistoryTopologyReceipt(db,intent,result){
 if(intent?.type!=='variant_topology_history_convert')return true;
 const {variantTopologyGeneral,...expected}=generalResult(intent);
 if(!result||canonical({...expected,approvedAt:intent.approvedAt,variantTopologyHistory:true})!==canonical(result))return false;
 try{
  if(await historyTopologyNamespace(db)!=='installed'||await generalTopologyNamespace(db)!=='installed'||await topologyNamespace(db)!=='installed')return false;
  const r=await db.prepare("SELECT product_id,variant_key,old_qty,old_version,old_body,metadata_version,colors,approval_digest FROM bo_variant_history_retired WHERE op=?").bind(intent.id).first();
  return !!r&&r.product_id===intent.productId&&r.variant_key===''&&r.old_qty===0&&r.old_version===1&&r.metadata_version===intent.expectedMetadataVersion&&r.approval_digest===intent.approvalDigest&&JSON.parse(r.old_body).sku===intent.expectedSKU&&canonical(JSON.parse(r.colors))===canonical(intent.colors);
 }catch{return false;}
}
