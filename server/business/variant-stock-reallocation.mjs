// V4 preview candidate; additive namespace, separate from V1/V2/V3.
// Positive, already-recorded blank stock may be split only as a zero-sum
// transfer. No order/finance changes. Not imported into production yet.
import {historySchema} from './variant-topology-history.mjs';
import {generalApprovalStatement,generalIntent,generalPlan} from './variant-topology-general.mjs';
const V3='bo_variant_history_',V4='bo_variant_reallocation_',marker='bo-variant-reallocation-v4',cmd='variant_topology_reallocate',planKey='stockReallocation';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('reallocation_source_drift: '+a+' '+s.split(a).length);return s.replace(a,b);};
const caseAfter=(s,prev,field,condition)=>{
 const begin=prev+',CASE WHEN ',end=' THEN 1 ELSE 0 END AS '+field;
 const i=s.indexOf(begin),j=s.indexOf(end,i+begin.length);
 if(i<0||j<0||s.indexOf(begin,i+1)!==-1)throw Error('reallocation_guard_drift');
 return s.slice(0,i+begin.length)+condition+s.slice(j);
};
const oldMode="EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0)";
const newMode="EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode IN ('zero_pending','physical_count') AND checkout_enabled IN (0,1))";
const originOpening="(SELECT count(*) FROM bo_opening_movements WHERE product_id=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_opening_movements WHERE product_id=t.pid AND variant_key='' AND opening_qty=0) AND (SELECT count(*) FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid AND json_extract(c.value,'$.variantKey')='' AND json_extract(c.value,'$.qty')=0)";
const originCreated="NOT EXISTS(SELECT 1 FROM bo_opening_movements WHERE product_id=t.pid) AND (SELECT count(*) FROM bo_admin_receipts r,json_each(r.plan,'$.create') c WHERE json_extract(c.value,'$.id')=t.pid AND json_extract(r.intent,'$.type')='create_product' AND json_array_length(c.value,'$.variants')=1 AND json_extract(c.value,'$.variants[0]')='')=1";
const baseVersion="CASE WHEN EXISTS(SELECT 1 FROM bo_opening_movements WHERE product_id=t.pid) THEN 1 ELSE 0 END";
const blank="(SELECT count(*) FROM bo_stock WHERE product_id=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_stock WHERE product_id=t.pid AND variant_key='' AND qty>0 AND version=t.sv) AND (("+originOpening+") OR ("+originCreated+")) AND (NOT ("+oldMode+") OR EXISTS(SELECT 1 FROM bo_stock_recount_confirmed WHERE product_id=t.pid AND variant_key='')) AND NOT EXISTS(SELECT 1 FROM bo_stock_recount_confirmed WHERE product_id=t.pid AND variant_key<>'') AND NOT EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM bo_variant_general_retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM bo_variant_history_retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM "+V4+"retired WHERE product_id=t.pid)";
const moves="bo_admin_movements m";
const ledger=[
 "NOT EXISTS(SELECT 1 FROM bo_movements WHERE lower(trim(product_id))=lower(t.pid))",
 "NOT EXISTS(SELECT 1 FROM "+moves+" WHERE lower(trim(m.product_id))=lower(t.pid) AND (m.product_id<>t.pid OR m.variant_key<>'' OR m.version<=("+baseVersion+") OR m.version>t.sv))",
 "(SELECT count(*) FROM "+moves+" WHERE m.product_id=t.pid)=(t.sv-("+baseVersion+"))",
 "(SELECT count(DISTINCT m.version) FROM "+moves+" WHERE m.product_id=t.pid)=(t.sv-("+baseVersion+"))",
 "coalesce((SELECT sum(m.after_qty-m.before_qty) FROM "+moves+" WHERE m.product_id=t.pid),0)=(SELECT qty FROM bo_stock WHERE product_id=t.pid AND variant_key='')",
 "NOT EXISTS(SELECT 1 FROM "+moves+" WHERE m.product_id=t.pid AND m.before_qty<>CASE WHEN m.version=("+baseVersion+")+1 THEN 0 ELSE coalesce((SELECT p.after_qty FROM bo_admin_movements p WHERE p.product_id=t.pid AND p.variant_key='' AND p.version=m.version-1),-1) END)",
 "NOT EXISTS(SELECT 1 FROM "+moves+" WHERE m.product_id=t.pid AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a,json_each(a.plan,'$.stock') l WHERE a.id=m.receipt_id AND json_extract(a.intent,'$.type') IN ('adjust','count','catalog_edit') AND json_extract(l.value,'$.productId')=t.pid AND json_extract(l.value,'$.variantKey')='' AND json_extract(l.value,'$.expectedVersion')=m.version-1 AND json_extract(l.value,'$.delta')=m.after_qty-m.before_qty AND json_extract(l.value,'$.reason')=m.reason))"
].join(' AND ');
const transferReason='color_reallocation';
const sum=expr=>"(SELECT coalesce(sum(json_extract(value,'$.counted')),0) FROM json_each("+expr+"))";
const stockQty=pid=>"(SELECT qty FROM bo_stock WHERE product_id="+pid+" AND variant_key='')";
function guards(s){
 s=once(s,oldMode,newMode);
 s=caseAfter(s,'catalog_unconfirmed','original_blank_unconfirmed',blank);
 s=caseAfter(s,'original_blank_unconfirmed','prior_stock_evidence',ledger);
 return s;
}
function convertSql(q){
 let s=q.replaceAll(V3,V4).replaceAll('bo-variant-history-depth-v3',marker).replaceAll('variant_topology_history_convert',cmd).replaceAll('historyVariantConversion',planKey);
 if(s.startsWith('CREATE TABLE '+V4+'control'))s=once(s,'CHECK(stock_version=1)','CHECK(stock_version>=1)');
 if(s.startsWith('CREATE TABLE '+V4+'retired')){s=once(s,'CHECK(old_qty=0)','CHECK(old_qty>0)');s=once(s,'CHECK(old_version=1)','CHECK(old_version>=1)');}
 if(s.startsWith('CREATE TRIGGER '+V4+'approval_guard')){
  s=guards(s);s=once(s," THEN RAISE(ABORT,'variant_topology_approval_unconfirmed') END;"," OR "+sum('NEW.approved_colors')+"<>coalesce("+stockQty('NEW.product_id')+",-1) THEN RAISE(ABORT,'variant_topology_approval_unconfirmed') END;");
 }
 if(s.startsWith('CREATE TRIGGER '+V4+'receipt_guard')){
  s=guards(s);s=once(s," THEN RAISE(ABORT,'variant_topology_command_invalid') END;"," OR "+sum("json_extract(NEW.intent,'$.colors')")+"<>coalesce("+stockQty("json_extract(NEW.intent,'$.productId')")+",-1) THEN RAISE(ABORT,'variant_topology_command_invalid') END;");
 }
 if(s.startsWith('CREATE TRIGGER '+V4+'apply')){
  const p="json_extract(NEW.intent,'$.productId')",v="json_extract(NEW.intent,'$.expectedStockVersion')",cs="json_extract(NEW.intent,'$.colors')";
  s=once(s,"SELECT "+p+",'',0,1,","SELECT "+p+",'',"+stockQty(p)+","+v+",");
  s=once(s,"DELETE FROM bo_stock", "INSERT INTO "+V4+"movements SELECT NEW.id,"+p+",'',"+stockQty(p)+",0,"+v+"+1,'"+transferReason+"' ; INSERT INTO "+V4+"movements SELECT NEW.id,"+p+",json_extract(value,'$.name'),0,json_extract(value,'$.counted'),1,'"+transferReason+"' FROM json_each("+cs+") WHERE json_extract(value,'$.counted')>0; DELETE FROM bo_stock");
  s=once(s,"SELECT "+p+",json_extract(value,'$.name'),0,0 FROM json_each(NEW.intent,'$.colors'); END","SELECT "+p+",json_extract(value,'$.name'),json_extract(value,'$.counted'),CASE WHEN json_extract(value,'$.counted')>0 THEN 1 ELSE 0 END FROM json_each("+cs+"); INSERT INTO bo_stock_recount_confirmed SELECT "+p+",json_extract(value,'$.name'),json_extract(value,'$.counted'),NEW.id FROM json_each("+cs+") WHERE "+oldMode+"; END");
 }
 return s;
}
// Separate transfer ledger prevents the ordinary receipt trigger from applying
// the same transfer a second time, regardless of SQLite trigger ordering.
const transferTable="CREATE TABLE "+V4+"movements(receipt_id TEXT NOT NULL REFERENCES bo_admin_receipts(id),product_id TEXT NOT NULL,variant_key TEXT NOT NULL,before_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL,version INTEGER NOT NULL,reason TEXT NOT NULL CHECK(reason='color_reallocation'),PRIMARY KEY(receipt_id,product_id,variant_key),CHECK(before_qty>=0 AND after_qty>=0 AND before_qty<>after_qty))";
export const reallocationSchema=[historySchema[0],historySchema[1]].map(convertSql).concat([transferTable,"CREATE INDEX "+V4+"source_ledger_idx ON bo_admin_movements(product_id,variant_key,version)"],historySchema.slice(2).map(convertSql),['UPDATE','DELETE'].map(action=>"CREATE TRIGGER "+V4+"movements_no_"+action.toLowerCase()+" BEFORE "+action+" ON "+V4+"movements BEGIN SELECT RAISE(ABORT,'immutable_variant_topology_evidence'); END"));
const canonical=x=>JSON.stringify(x, function(k,v){return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export async function proposeReallocation(packet,oldBody,id){
 if(!Number.isSafeInteger(packet.expectedStockVersion)||packet.expectedStockVersion<1||!Array.isArray(packet.colors))throw Error('reallocation_command_invalid');
 const ap=await generalApprovalStatement({...packet,expectedStockVersion:1}),digest=await hash({marker,packet,oldBody});
 const args=ap.params.slice();args[0]=marker;args[6]=digest;args[12]=packet.expectedStockVersion;
 const intent={...generalIntent(packet,digest,id),type:cmd,approvedAt:packet.approvedAt};
 const {generalVariantConversion,...ordinary}=generalPlan(oldBody,intent.colors),plan={...ordinary,[planKey]:generalVariantConversion};
 const result={id,productId:packet.productId,sku:packet.sku,metadataVersion:packet.expectedMetadataVersion+1,total:intent.colors.reduce((n,c)=>n+c.counted,0),colors:intent.colors,approvalDigest:digest,approvedAt:packet.approvedAt,variantStockReallocated:true};
 return {sql:ap.sql.replaceAll('bo_variant_general_',V4),args,intent,plan,result};
}

// Runtime is default OFF, explicitly armed exact-target pilot or Owner-only
// self-service all_eligible mode after separate approval; shared pre-existing D1
// budget. Separate from the approved V3 release.
import {generalPolicy,generalTopologyNamespace} from './variant-topology-general.mjs';
import {historyTopologyNamespace} from './variant-topology-history.mjs';
import {topologyNamespace} from './variant-topology.mjs';
import {reserveGeneralScan} from './general-scan-budget.mjs';
import {assertActor,BUSINESS_SCOPE} from './release-gate.mjs';
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validTime=x=>Number.isSafeInteger(x)&&x>0;
const no=(status,code)=>({ok:false,status,code});
const normalized=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const objects=reallocationSchema.map(sql=>{const m=/^CREATE (TABLE|TRIGGER|INDEX) ([a-z_]+)/.exec(sql);return {name:m[2],type:m[1].toLowerCase(),sql:normalized(sql)}}).sort((a,b)=>a.name.localeCompare(b.name));
export async function reallocationNamespace(db){
 const rows=(await db.prepare("SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_reallocation_*' ORDER BY name").all()).results;
 if(!Array.isArray(rows))return 'conflict';if(!rows.length)return 'empty';
 return canonical(rows.map(r=>({name:r.name,type:r.type,sql:normalized(r.sql)})).sort((a,b)=>a.name.localeCompare(b.name)))===canonical(objects)?'installed':'conflict';
}
async function allNamespaces(db){return await topologyNamespace(db)==='installed'&&await generalTopologyNamespace(db)==='installed'&&await historyTopologyNamespace(db)==='installed'&&await reallocationNamespace(db)==='installed';}
export function reallocationPolicy(env,actor,now=Date.now()){
 const base=generalPolicy(env,actor,now);if(!base)return null;
 try{const m=JSON.parse(env.BUSINESS_VARIANT_REALLOCATION_POLICY??'null');
  if(!exact(m,['reviewReady','convertReady','backupSha','reviewedCommit','targets'])||m.reviewReady!==true||typeof m.convertReady!=='boolean'||!sha(m.backupSha)||!/^[a-f0-9]{40}$/.test(m.reviewedCommit??'')||!(m.targets==='all_eligible'||Array.isArray(m.targets)&&m.targets.length>0&&m.targets.length<=20&&m.targets.every(t=>exact(t,['productId','sku'])&&id(t.productId)&&id(t.sku))&&new Set(m.targets.map(t=>t.productId)).size===m.targets.length&&new Set(m.targets.map(t=>t.sku)).size===m.targets.length))return null;
  return Object.freeze({...base,...m});
 }catch{return null;}
}
export const reallocationTarget=(policy,actor,pid,sku)=>!!policy&&assertActor(actor,'owner')&&actor.uid===policy.ownerUid&&id(pid)&&id(sku)&&(policy.targets==='all_eligible'||policy.targets.some(t=>t.productId===pid&&t.sku===sku));
const rKeys=['type','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors'];
const cKeys=[...rKeys,'id','approvedAt','approvalDigest','confirmPhysicalCounts','confirmNoHistoricalMapping'];
// Read the exact predicate reused by the approval and receipt guard. No
// duplicate hand-coded diagnostics or database write on review.
const approvalTrigger=reallocationSchema.find(x=>x.startsWith('CREATE TRIGGER '+V4+'approval_guard'));
const queryStart=approvalTrigger.indexOf('WITH t(pid,sku,mv,sv,oldBody,aliases) AS (SELECT ');
const queryEnd=approvalTrigger.lastIndexOf('); END');
if(queryStart<0||queryEnd<=queryStart)throw Error('reallocation_diagnostic_source_drift');
const diag=once(approvalTrigger.slice(queryStart,queryEnd),'NEW.product_id,NEW.sku,NEW.metadata_version,NEW.stock_version,NEW.product_body,NEW.approved_aliases','?,?,?,?,?,?');
async function inspect(db,actor,policy,c,approvedAt,now,units,expectedDigest=null){
 if(!reallocationTarget(policy,actor,c.productId,c.expectedSKU)||!validTime(approvedAt)||!Number.isSafeInteger(c.expectedMetadataVersion)||c.expectedMetadataVersion<0||!Number.isSafeInteger(c.expectedStockVersion)||c.expectedStockVersion<1)return no(400,'reallocation_command_invalid');
 if(!await allNamespaces(db))return no(409,'variant_topology_schema_unconfirmed');
 const gate=await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first();if(gate?.source_sha!==policy.sourceSha)return no(409,'gate_unconfirmed');
 const p=await db.prepare("SELECT d.body,d.version metadataVersion,s.qty,s.version stockVersion FROM bo_documents d JOIN bo_stock s ON s.product_id=d.key AND s.variant_key='' WHERE d.kind='product' AND d.key=?").bind(c.productId).first();
 if(!p||p.metadataVersion!==c.expectedMetadataVersion||p.stockVersion!==c.expectedStockVersion||p.qty<=0||JSON.parse(p.body).sku!==c.expectedSKU)return no(409,'stock_changed');
 let proposal;try{const packet={productId:c.productId,sku:c.expectedSKU,expectedMetadataVersion:c.expectedMetadataVersion,expectedStockVersion:c.expectedStockVersion,colors:c.colors,ownerUid:actor.uid,sourceSha:policy.sourceSha,backupSha:policy.backupSha,reviewedCommit:policy.reviewedCommit,ownerApprovalSha:await hash({scope:BUSINESS_SCOPE,ownerUid:actor.uid,productBody:p.body,approvedAt,colors:c.colors,qty:p.qty}),approvedAt,legacyAliases:policy.legacyAliases};proposal=await proposeReallocation(packet,p.body,c.id??'OP-00000000000000000000000000000000');}catch{return no(400,'reallocation_command_invalid');}
 if(proposal.result.total!==p.qty)return no(409,'reallocation_total_mismatch');
 if(expectedDigest!==null&&proposal.intent.approvalDigest!==expectedDigest)return no(409,'variant_topology_approval_unconfirmed');
 const reserved=await reserveGeneralScan(db,policy.budget,units,now);if(!reserved)return no(429,'variant_topology_daily_budget_unavailable');
 const r=await db.prepare(diag).bind(c.productId,c.expectedSKU,c.expectedMetadataVersion,c.expectedStockVersion,p.body,canonical(policy.legacyAliases)).first();
 if(!r)return no(409,'reference_scan_shape_unconfirmed');
 const blockers=Object.keys(r).filter(x=>r[x]!==1),mode=await db.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1').first();
 return {ok:true,status:200,eligible:blockers.length===0,blockers,productId:c.productId,sku:c.expectedSKU,metadataVersion:c.expectedMetadataVersion,stockVersion:c.expectedStockVersion,blankQty:p.qty,checkout:mode?.checkout_enabled===0?'OFF':mode?.checkout_enabled===1?'ON':'UNCONFIRMED',approvedColors:c.colors,approvedAt,approvalDigest:proposal.intent.approvalDigest,convertReady:blockers.length===0&&policy.convertReady===true&&(units===3||reserved.remaining>=3),dailyBudgetRemaining:reserved.remaining,proposal};
}
export async function reviewReallocation({db,actor,policy,command:c,now}){
 if(!reallocationTarget(policy,actor,c?.productId,c?.expectedSKU))return no(403,'variant_topology_disabled');
 if(!exact(c,rKeys)||c.type!=='variant_topology_reallocation_review')return no(400,'reallocation_command_invalid');
 try{const r=await inspect(db,actor,policy,c,now,now,1);if(!r.ok)return r;const {proposal,...safe}=r;return safe;}catch{return no(409,'reference_scan_shape_unconfirmed');}
}
export async function planReallocation({db,actor,policy,command:c,now}){
 if(!reallocationTarget(policy,actor,c?.productId,c?.expectedSKU)||policy.convertReady!==true)throw Error('variant_topology_disabled');
 if(!exact(c,cKeys)||c.type!==cmd||!/^OP-[a-f0-9]{32}$/.test(c.id)||!sha(c.approvalDigest)||!validTime(c.approvedAt)||!validTime(now)||c.approvedAt>now||now-c.approvedAt>600000||c.confirmNoHistoricalMapping!==true||c.confirmPhysicalCounts!==true)throw Error('reallocation_command_invalid');
 const r=await inspect(db,actor,policy,c,c.approvedAt,now,3,c.approvalDigest);
 if(!r.ok||!r.eligible||!r.convertReady)throw Error(r.code??r.blockers?.[0]??'variant_topology_approval_unconfirmed');
 return {approval:{sql:r.proposal.sql,params:r.proposal.args},plan:r.proposal.plan,result:r.proposal.result};
}
export async function reallocationEvents(db,intent){
 if(intent?.type!==cmd)return [];
 const rows=(await db.prepare("SELECT product_id productId,variant_key variantKey,before_qty before,after_qty after,version,reason FROM bo_variant_reallocation_movements WHERE receipt_id=? ORDER BY variant_key").bind(intent.id).all()).results;
 return rows.map(x=>({...x,delta:x.after-x.before}));
}
export async function verifyReallocationReceipt(db,intent,result){
 if(intent?.type!==cmd)return true;
 try{
  if(!await allNamespaces(db))return false;
  const expected={id:intent.id,productId:intent.productId,sku:intent.expectedSKU,metadataVersion:intent.expectedMetadataVersion+1,total:intent.colors.reduce((n,c)=>n+c.counted,0),colors:intent.colors,approvalDigest:intent.approvalDigest,approvedAt:intent.approvedAt,variantStockReallocated:true};
  if(canonical(expected)!==canonical(result))return false;
  const r=await db.prepare('SELECT * FROM bo_variant_reallocation_retired WHERE op=?').bind(intent.id).first();
  if(!r||r.product_id!==intent.productId||r.variant_key!==''||r.old_qty!==expected.total||r.old_version!==intent.expectedStockVersion||r.metadata_version!==intent.expectedMetadataVersion||r.approval_digest!==intent.approvalDigest||JSON.parse(r.old_body).sku!==intent.expectedSKU||canonical(JSON.parse(r.colors))!==canonical(intent.colors))return false;
  const wanted=[{productId:intent.productId,variantKey:'',before:expected.total,after:0,version:intent.expectedStockVersion+1,reason:transferReason,delta:-expected.total},...intent.colors.filter(x=>x.counted>0).map(x=>({productId:intent.productId,variantKey:x.name,before:0,after:x.counted,version:1,reason:transferReason,delta:x.counted}))];
  const sorted=x=>x.slice().sort((a,b)=>a.variantKey.localeCompare(b.variantKey));
  return canonical(sorted(await reallocationEvents(db,intent)))===canonical(sorted(wanted));
 }catch{return false;}
}
