import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {originalReference,optimizedReference,optimizeReferenceScan} from '../server/business/general-reference-prefilter.mjs';
import {variantTopologyDiagnosticQueries,variantTopologySchema} from '../server/business/variant-topology.mjs';
import {generalSchema} from '../server/business/variant-topology-general.mjs';
test('lexical proof preserves exact original reference checks across escaped and case-sensitive values and keys',()=>{
 const db=new DatabaseSync(':memory:');
 const q=db.prepare('WITH t(pid,sku,a) AS (VALUES(?,?,?)) SELECT '+originalReference('t.a')+' old,'+optimizedReference('t.a')+' new FROM t');
 const cases=[
  'null','{}','[]','123','true','"unrelated"','"SYN-P7"','"syn-p7"','"  Syn-P7  "',
  '{"cartKey":"sYn-P7_red"}','{"other":"SYN-P7_red"}','{"prefixSYN-P7suffix":3}','{"name":"SYN-SKU-7"}',
  '{"name":"\\u0053YN-P7"}','{"\\u0053YN-P7":1}','{"Cart\\u004bey":"\\u0053YN-P7_red"}','{"other":"\\\\escaped"}',
  '{"nested":[{"label":"Blue"}]}','{"nested":[{"id":"SYN-P7"}]}','{"SYN-SKU-7_extra":0}','{"empty":null}',
  '"\\u0000SYN-P7"','{"x":"မြန်မာ"}','["SYN-P70","SYN-P70_red"]','{"x":"\\u00e9"}',
  null,123,'{"x":"SYN-SKU-7"}','{"x":"0000"}'
 ];
 for(const a of cases){
  for(const [pid,sku] of [['SYN-P7','SYN-SKU-7'],['123','0000'],['x','non_ascii_é'],['',''],[null,'SYN-P7']]){
   const r=q.get(pid,sku,a);assert.equal(r.new,r.old,JSON.stringify({pid,sku,a}));
  }
 }
 for(const a of ['{bad', '[', 'bad']){assert.throws(()=>q.get('SYN-P7','SYN-SKU-7',a));}
 db.close();
});
test('V2 optimization source is exactly bounded and V1 SQL remains unmodified',()=>{
 const q=variantTopologyDiagnosticQueries({productId:'SYN-P7',expectedSKU:'SYN-SKU-7',expectedMetadataVersion:1,expectedStockVersion:1})[0].sql;
 const optimized=optimizeReferenceScan(q);
 assert.equal((optimized.match(/THEN 0 ELSE EXISTS\(SELECT 1 FROM json_tree/g)||[]).length,15);
 assert.ok(!variantTopologySchema.some(x=>x.includes('char(92)')));
 assert.equal(generalSchema.filter(x=>x.includes('char(92)')).length,2);
 assert.throws(()=>optimizeReferenceScan(q.replace("json_tree(o.body)","json_tree(o.changed)")),/general_reference_source_drift/);
});
