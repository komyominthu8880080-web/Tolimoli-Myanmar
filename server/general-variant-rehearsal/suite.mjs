// Exact candidate source exercised on a bounded synthetic-only D1.
// No production handler, data, accounts, checkout, or arbitrary request SQL.
import schema from './production-source/schema.mjs';
import {boundarySchema} from './production-source/business-http.mjs';
import {boundedAdmin} from './production-source/bounded-admin.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from './production-source/release-gate.mjs';
import {variantTopologyMigrationPlan,variantTopologyPolicy,topologyNamespace} from './production-source/variant-topology.mjs';
import {generalSchema,generalPolicy,generalTopologyNamespace} from './production-source/variant-topology-general.mjs';
import {checkoutEnabled} from './production-source/zero-stock-opening.mjs';

export const TEST_DB_ID='8ab6267f-879e-413a-9c63-f2f6dcb98350';
export const CANDIDATE='636cea1e6dc6676c2bd226d5d6ac5b30207acdee';
const OWNER='synthetic-general-variant-owner',SOURCE='a'.repeat(64),NOW=1797984000000;
const actor=Object.freeze({scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:OWNER});
const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',BUSINESS_OWNER_UID:OWNER,BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:SOURCE,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:CANDIDATE,BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_TOPOLOGY_REVIEW_READY:'1',BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY:'1',BUSINESS_VARIANT_TOPOLOGY_PRODUCT_ID:'SYN-P1',BUSINESS_VARIANT_TOPOLOGY_SKU:'SYN-SKU-1'};
const gp=generalPolicy(env,actor),vp=variantTopologyPolicy(env,actor);
const op=n=>'OP-'+String(n).padStart(32,'0');
const colors1=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0},{name:'ခရမ်းရောင်',counted:0}];
const colorsA=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0}],colorsB=[{name:'ခရမ်းရောင်',counted:0},{name:'အပြာ',counted:3}];
const prod=n=>({id:'SYN-P'+n,sku:'SYN-SKU-'+n,name:'SYNTHETIC product '+n,price:10000,cost:5000,category:'TEST',colors:n===5?['Green']:[],isHidden:false});
const docs=Array.from({length:8},(_,i)=>prod(i+1));
const stock=docs.flatMap(p=>(p.colors.length?p.colors:['']).map(variantKey=>({productId:p.id,variantKey,qty:0})));
const hist=[{id:'SYN-PENDING',items:[{id:'SYN-P2',sku:'SYN-SKU-2',name:'SYNTHETIC item',qty:1,color:'',price:10000}],status:'Pending',payment:'COD',total:10000,customer:'SYNTHETIC'},{id:'SYN-SETTLED',items:[{id:'SYN-P3',sku:'SYN-SKU-3',name:'SYNTHETIC item',qty:1,color:'',price:10000}],status:'Settled',payment:'COD',total:10000,customer:'SYNTHETIC'}];
const ctl='qa_general_variant_hosted_control',stage='qa_general_variant_hosted_stage';
const marker='QA_GENERAL_VARIANT_D1_20261224', ownObjects=[ctl,stage,'qa_general_variant_empty_guard','qa_general_variant_immutable_update','qa_general_variant_immutable_delete','qa_general_variant_fault_guard'];
const platform="name NOT GLOB 'sqlite_*' AND NOT (name='_cf_KV' AND type='table')";
const S=(sql,...params)=>({sql,params});
const assert=(condition,code)=>{if(!condition)throw Error(code)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const read=async(db,q,...p)=>(await (p.length?db.prepare(q).bind(...p):db.prepare(q)).all()).results;
const first=async(db,q,...p)=>(await read(db,q,...p))[0]??null;
const n=async(db,q,...p)=>(await first(db,q,...p))?.n;
const batch=async(db,steps)=>{const r=await db.batch(steps.map(x=>x.params.length?db.prepare(x.sql).bind(...x.params):db.prepare(x.sql)));assert(Array.isArray(r)&&r.length===steps.length&&r.every(x=>x.success===true),'batch_unconfirmed');return r};
const admin=(db,command,opts={})=>boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command,now:NOW,variantPolicy:vp,generalVariantPolicy:gp,...opts});
const success=(r,code)=>{assert(r?.ok===true,code+'_'+String(r?.code??'unknown'));return r};
const review=(p,colors)=>({type:'variant_topology_general_review',productId:'SYN-P'+p,expectedSKU:'SYN-SKU-'+p,expectedMetadataVersion:1,expectedStockVersion:1,colors});
const command=(r,p,colors,id)=>({...review(p,colors),type:'variant_topology_general_convert',id:op(id),approvedAt:r.approvedAt,approvalDigest:r.approvalDigest,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true});
const setupDDL=[
 "CREATE TABLE "+ctl+"(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='"+marker+"'),db_id TEXT NOT NULL,source TEXT NOT NULL,probe INTEGER NOT NULL CHECK(probe=0))",
 "CREATE TABLE "+stage+"(singleton INTEGER PRIMARY KEY CHECK(singleton=1),phase TEXT NOT NULL CHECK(phase IN ('setup','v1','v2','case_a','complete')),fault INTEGER NOT NULL CHECK(fault IN (0,1)),checks TEXT NOT NULL CHECK(json_valid(checks)))",
 "CREATE TRIGGER qa_general_variant_empty_guard BEFORE INSERT ON "+ctl+" BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE "+platform+" AND name NOT IN ("+ownObjects.map(x=>"'"+x+"'").join(',')+")) THEN RAISE(ABORT,'qa_fixture_not_empty') END; END",
 "CREATE TRIGGER qa_general_variant_immutable_update BEFORE UPDATE ON "+ctl+" BEGIN SELECT RAISE(ABORT,'qa_fixture_immutable'); END",
 "CREATE TRIGGER qa_general_variant_immutable_delete BEFORE DELETE ON "+ctl+" BEGIN SELECT RAISE(ABORT,'qa_fixture_immutable'); END"
];
export function fixtureStatements(){
 return [...setupDDL.map(q=>S(q)),S("INSERT INTO "+ctl+" VALUES(1,?,?,?,0)",marker,TEST_DB_ID,CANDIDATE),
 S("INSERT INTO "+stage+" VALUES(1,'setup',0,?)",JSON.stringify(['setup rollback','exact synthetic fixture'])),
 ...[...schema,...boundarySchema].map(q=>S(q)),
 S('INSERT INTO bo_scope VALUES(?)',BUSINESS_SCOPE),
 ...docs.map(p=>S('INSERT INTO bo_documents VALUES(?,?,?,?)','product',p.id,p.id==='SYN-P1'?0:1,JSON.stringify(p))),
 S('INSERT INTO bo_documents VALUES(?,?,?,?)','config','shop_stock_config',0,JSON.stringify({minOrderAmount:0})),
 S('INSERT INTO bo_documents VALUES(?,?,?,?)','config','shop_categories',0,JSON.stringify({0:'TEST'})),
 S('INSERT INTO bo_documents VALUES(?,?,?,?)','config','foc_campaign_settings',0,JSON.stringify({enabled:false,gifts:[{id:'SYN-GIFT',type:'inventory',productId:'SYN-P4',variant:''}]})),
 ...hist.map(h=>S('INSERT INTO bo_orders VALUES(?,?,1)',h.id,JSON.stringify(h))),
 ...stock.map(s=>S('INSERT INTO bo_stock VALUES(?,?,0,0)',s.productId,s.variantKey)),
 S('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)','frozen',SOURCE,1,1),
 S('INSERT INTO bo_opening_stage VALUES(1,?,?,?)',SOURCE,stock.length,'[]'),
 S('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)','zero_pending',0,OWNER,NOW-100),
 S('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)',SOURCE,OWNER,NOW-90,JSON.stringify(stock),'[]'),
 S("UPDATE bo_release_gate SET phase='active'"),
 S("CREATE TRIGGER qa_general_variant_fault_guard BEFORE INSERT ON bo_stock WHEN NEW.product_id='SYN-P8' AND NEW.variant_key='အပြာ' AND (SELECT fault FROM "+stage+" WHERE singleton=1)=1 BEGIN SELECT RAISE(ABORT,'qa_general_intentional_conversion_failure'); END")];
}
async function checkOriginal(db){
 const o=await read(db,'SELECT id,body,historical FROM bo_orders ORDER BY id');
 assert(o.length===2&&o.every(x=>x.historical===1&&hist.some(h=>h.id===x.id&&JSON.stringify(h)===x.body)),'synthetic_history_changed');
 const opening=await read(db,'SELECT product_id,variant_key,opening_qty FROM bo_opening_movements ORDER BY product_id,variant_key');
 assert(opening.length===stock.length&&opening.every(x=>x.opening_qty===0&&stock.some(s=>s.productId===x.product_id&&s.variantKey===x.variant_key)),'opening_evidence_changed');
 assert(await checkoutEnabled(db)===false,'checkout_not_off');
}
export async function status(db){
 const objects=await read(db,"SELECT name,type FROM sqlite_master WHERE "+platform+" ORDER BY name");
 if(!objects.length)return {empty:true,phase:'empty',checks:[],checkout:'OFF'};
 if(!objects.some(r=>r.name===ctl&&r.type==='table')||!objects.some(r=>r.name===stage&&r.type==='table'))throw Error('qa_target_not_recognized');
 const c=await first(db,'SELECT marker,db_id,source,probe FROM '+ctl+' WHERE singleton=1'),s=await first(db,'SELECT phase,fault,checks FROM '+stage+' WHERE singleton=1');
 assert(c?.marker===marker&&c.db_id===TEST_DB_ID&&c.source===CANDIDATE&&c.probe===0&&s&&s.fault===0,'qa_manifest_unconfirmed');
 await checkOriginal(db);
 const general=await generalTopologyNamespace(db),legacy=await topologyNamespace(db);
 assert(general!=='conflict'&&legacy!=='conflict','qa_schema_conflict');
 const products=await read(db,"SELECT product_id,variant_key,qty,version,CASE WHEN EXISTS(SELECT 1 FROM bo_stock_recount_confirmed c WHERE c.product_id=bo_stock.product_id AND c.variant_key=bo_stock.variant_key) THEN 1 ELSE 0 END confirmed FROM bo_stock WHERE product_id IN ('SYN-P1','SYN-P7','SYN-P8') ORDER BY product_id,variant_key");
 const distinct=await n(db,"SELECT count(DISTINCT receipt_id) n FROM bo_stock_recount_confirmed WHERE product_id IN ('SYN-P7','SYN-P8')");
 const retired=general==='installed'?await n(db,'SELECT count(*) n FROM bo_variant_general_retired'):0;
 const old=legacy==='installed'?await n(db,'SELECT count(*) n FROM bo_variant_topology_retired'):0;
 return {phase:s.phase,checks:JSON.parse(s.checks),checkout:'OFF',products,distinctCountReceipts:distinct,retired,priorV1Retired:old};
}
async function advance(db,expected,next,checks){
 const s=await first(db,'SELECT phase,checks FROM '+stage+' WHERE singleton=1');assert(s?.phase===expected,'qa_stage_changed');
 const r=await db.prepare('UPDATE '+stage+' SET phase=?,checks=? WHERE singleton=1 AND phase=?').bind(next,JSON.stringify([...JSON.parse(s.checks),...checks]),expected).run();
 assert(r.success===true,'qa_stage_save_unconfirmed');
}
export async function executeStage(db,action){
 const s=await status(db);
 if(action==='setup'){
  assert(s.empty,'qa_setup_requires_empty');
  const steps=fixtureStatements();let rejected=false;
  try{await batch(db,[...steps,S("UPDATE "+ctl+" SET probe=1 WHERE singleton=1")])}catch(e){rejected=/qa_fixture_immutable/.test(String(e.message??e));}
  assert(rejected,'qa_setup_failure_not_confirmed');assert((await status(db)).empty,'qa_setup_rollback_failed');
  await batch(db,steps);await checkOriginal(db);return status(db);
 }
 if(action==='v1'){
  assert(s.phase==='setup'&&s.priorV1Retired===0,'qa_stage_changed');
  const packet={productId:'SYN-P1',sku:'SYN-SKU-1',expectedMetadataVersion:0,expectedStockVersion:1,colors:colors1,ownerUid:OWNER,sourceSha:SOURCE,backupSha:'b'.repeat(64),reviewedCommit:CANDIDATE,ownerApprovalSha:'d'.repeat(64),approvedAt:NOW,legacyAliases:[]};
  const m=await variantTopologyMigrationPlan(packet);await batch(db,m.statements);
  const c={type:'variant_topology_convert',id:op(1),productId:packet.productId,expectedSKU:packet.sku,expectedMetadataVersion:0,expectedStockVersion:1,colors:colors1,approvalDigest:m.approvalDigest,confirmNoHistoricalMapping:true,confirmPhysicalCounts:true};
  const r=success(await admin(db,c),'qa_v1_convert');assert(r.variantTopology===true&&await topologyNamespace(db)==='installed','qa_v1_receipt_unconfirmed');
  await advance(db,'setup','v1',['prior V1 immutable evidence']);return status(db);
 }
 if(action==='v2'){
  assert(s.phase==='v1'&&s.priorV1Retired===1,'qa_stage_changed');
  await batch(db,generalSchema.map(q=>S(q)));
  assert(await generalTopologyNamespace(db)==='installed'&&await topologyNamespace(db)==='installed','qa_namespace_unconfirmed');
  const denied=await admin(db,review(7,colorsA),{generalVariantPolicy:null});assert(!denied.ok&&denied.code==='variant_topology_disabled','qa_default_off_failed');
  const wrong=await admin(db,review(7,colorsA),{actor:{...actor,uid:'synthetic-wrong-owner'}});assert(!wrong.ok,'qa_wrong_owner_accepted');
  const history=success(await admin(db,review(2,colorsA)),'qa_history_review');assert(!history.eligible&&history.blockers.includes('any_order_or_return_reference'),'qa_history_not_blocked');
  success(await admin(db,{type:'count',id:op(60),rows:[{productId:'SYN-P6',variantKey:'',counted:0,expectedVersion:1}]}),'qa_prior_count_seed');
  const counted=await admin(db,review(6,colorsA));assert(!counted.ok||!counted.eligible,'qa_counted_not_blocked');
  await advance(db,'v1','v2',['exact V2 namespace','default OFF','wrong owner denied','historical Pending blocked','previous zero count blocked']);return status(db);
 }
 if(action==='case-a'){
  assert(s.phase==='v2'&&s.retired===0,'qa_stage_changed');
  const r=success(await admin(db,review(7,colorsA)),'qa_review_a');assert(r.eligible&&r.convertReady,'qa_review_a_not_eligible');
  const c=command(r,7,colorsA,701);
  assert(!(await admin(db,{...c,expectedMetadataVersion:0})).ok,'qa_stale_accepted');assert(!(await admin(db,{...c,approvalDigest:'0'.repeat(64)})).ok,'qa_wrong_digest_accepted');
  assert(await n(db,'SELECT count(*) n FROM bo_variant_general_control')===0,'qa_reject_mutated');
  const converted=success(await admin(db,c),'qa_convert_a');assert(converted.variantTopologyGeneral&&converted.draftCounts.length===2,'qa_result_a');
  assert(await n(db,"SELECT count(*) n FROM bo_stock WHERE product_id='SYN-P7' AND qty=0 AND version=0")===2,'qa_initial_zero_a');
  for(const [i,row] of converted.draftCounts.entries())success(await admin(db,{type:'count',id:op(710+i),rows:[row]}),'qa_count_a');
  assert((await admin(db,c)).replayed===true,'qa_replay_a');
  assert((await admin(db,{type:'operation_recover',id:c.id},{generalVariantPolicy:null})).replayed===true,'qa_recovery_a');
  await advance(db,'v2','case_a',['stale metadata denied','wrong digest denied','first SKU zero before count','first SKU 1/0 separate confirmation','replay/recovery']);return status(db);
 }
 if(action==='case-b'){
  assert(s.phase==='case_a'&&s.retired===1&&s.distinctCountReceipts===2,'qa_stage_changed');
  const firstStock=await read(db,"SELECT variant_key,qty,version FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key");
  const old=await read(db,'SELECT product_id,variant_key,old_qty,old_version,approval_digest FROM bo_variant_topology_retired ORDER BY product_id');
  const r=success(await admin(db,review(8,colorsB)),'qa_review_b');assert(r.eligible&&r.convertReady,'qa_review_b_not_eligible');const c=command(r,8,colorsB,801);
  await db.prepare('UPDATE '+stage+' SET fault=1 WHERE singleton=1').run();
  let failure;try{failure=await admin(db,c)}finally{await db.prepare('UPDATE '+stage+' SET fault=0 WHERE singleton=1').run();}
  assert(failure&&!failure.ok,'qa_fault_not_observed');
  assert(await n(db,"SELECT count(*) n FROM bo_variant_general_control WHERE product_id='SYN-P8'")===0,'qa_approval_rollback_failed');
  assert(await n(db,"SELECT count(*) n FROM bo_admin_receipts WHERE id=?",c.id)===0,'qa_receipt_rollback_failed');
  assert(await n(db,"SELECT count(*) n FROM bo_stock WHERE product_id='SYN-P8' AND variant_key='' AND qty=0 AND version=1")===1,'qa_stock_rollback_failed');
  const converted=success(await admin(db,c),'qa_convert_b');assert(converted.variantTopologyGeneral&&converted.draftCounts.length===2,'qa_result_b');
  assert(await n(db,"SELECT count(*) n FROM bo_stock WHERE product_id='SYN-P8' AND qty=0 AND version=0")===2,'qa_initial_zero_b');
  for(const [i,row] of converted.draftCounts.entries())success(await admin(db,{type:'count',id:op(810+i),rows:[row]}),'qa_count_b');
  assert(same(await read(db,"SELECT variant_key,qty,version FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key"),firstStock),'qa_cross_sku_mutation');
  assert(same(await read(db,'SELECT product_id,variant_key,old_qty,old_version,approval_digest FROM bo_variant_topology_retired ORDER BY product_id'),old),'qa_old_v1_mutated');
  const final=await status(db);assert(final.retired===2&&final.priorV1Retired===1&&final.distinctCountReceipts===4,'qa_final_receipts');
  const expected=[['SYN-P7','အကြည်',1],['SYN-P7','ပန်းရောင်',0],['SYN-P8','ခရမ်းရောင်',0],['SYN-P8','အပြာ',3]];
  assert(expected.every(([id,key,qty])=>final.products.some(p=>p.product_id===id&&p.variant_key===key&&p.qty===qty&&p.confirmed===1)),'qa_final_qty');
  await checkOriginal(db);
  await advance(db,'case_a','complete',['D1 atomic approval/receipt/stock rollback','second SKU 0/3 separate confirmation','other SKU intact','old V1 intact','historical and opening evidence intact','checkout OFF']);return status(db);
 }
 throw Error('qa_action_not_allowed');
}
