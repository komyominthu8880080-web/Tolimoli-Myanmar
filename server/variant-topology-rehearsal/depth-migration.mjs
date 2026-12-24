// Dedicated TEST-only compatibility migration. Old manifest and all baseline
// rows are checked inside the same atomic batch before the single trigger swap.
import {DEDICATED_DB_ID,expectedSchemaHash,migrationNames,protectedChecks,productRows,readObjects,schemaHash,verifyManifest} from './fixture.mjs';
import {restrictedVariantPreviewSchema} from './production-source/restricted-variant-preview.mjs';
const table='qa_variant_depth_migration_evidence',policy='expr-depth-100-v1';
const names=migrationNames.map(s=>"'"+s+"'").join(',');
const platform="name NOT GLOB 'sqlite_*' AND NOT (name='_cf_KV' AND type='table')";
const DDL="CREATE TABLE "+table+"(name TEXT PRIMARY KEY CHECK(name IN("+names+")),passed INTEGER NOT NULL CONSTRAINT qa_variant_depth_evidence_pass CHECK(passed=1),source_schema TEXT NOT NULL CHECK(source_schema='"+expectedSchemaHash+"'),policy TEXT NOT NULL CHECK(policy='"+policy+"'),db_id TEXT NOT NULL CHECK(db_id='"+DEDICATED_DB_ID+"'),at_ms INTEGER NOT NULL CHECK(at_ms>0))";
const S=(sql,...params)=>({sql,params});
const currentGuard=restrictedVariantPreviewSchema.find(s=>s.startsWith('CREATE TRIGGER qa_restricted_variant_guard '));
const evidence=(name,query,params,at)=>S("INSERT INTO "+table+" SELECT ?,q.ok,?,?,?,? FROM ("+query+") q",name,expectedSchemaHash,policy,DEDICATED_DB_ID,at,...params);
const literalEvidence=(name,value,at)=>S("INSERT INTO "+table+" VALUES(?,?,?,?,?,?)",name,value,expectedSchemaHash,policy,DEDICATED_DB_ID,at);
export async function migrationStatements(objects,at,{fault=false}={}){
 if(await schemaHash(objects)!==expectedSchemaHash||!Number.isSafeInteger(at)||at<=0||typeof fault!=='boolean')throw Error('qa_depth_old_manifest_required');
 const raw=JSON.stringify(objects);
 const schemaGuard="SELECT CASE WHEN (SELECT count(*) FROM sqlite_master WHERE "+platform+" AND name<>'"+table+"')=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM json_each(?) e WHERE NOT EXISTS(SELECT 1 FROM sqlite_master a WHERE a.name=json_extract(e.value,'$.name') AND a.type=json_extract(e.value,'$.type') AND a.tbl_name=json_extract(e.value,'$.tbl_name') AND a.sql IS json_extract(e.value,'$.sql'))) THEN 1 ELSE 0 END ok";
 const pre="SELECT CASE WHEN (SELECT count(*) FROM bo_documents WHERE key='P1')=1 AND EXISTS(SELECT 1 FROM bo_documents WHERE kind='product' AND key='P1' AND version=2 AND body=?) AND (SELECT count(*) FROM bo_stock WHERE product_id='P1')=1 AND EXISTS(SELECT 1 FROM bo_stock WHERE product_id='P1' AND variant_key='' AND qty=0 AND version=1) AND (SELECT count(*) FROM bo_admin_receipts)=0 AND (SELECT count(*) FROM bo_admin_movements)=0 AND (SELECT count(*) FROM bo_stock_recount_confirmed)=0 AND (SELECT count(*) FROM qa_restricted_variant_retired)=0 THEN 1 ELSE 0 END ok";
 const rows=[S(DDL),evidence('schema_match',schemaGuard,[raw,raw],at),evidence('pre_conversion',pre,[productRows[0].body],at),...protectedChecks().map((x,i)=>evidence('protected_'+(i+1),x.sql,x.params,at)),S('DROP TRIGGER qa_restricted_variant_guard'),S(currentGuard)];
 // Fault after exact trigger replacement, before completion. The CHECK
 // failure must roll back evidence table, every guard row and trigger swap.
 if(fault)rows.push(literalEvidence('complete',0,at));
 rows.push(evidence('complete',"SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE name='qa_restricted_variant_guard' AND type='trigger' AND sql=?) THEN 1 ELSE 0 END ok",[currentGuard],at),
 S("CREATE TRIGGER qa_variant_depth_migration_evidence_no_update BEFORE UPDATE ON "+table+" BEGIN SELECT RAISE(ABORT,'qa_variant_depth_evidence_immutable'); END"),
 S("CREATE TRIGGER qa_variant_depth_migration_evidence_no_delete BEFORE DELETE ON "+table+" BEGIN SELECT RAISE(ABORT,'qa_variant_depth_evidence_immutable'); END"));
 return rows;
}
