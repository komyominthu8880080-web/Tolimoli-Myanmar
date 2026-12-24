// Dedicated synthetic fixture. No live or existing TEST database access.
import {legacyRestrictedGuardSQL} from './legacy-restricted-guard.mjs';
import schema from './production-source/schema.mjs';
import {boundarySchema} from './production-source/boundary-schema.mjs';
import {restrictedVariantPreviewSchema,restrictedVariantPreviewMarker} from './production-source/restricted-variant-preview.mjs';
import {BUSINESS_SCOPE} from './production-source/release-gate.mjs';
export const SOURCE_COMMIT='a3fb9e27a3c2f4b821589c0aed5c37e3fc2a8c71';
export const DEDICATED_DB_ID='2f67e17e-166c-4afa-88ca-b74a78371ad4';
export const OWNER='synthetic-variant-owner',NOW=1797984000000;
export const colors=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0},{name:'ခရမ်းရောင်',counted:0}];
export const scenarios={safe:{id:'P1',sku:'SKU-1'},pending:{id:'P2',sku:'SKU-2'},closed:{id:'P3',sku:'SKU-3'}};
const tag='QA_VARIANT_TOPOLOGY_D1_V1',ctl='qa_variant_topology_hosted_control',source='a'.repeat(64);
const platform="name NOT GLOB 'sqlite_*' AND NOT (name='_cf_KV' AND type='table')";
const objects=[ctl,'qa_variant_hosted_empty_guard','qa_variant_hosted_fault_guard','qa_variant_hosted_immutable_update','qa_variant_hosted_immutable_delete'];
const DDL=[
 "CREATE TABLE "+ctl+"(singleton INTEGER PRIMARY KEY CHECK(singleton=1),tag TEXT NOT NULL CHECK(tag='"+tag+"'),db_id TEXT NOT NULL,source_commit TEXT NOT NULL,probe INTEGER NOT NULL CHECK(probe=0))",
 "CREATE TRIGGER qa_variant_hosted_empty_guard BEFORE INSERT ON "+ctl+" BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE "+platform+" AND name NOT IN("+objects.map(x=>"'"+x+"'").join(',')+")) THEN RAISE(ABORT,'qa_variant_fixture_not_empty') END; END",
 "CREATE TRIGGER qa_variant_hosted_fault_guard BEFORE UPDATE OF probe ON "+ctl+" WHEN NEW.probe<>0 BEGIN SELECT RAISE(ABORT,'qa_variant_intentional_mid_batch_failure'); END",
 "CREATE TRIGGER qa_variant_hosted_immutable_update BEFORE UPDATE ON "+ctl+" WHEN NEW.probe=0 BEGIN SELECT RAISE(ABORT,'qa_variant_hosted_manifest_immutable'); END",
 "CREATE TRIGGER qa_variant_hosted_immutable_delete BEFORE DELETE ON "+ctl+" BEGIN SELECT RAISE(ABORT,'qa_variant_hosted_manifest_immutable'); END"
];
const S=(sql,...params)=>({sql,params});
const product=n=>({id:'P'+n,sku:'SKU-'+n,name:'SYNTHETIC Product '+n,price:10000,cost:5000,category:'TEST',colors:n>=250?['Green','Gold']:[]});
export const productRows=Array.from({length:336},(_,i)=>({kind:'product',key:'P'+(i+1),version:2,body:JSON.stringify(product(i+1))}));
export const docs=[...productRows,{kind:'config',key:'shop_stock_config',version:0,body:JSON.stringify({minOrderAmount:0})},{kind:'config',key:'foc_campaign_settings',version:0,body:JSON.stringify({enabled:false,gifts:[{id:'SYN-GIFT',type:'inventory',productId:'P4',variant:''}]})}];
export const stockRows=productRows.flatMap(d=>{const p=JSON.parse(d.body);return (p.colors.length?p.colors:['']).map(variant_key=>({product_id:d.key,variant_key,qty:0,version:1}))});
const item=n=>({id:'P'+n,sku:'SKU-'+n,name:'SYNTHETIC item',qty:1,color:n>=250?'Green':'',price:10000});
export const orderRows=Array.from({length:456},(_,i)=>{
 const n=i===0?2:i===1?3:4+(i%333),id='SYN-HIST-'+(i+1);
 const special=i===7||i===11,items=special?[{id:'SYN-COMBO',qty:1,price:20000,isCombo:true,bundleItems:[{id:'P4',color:''},{id:'P5',color:''}]}]:[item(n)];
 return {id,historical:1,body:JSON.stringify({id,status:i===0?'Pending':'Settled',items,payment:'COD',total:special?20000:10000,customer:'SYNTHETIC',...(special?{focGift:{id:'P6',color:'',qty:1}}:{})})};
});
const counts=stockRows.map(x=>({productId:x.product_id,variantKey:x.variant_key,qty:0}));
const reviews=[{orderId:'SYN-HIST-1',disposition:'deferred_pending',evidence:'SYNTHETIC opening review'}];
export const injectedFault=S("UPDATE "+ctl+" SET probe=1 WHERE singleton=1");
export function fixtureStatements(){return [
 ...DDL.map(x=>S(x)),S("INSERT INTO "+ctl+" VALUES(1,?,?,?,0)",tag,DEDICATED_DB_ID,SOURCE_COMMIT),
 ...[...schema,...boundarySchema,...restrictedVariantPreviewSchema.map(x=>x.startsWith('CREATE TRIGGER qa_restricted_variant_guard ')?legacyRestrictedGuardSQL:x)].map(x=>S(x)),
 S("INSERT INTO qa_restricted_variant_scope VALUES(1,?,?)",restrictedVariantPreviewMarker,OWNER),
 S("INSERT INTO bo_scope VALUES(?)",BUSINESS_SCOPE),
 S("INSERT INTO bo_documents SELECT json_extract(value,'$.kind'),json_extract(value,'$.key'),json_extract(value,'$.version'),json_extract(value,'$.body') FROM json_each(?)",JSON.stringify(docs)),
 S("INSERT INTO bo_orders SELECT json_extract(value,'$.id'),json_extract(value,'$.body'),json_extract(value,'$.historical') FROM json_each(?)",JSON.stringify(orderRows)),
 S("INSERT INTO bo_stock SELECT json_extract(value,'$.product_id'),json_extract(value,'$.variant_key'),0,0 FROM json_each(?)",JSON.stringify(stockRows)),
 S("INSERT INTO bo_release_gate VALUES(1,?,?,?,?)",'frozen',source,1,1),
 S("INSERT INTO bo_opening_stage VALUES(1,?,?,?)",source,stockRows.length,JSON.stringify(['SYN-HIST-1'])),
 S("INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)",'zero_pending',0,OWNER,NOW-100),
 S("INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)",source,OWNER,NOW-90,JSON.stringify(counts),JSON.stringify(reviews)),
 S("UPDATE bo_release_gate SET phase='active'")
]}
export const prep=(db,s)=>s.params.length?db.prepare(s.sql).bind(...s.params):db.prepare(s.sql);
export const readObjects=async db=>(await db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE "+platform+" ORDER BY type,name").all()).results;
const norm=x=>String(x??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
export const schemaHash=async objects=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(objects.map(x=>[x.type,x.name,x.tbl_name,norm(x.sql)]))))),x=>x.toString(16).padStart(2,'0')).join('');
export const expectedSchemaHash='e3c9bed58eb23ed9bc4db8994c47fef1c2498479965e1d09e73102cc06a881ef';
export const expectedMigratedSchemaHash='ad27ff698fec55166345230979142578bc6064efa4dbb50b6ceb7fe7cfccb8bc';
export const migrationNames=['schema_match','pre_conversion','protected_1','protected_2','protected_3','protected_4','protected_5','protected_6','complete'];
export async function verifyManifest(db){
 const objects=await readObjects(db);if(!objects.length)return {ok:true,empty:true};
 const hash=await schemaHash(objects);if(hash!==expectedSchemaHash&&hash!==expectedMigratedSchemaHash)return {ok:false};
 const r=await db.prepare("SELECT tag,db_id,source_commit,probe FROM "+ctl+" WHERE singleton=1").first();
 const ok=r?.tag===tag&&r.db_id===DEDICATED_DB_ID&&r.source_commit===SOURCE_COMMIT&&r.probe===0;
 if(!ok)return {ok:false};
 if(hash===expectedSchemaHash)return {ok:true,empty:false,needsDepthMigration:true};
 const ev=(await db.prepare("SELECT name,passed,source_schema,policy,db_id,at_ms FROM qa_variant_depth_migration_evidence ORDER BY name").all()).results;
 const good=Array.isArray(ev)&&ev.length===migrationNames.length&&migrationNames.every(n=>ev.some(x=>x.name===n&&x.passed===1&&x.source_schema===expectedSchemaHash&&x.policy==='expr-depth-100-v1'&&x.db_id===DEDICATED_DB_ID&&Number.isSafeInteger(x.at_ms)&&x.at_ms>0))&&new Set(ev.map(x=>x.at_ms)).size===1;
 return {ok:good,empty:false,needsDepthMigration:false};
}
const eq=(table,base,keys,columns,where='1')=>S("SELECT CASE WHEN (SELECT count(*) FROM "+table+" a WHERE "+where+")=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM json_each(?) e WHERE NOT EXISTS(SELECT 1 FROM "+table+" a WHERE "+where+" AND "+[...keys,...columns].map(k=>"a."+k+"=json_extract(e.value,'$."+k+"')").join(' AND ')+")) THEN 1 ELSE 0 END ok",JSON.stringify(base),JSON.stringify(base));
export const protectedChecks=()=>[
 eq('bo_documents',docs.filter(d=>d.key!=='P1'),['kind','key'],['version','body'],"a.key<>'P1'"),
 eq('bo_stock',stockRows.filter(d=>d.product_id!=='P1'),['product_id','variant_key'],['qty','version'],"a.product_id<>'P1'"),
 eq('bo_orders',orderRows,['id'],['body','historical']),
 eq('bo_opening_movements',stockRows.map(x=>({product_id:x.product_id,variant_key:x.variant_key,opening_qty:0})),['product_id','variant_key'],['opening_qty']),
 S("SELECT CASE WHEN (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM qa_restricted_variant_scope WHERE singleton=1 AND marker=? AND owner_uid=?) AND EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='active' AND source_sha=? AND archive_verified=1 AND writer_fence_verified=1) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0 AND owner_uid=? AND approved_at=1797983999900) AND EXISTS(SELECT 1 FROM bo_opening_receipt WHERE singleton=1 AND source_sha=? AND uid=? AND at_ms=1797983999910 AND counts=? AND reviews=?) AND EXISTS(SELECT 1 FROM bo_opening_stage WHERE singleton=1 AND source_sha=? AND expected_lines=? AND review_ids=?) THEN 1 ELSE 0 END ok",BUSINESS_SCOPE,restrictedVariantPreviewMarker,OWNER,source,OWNER,source,OWNER,JSON.stringify(counts),JSON.stringify(reviews),source,stockRows.length,JSON.stringify(['SYN-HIST-1'])),
 S("SELECT CASE WHEN "+['bo_receipts','bo_movements','bo_order_state','bo_order_demand_override','bo_legacy_state','bo_payment_evidence','bo_member_identities','bo_guest_sessions','bo_chat_threads','bo_chat_messages','bo_chat_media','bo_chat_media_chunks','bo_chat_status_receipts','bo_chat_telegram_outbox','bo_chat_telegram_topic','bo_member_invite','bo_provider_outbox'].map(n=>"(SELECT count(*) FROM "+n+")=0").join(" AND ")+" THEN 1 ELSE 0 END ok")
];
export function checkResults(rs){return Array.isArray(rs)&&rs.length===protectedChecks().length&&rs.every(x=>x?.results?.length===1&&x.results[0].ok===1)}
