// Fixed synthetic benchmark only. Namespaced so historic QA evidence is immutable.
import schema from './production-source/schema.mjs';
import {boundarySchema} from './production-source/business-http.mjs';
import {variantTopologyDiagnosticQueries} from './production-source/variant-topology.mjs';
import {optimizeReferenceScan} from './full-size-prefilter.mjs';
const prefix='qa_cost25_';
const ctl=prefix+'control';
const SHA='58bd96d91aa149a0c56fba83767faaf75494622c';
const source='a'.repeat(64), owner='SYNTHETIC-COST-OWNER', now=1798156800000;
const ns=q=>q.replace(/\bbo_[a-z_]+/g,x=>prefix+x);
const st=(db,q,...p)=>p.length?db.prepare(q).bind(...p):db.prepare(q);
const all=async(db,q,...p)=>(await st(db,q,...p).all()).results;
const first=async(db,q,...p)=>(await all(db,q,...p))[0];
const ensure=(v,c)=>{if(!v)throw Error('qa_'+c);};
const prod=n=>({id:'COST-P'+n,sku:'COST-SKU-'+n,name:'SYNTHETIC product '+n,price:10000,cost:5000,category:'TEST',colors:n>=250?['Red','Blue']:[],isHidden:false});
const item=n=>({id:'COST-P'+n,sku:'COST-SKU-'+n,name:'SYNTHETIC item',color:n>=250?'Red':'',qty:1,price:10000});
const aliases=Array.from({length:4},(_,i)=>({oldId:i%2?'COST-OLD-'+i:'COST-P'+(i+4),oldSku:i%2?'COST-SKU-'+(i+4):'COST-OLD-SKU-'+i,currentId:'COST-P'+(i+4),currentSku:'COST-SKU-'+(i+4),count:1}));
const orders=Array.from({length:456},(_,i)=>({id:'COST-ORDER-'+i,items:[i<4?{...item(i+4),id:aliases[i].oldId,sku:aliases[i].oldSku}:item(8+i%329),item(8+(i+11)%329)],payment:'COD',total:20000,status:i===0?'Pending':'Settled',customer:'SYNTHETIC'}));
const products=Array.from({length:336},(_,i)=>prod(i+1));
const counts=products.flatMap(p=>(p.colors.length?p.colors:['']).map(variantKey=>({productId:p.id,variantKey,qty:0})));
const packet={productId:'COST-P1',expectedSKU:'COST-SKU-1',expectedMetadataVersion:1,expectedStockVersion:1,legacyAliases:aliases};
export const costActions=['cost-status','cost-setup','cost-baseline','cost-optimized','cost-adversarial'];
function setupSteps(db){
 const s=(q,...p)=>st(db,ns(q),...p);
 return [st(db,'CREATE TABLE '+ctl+'(singleton INTEGER PRIMARY KEY CHECK(singleton=1),source TEXT NOT NULL,stage TEXT NOT NULL,baseline TEXT,optimized TEXT,challenge TEXT)'),
 st(db,'INSERT INTO '+ctl+' VALUES(1,?,\'setup\',NULL,NULL,NULL)',SHA),
 ...[...schema,...boundarySchema].map(q=>s(q)),
 s("INSERT INTO bo_scope VALUES('tolimoli-business-live-v1')"),
 s("INSERT INTO bo_release_gate VALUES(1,'frozen',?,1,1)",source),
 s("INSERT INTO bo_documents SELECT 'product',json_extract(value,'$.id'),1,value FROM json_each(?)",JSON.stringify(products)),
 s("INSERT INTO bo_documents VALUES('config','shop_stock_config',0,'{\"minOrderAmount\":0}'),('config','shop_categories',0,'{\"0\":\"TEST\"}')"),
 s("INSERT INTO bo_orders SELECT json_extract(value,'$.id'),value,1 FROM json_each(?)",JSON.stringify(orders)),
 s("INSERT INTO bo_stock SELECT json_extract(value,'$.productId'),json_extract(value,'$.variantKey'),0,0 FROM json_each(?)",JSON.stringify(counts)),
 s("INSERT INTO bo_opening_stage VALUES(1,?,?, '[]')",source,counts.length),
 s("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)",owner,now-100),
 s("INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,'[]')",source,owner,now-90,JSON.stringify(counts)),
 s("UPDATE bo_release_gate SET phase='active' WHERE singleton=1")];
}
export async function runCost(db,action){
 const prior=await first(db,"SELECT c.db_id, c.source, s.phase, s.fault, json_array_length(s.checks) checks FROM qa_general_variant_hosted_control c CROSS JOIN qa_general_variant_hosted_stage s");
 ensure(prior?.db_id==='8ab6267f-879e-413a-9c63-f2f6dcb98350'&&prior.source==='636cea1e6dc6676c2bd226d5d6ac5b30207acdee'&&prior.phase==='complete'&&prior.fault===0&&prior.checks===19,'prior_evidence');
 const tables=await all(db,"SELECT name FROM sqlite_master WHERE name GLOB 'qa_cost25_*'");
 if(!tables.length){if(action==='cost-status')return {phase:'cost-empty',checks:[],priorChecks:19};ensure(action==='cost-setup','cost_empty');const r=await db.batch(setupSteps(db));ensure(r.every(x=>x.success===true),'setup_failed');}
 const state=await first(db,'SELECT * FROM '+ctl+' WHERE singleton=1');ensure(state?.source===SHA,'source_mismatch');
 if(action==='cost-baseline'||action==='cost-optimized'){
  const base=action==='cost-baseline';ensure(state.stage===(base?'setup':'baseline'),'cost_stage');
  const expected=state.stage, running=base?'baseline-running':'optimized-running';const claim=await st(db,'UPDATE '+ctl+' SET stage=? WHERE singleton=1 AND stage=? RETURNING stage',running,expected).all();ensure(claim.results?.[0]?.stage===running,'cost_already_claimed');
  const [q]=variantTopologyDiagnosticQueries(packet);const r=await st(db,ns(base?q.sql:optimizeReferenceScan(q.sql)),...q.params).all();
  ensure(r.success===true&&r.results?.length===1&&Object.values(r.results[0]).every(v=>v===1),'fixture_not_eligible');
  const m=r.meta;ensure(Number.isFinite(m?.rows_read)&&Number.isFinite(m?.rows_written)&&m.rows_written===0,'unknown_cost');
  const summary={source:SHA,rowsRead:m.rows_read,rowsWritten:m.rows_written,flags:r.results[0],durationMs:m.timings?.sql_duration_ms??m.duration};
  if(!base)ensure(JSON.stringify(JSON.parse(state.baseline).flags)===JSON.stringify(summary.flags),'flags_differ');
  const col=base?'baseline':'optimized';await st(db,'UPDATE '+ctl+' SET stage=?, '+col+'=? WHERE singleton=1 AND stage=?',col,JSON.stringify(summary),running).run();
 }else if(action==='cost-adversarial'){
  ensure(state.stage==='optimized','cost_stage');const claim=await st(db,'UPDATE '+ctl+" SET stage='adversarial-running' WHERE singleton=1 AND stage='optimized' RETURNING stage").all();ensure(claim.results?.[0]?.stage==='adversarial-running','cost_already_claimed');
  // Escaped target string: raw lexical prefilter must NOT skip exact decoded match.
  const bad='{"id":"COST-ESCAPED","items":[{"id":"COST-P8","sku":"COST-SKU-8","name":"\\u0043OST-P1","qty":1,"color":"","price":10000}],"payment":"COD","status":"Settled","total":10000,"customer":"SYNTHETIC"}';
  await st(db,ns('INSERT INTO bo_orders VALUES(?,?,1)'),'COST-ESCAPED',bad).run();
  const [q]=variantTopologyDiagnosticQueries(packet);
  const r=await st(db,ns(optimizeReferenceScan(q.sql)),...q.params).all();
  ensure(r.results?.length===1&&r.results[0].any_order_or_return_reference===0,'escaped_reference_missed');
  await st(db,'UPDATE '+ctl+' SET stage=\'complete\',challenge=? WHERE singleton=1 AND stage=\'adversarial-running\'',JSON.stringify({escapedTargetBlocked:true,rowsRead:r.meta.rows_read,flags:r.results[0]})).run();
 }
 const final=await first(db,'SELECT * FROM '+ctl+' WHERE singleton=1');
 const sizes=await first(db,ns("SELECT (SELECT count(*) FROM bo_documents WHERE kind='product') products,(SELECT count(*) FROM bo_orders) orders,(SELECT count(*) FROM bo_stock) stock,(SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1) checkout"));
 ensure(sizes.products===336&&sizes.orders===(final.stage==='complete'?457:456)&&sizes.checkout===0,'fixture_size');
 return {phase:'cost-'+final.stage,priorChecks:19,checks:['336 synthetic products; 456 multi-line historical orders; 4 exact aliases','previous TEST evidence preserved','checkout OFF',...(final.baseline?['baseline '+JSON.parse(final.baseline).rowsRead+' rows read']:[]),...(final.optimized?['optimized '+JSON.parse(final.optimized).rowsRead+' rows read']:[]),...(final.challenge?['escaped target blocked']:[])],baseline:final.baseline?JSON.parse(final.baseline):null,optimized:final.optimized?JSON.parse(final.optimized):null,challenge:final.challenge?JSON.parse(final.challenge):null,sizes};
}
