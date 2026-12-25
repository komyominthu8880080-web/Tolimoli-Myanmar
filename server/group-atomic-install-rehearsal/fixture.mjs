// TEST ONLY, synthetic fixture and bounded readback. The production-shaped
// SQL sources are copied byte-for-byte from the pinned candidate; this wrapper
// never imports the production HTTP handler or calls a business DB binding.
import schema from './production-source/schema.mjs';
import {boundarySchema} from './production-source/boundary-schema.mjs';
import {BUSINESS_SCOPE} from './production-source/release-gate.mjs';
export const SOURCE_COMMIT='7b36376b25d75f0f9d60cf53adc16d52ac98d91a';
export const fixtureTag='QA_GROUP_ATOMIC_INSTALL_V1_1022f2e61c5a';
export const clockMs=1797984000000;
const archiveSha='a'.repeat(64),approvalDigest='c'.repeat(64);
export const metadata=Object.freeze({archiveSha,reviewedCommit:SOURCE_COMMIT,approvalDigest,at:clockMs});
export const control='qa_group_atomic_rehearsal_control';
const platform="name NOT GLOB 'sqlite_*' AND NOT (name='_cf_KV' AND type='table')";
const controlObjects=[control,'qa_group_atomic_initial_guard','qa_group_atomic_stage_guard','qa_group_atomic_fault_guard','qa_group_atomic_no_delete'];
const allowed=controlObjects.map(s=>"'"+s+"'").join(',');
const controlDDL=[
 `CREATE TABLE ${control}(singleton INTEGER PRIMARY KEY CHECK(singleton=1),tag TEXT NOT NULL CHECK(tag='${fixtureTag}'),db_id TEXT NOT NULL,source_commit TEXT NOT NULL CHECK(source_commit='${SOURCE_COMMIT}'),stage TEXT NOT NULL CHECK(stage IN('ready','rollback_verified','loss_recovered','complete')),probe INTEGER NOT NULL CHECK(probe=0))`,
 `CREATE TRIGGER qa_group_atomic_initial_guard BEFORE INSERT ON ${control} BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE ${platform} AND name NOT IN(${allowed})) THEN RAISE(ABORT,'qa_fixture_not_empty') END; END`,
 `CREATE TRIGGER qa_group_atomic_stage_guard BEFORE UPDATE ON ${control} WHEN NEW.probe=0 BEGIN SELECT CASE WHEN NEW.singleton<>OLD.singleton OR NEW.tag<>OLD.tag OR NEW.db_id<>OLD.db_id OR NEW.source_commit<>OLD.source_commit OR NOT ((OLD.stage='ready' AND NEW.stage='rollback_verified') OR (OLD.stage='rollback_verified' AND NEW.stage='loss_recovered') OR (OLD.stage='loss_recovered' AND NEW.stage='complete')) THEN RAISE(ABORT,'qa_stage_conflict') END; END`,
 `CREATE TRIGGER qa_group_atomic_fault_guard BEFORE UPDATE OF probe ON ${control} WHEN NEW.probe<>0 BEGIN SELECT RAISE(ABORT,'qa_group_intentional_mid_batch_failure'); END`,
 `CREATE TRIGGER qa_group_atomic_no_delete BEFORE DELETE ON ${control} BEGIN SELECT RAISE(ABORT,'qa_manifest_immutable'); END`
];
const S=(sql,...params)=>({sql,params});
export function fixtureStatements(dbid){
 const owner='synthetic-owner',buyer='synthetic-buyer',order={id:'SYN-ARCHIVE-1',status:'Pending',customer:'SYNTHETIC receiver',total:24000};
 const doc=(kind,key,version,body)=>S('INSERT INTO bo_documents VALUES(?,?,?,?)',kind,key,version,JSON.stringify(body));
 // The guard checks emptiness atomically before *any* production-shaped CREATE.
 return [...controlDDL.map(s=>S(s)),S(`INSERT INTO ${control} VALUES(1,?,?,?,'ready',0)`,fixtureTag,dbid,SOURCE_COMMIT),
 ...[...schema,...boundarySchema].map(s=>S(s)),
 S('INSERT INTO bo_scope VALUES(?)',BUSINESS_SCOPE),
 doc('product','P1',3,{id:'P1',name:'SYNTHETIC Product',sku:'SYN-1',price:24000}),
 doc('member','M1',4,{name:'SYNTHETIC member',walletCredit:7000,points:30,manualTier:'Gold',orderCount:5,totalSpent:90000}),
 doc('coupon','C1',5,{code:'SYN-C1',used:2,limit:10,val:1000}),
 doc('config','shop_stock_config',6,{minOrderAmount:0}),
 S('INSERT INTO bo_orders VALUES(?,?,1)',order.id,JSON.stringify(order)),S('INSERT INTO bo_stock VALUES(?,?,0,0)','P1',''),
 S('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)','frozen',archiveSha,1,1),
 S('INSERT INTO bo_opening_stage VALUES(1,?,1,?)',archiveSha,'[]'),
 S('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)','zero_pending',0,owner,clockMs-100),
 S('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)',archiveSha,owner,clockMs-90,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]'),
 S('INSERT INTO bo_member_identities VALUES(?,?,1)',buyer,'M1'),
 S('INSERT INTO bo_guest_sessions VALUES(?,?,?,0)','d'.repeat(64),'guest_'+'e'.repeat(32),clockMs+10000),
 S("UPDATE bo_release_gate SET phase='active'"),
 S("INSERT INTO bo_chat_threads VALUES(?,?,'open',?,0)",'SYN-PRIVATE-THREAD',buyer,clockMs-70),
 S("INSERT INTO bo_chat_messages(id,thread_id,author_uid,sender,text,at_ms) VALUES(?,?,?,'user',?,?)",'SYN-PRIVATE-MESSAGE','SYN-PRIVATE-THREAD',buyer,'SYNTHETIC private inquiry',clockMs-60),
 S("UPDATE bo_release_gate SET phase='active'")
 ];
}
export const statement=(db,s)=>s.params.length?db.prepare(s.sql).bind(...s.params):db.prepare(s.sql);
export const readObjects=async db=>(await db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE "+platform+" ORDER BY type,name").all()).results;
const norm=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const json=v=>JSON.stringify(canonical(v));
const ident=s=>'"'+s.replaceAll('"','""')+'"';
export const baseObjects=objects=>objects.filter(x=>!x.name.startsWith('bo_community_')).map(x=>({type:x.type,name:x.name,tbl_name:x.tbl_name,sql:norm(x.sql)}));
export const schemaHash=objects=>sha(json(baseObjects(objects)));
export const baseTables=objects=>baseObjects(objects).filter(x=>x.type==='table'&&x.name!==control).map(x=>x.name).sort();
export async function fixtureDataHash(db,objects){
 // Called only after baseline metadata and the dedicated control marker were
 // verified. No arbitrary user SQL/identifier; bounded expected tables only.
 const tables=baseTables(objects);
 if(tables.length>40)throw Error('qa_fixture_unconfirmed');
 const q=[...tables.map(name=>db.prepare('SELECT * FROM '+ident(name)+' LIMIT 17')),db.prepare("SELECT name,seq FROM sqlite_sequence WHERE name NOT GLOB 'bo_community_*' ORDER BY name LIMIT 17")];
 const result=await db.batch(q);
 if(result.length!==q.length||result.some(r=>!Array.isArray(r.results)||r.results.length>=17))throw Error('qa_fixture_unconfirmed');
 return sha(json({tables:tables.map((name,i)=>[name,result[i].results.map(json).sort()]),sequence:result.at(-1).results}));
}
export async function readControl(db,dbid){const r=await db.prepare(`SELECT tag,db_id,source_commit,stage,probe FROM ${control} WHERE singleton=1`).first();return r?.tag===fixtureTag&&r.db_id===dbid&&r.source_commit===SOURCE_COMMIT&&r.probe===0&&['ready','rollback_verified','loss_recovered','complete'].includes(r.stage)?r:null}
export const advanceStage=(db,before,after)=>db.prepare(`UPDATE ${control} SET stage=? WHERE singleton=1 AND stage=? RETURNING stage`).bind(after,before).first();
export const injectedFault=S(`UPDATE ${control} SET probe=1 WHERE singleton=1`);
