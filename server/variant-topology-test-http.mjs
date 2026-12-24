// Dedicated TEST-only restricted Admin workflow, no other binding or arbitrary SQL.
import {migrationStatements} from './variant-topology-rehearsal/depth-migration.mjs';
import {verifiedTestOwner} from './group-migration-rehearsal/test-owner.mjs';
import {DEDICATED_DB_ID,SOURCE_COMMIT,OWNER,NOW,colors,scenarios,productRows,docs,stockRows,orderRows,fixtureStatements,injectedFault,prep,verifyManifest,protectedChecks,checkResults,readObjects,schemaHash,expectedSchemaHash} from './variant-topology-rehearsal/fixture.mjs';
import {boundedAdmin} from './variant-topology-rehearsal/production-source/bounded-admin.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from './variant-topology-rehearsal/production-source/release-gate.mjs';
export const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
const prefix='/api/variant-topology-test/',actor=Object.freeze({scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:OWNER});
const out=(status,body)=>Response.json({...body,testOnly:true},{status,headers:{'Cache-Control':'private,no-store,max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const fail=(status,code,extra={})=>out(status,{ok:false,code,...extra});
const exact=(c,k)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===k.length&&k.every(x=>Object.hasOwn(c,x));
const op=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const variantTestConfig=e=>e.APP_ENV==='rehearsal'&&e.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&e.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&e.QA_VARIANT_TOPOLOGY_ENABLED==='1'&&e.QA_VARIANT_TOPOLOGY_DB_ID===DEDICATED_DB_ID&&!!e.QA_VARIANT_TOPOLOGY_DB?.prepare&&!!e.QA_VARIANT_TOPOLOGY_DB?.batch&&e.QA_VARIANT_TOPOLOGY_DB!==e.TLM_REHEARSAL_DB&&e.QA_VARIANT_TOPOLOGY_DB!==e.QA_GROUP_MIGRATION_DB;
async function body(req){if(req.headers.get('content-type')?.split(';')[0]!=='application/json'||!req.body)throw Error('invalid_request');const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,s='';for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>8000){await reader.cancel();throw Error('invalid_request')}s+=decoder.decode(x.value,{stream:true})}return JSON.parse(s+decoder.decode());}
function metered(db){
 const metrics={rowsRead:0,rowsWritten:0,maxSqlMs:0,queries:0,known:true,failedBatches:0};
 const guard=()=>{if(metrics.rowsRead>=500000||metrics.rowsWritten>=5000||metrics.maxSqlMs>=10000||!metrics.known)throw Error('qa_meter_limit');};
 const record=r=>{const m=r?.meta;metrics.queries++;if(!Number.isFinite(m?.rows_read)||!Number.isFinite(m?.rows_written)||!Number.isFinite(m?.timings?.sql_duration_ms??m?.duration)){metrics.known=false;return r;}metrics.rowsRead+=m.rows_read;metrics.rowsWritten+=m.rows_written;metrics.maxSqlMs=Math.max(metrics.maxSqlMs,m.timings?.sql_duration_ms??m.duration);return r;};
 const wrap=raw=>({raw,bind(...args){return wrap(raw.bind(...args))},async all(){guard();return record(await raw.all())},async first(){guard();return record(await raw.all()).results?.[0]??null},async run(){guard();return record(await raw.run())}});
 return {metrics,guard,db:{prepare:q=>wrap(db.prepare(q)),async batch(q){guard();try{return (await db.batch(q.map(x=>x.raw))).map(record)}catch(e){metrics.failedBatches++;throw e;}}}};
}
async function batch(db,rows){const r=await db.batch(rows.map(x=>prep(db,x)));if(!Array.isArray(r)||r.length!==rows.length||r.some(x=>x?.success!==true))throw Error('qa_batch_unconfirmed');return r;}
const admin=(db,command)=>boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command,restrictedVariantPreviewEnabled:true,now:NOW});
async function state(db){
 const m=await verifyManifest(db);if(!m.ok||m.empty)return m;
 if(!checkResults(await batch(db,protectedChecks())))return {ok:false};
 const [p,stocks,ret,counts,audit,moves,docN]=await db.batch([
 db.prepare("SELECT key,version,body FROM bo_documents WHERE kind='product' AND key='P1'"),
 db.prepare("SELECT product_id,variant_key,qty,version FROM bo_stock WHERE product_id='P1' ORDER BY variant_key"),
 db.prepare("SELECT product_id,variant_key,old_qty,old_version,old_body,op,metadata_version,colors FROM qa_restricted_variant_retired"),
 db.prepare("SELECT product_id,variant_key,counted,receipt_id FROM bo_stock_recount_confirmed"),
 db.prepare("SELECT id,uid,intent,result FROM bo_admin_receipts ORDER BY id LIMIT 5"),
 db.prepare("SELECT receipt_id,product_id,variant_key,before_qty,after_qty,version,reason FROM bo_admin_movements LIMIT 2"),
 db.prepare("SELECT count(*) n FROM bo_documents")
 ]);
 const product=p.results[0],stock=stocks.results,retired=ret.results[0],count=counts.results,receipts=audit.results,movement=moves.results;
 const base=JSON.parse(productRows[0].body);
 if(!product||p.results.length!==1||docN.results[0].n!==docs.length)return {ok:false};
 if(!retired){if(ret.results.length||count.length||receipts.length||movement.length||product.version!==2||!same(JSON.parse(product.body),base)||!same(stock,[{product_id:'P1',variant_key:'',qty:0,version:1}]))return {ok:false};}
 else{
  if(ret.results.length!==1||retired.product_id!=='P1'||retired.variant_key!==''||retired.old_qty!==0||retired.old_version!==1||retired.old_body!==productRows[0].body||retired.metadata_version!==2||!same(JSON.parse(retired.colors),colors)||product.version!==3||!same(JSON.parse(product.body),{...base,colors:colors.map(x=>x.name)})||stock.length!==3||receipts.length!==count.length+1||count.length>3||new Set(count.map(x=>x.receipt_id)).size!==count.length||count.some(x=>x.product_id!=='P1'||!colors.some(c=>c.name===x.variant_key)))return {ok:false};
  const conversion=receipts.find(x=>x.id===retired.op),intent=conversion?JSON.parse(conversion.intent):null,result=conversion?JSON.parse(conversion.result):null;
  if(!conversion||conversion.uid!==OWNER||intent?.type!=='variant_topology_convert'||intent.productId!=='P1'||!same(intent.colors,colors)||result?.previewOnly!==true||result.productId!=='P1'||result.checkout!=='OFF')return {ok:false};
  for(const row of stock){const desired=colors.find(x=>x.name===row.variant_key),c=count.find(x=>x.variant_key===row.variant_key);if(!desired||row.product_id!=='P1'||row.qty!==(c?desired.counted:0)||row.version!==(c&&desired.counted>0?1:0))return {ok:false};
   if(c){const receipt=receipts.find(x=>x.id===c.receipt_id);if(!receipt||receipt.uid!==OWNER||c.product_id!=='P1'||c.counted!==desired.counted||!same(JSON.parse(receipt.intent),{id:c.receipt_id,type:'count',rows:[{productId:'P1',variantKey:desired.name,counted:desired.counted,expectedVersion:0}]}))return {ok:false};}
  }
  const positive=count.find(x=>x.variant_key===colors[0].name);
  if(positive?!same(movement,[{receipt_id:positive.receipt_id,product_id:'P1',variant_key:colors[0].name,before_qty:0,after_qty:1,version:1,reason:'physical_sellable_count'}]):movement.length!==0)return {ok:false};
 }
 return {ok:true,empty:false,needsDepthMigration:m.needsDepthMigration===true,converted:!!retired,stock:stock.map(s=>{const c=count.find(x=>x.variant_key===s.variant_key);return {name:s.variant_key,qty:s.qty,version:s.version,counted:c?.counted??null,countReceipt:c?.receipt_id??null}}),sku:'SKU-1',metadataVersion:product.version,receipt:retired?.op??null,retired:retired?{qty:retired.old_qty,version:retired.old_version}:null,allCounted:count.length===3,checkout:'OFF',fixture:{products:336,stockRows:423,orders:456},protectedPreserved:true};
}
const statusBody=(s,metrics)=>({ok:true,phase:s.empty?'empty':'ready',...(!s.empty?{...s,rollbackVerified:true}:{}),sourceCommit:SOURCE_COMMIT,metrics});
async function setup(db){
 let m=await verifyManifest(db);if(!m.ok)return {ok:false,code:'qa_fixture_conflict'};if(!m.empty)return {ok:false,code:'qa_setup_repeat_refused'};
 const rows=fixtureStatements(),fault=[...rows];fault.splice(Math.floor(fault.length/2),0,injectedFault);
 let verified=false;try{await batch(db,fault)}catch(e){verified=String(e?.message??'').includes('qa_variant_intentional_mid_batch_failure');}
 m=await verifyManifest(db);if(!verified||!m.ok||!m.empty)return {ok:false,code:'qa_atomic_rollback_unconfirmed'};
 try{await batch(db,rows)}catch{}
 const s=await state(db);return s.ok&&!s.empty?{ok:true,s}:{ok:false,code:'qa_setup_unconfirmed'};
}
async function migrateDepth(db,clock){
 const initial=await state(db);
 if(!initial.ok||initial.empty)return {ok:false,code:'qa_depth_fixture_unconfirmed'};
 if(!initial.needsDepthMigration)return {ok:true,s:initial,alreadyMigrated:true};
 if(initial.converted||initial.stock.length!==1||initial.stock[0].name!==''||initial.stock[0].qty!==0||initial.stock[0].version!==1||initial.stock[0].countReceipt)return {ok:false,code:'qa_depth_preconversion_required'};
 const objs=await readObjects(db);if(await schemaHash(objs)!==expectedSchemaHash)return {ok:false,code:'qa_depth_old_manifest_required'};
 const at=clock();let faultVerified=false;
 try{await batch(db,await migrationStatements(objs,at,{fault:true}));}
 catch(e){faultVerified=String(e?.message??'').includes('qa_variant_depth_evidence_pass');}
 const rolled=await state(db);
 if(!faultVerified||!rolled.ok||rolled.empty||!rolled.needsDepthMigration||rolled.converted)return {ok:false,code:'qa_depth_rollback_unconfirmed'};
 // No user data, no D1 reset. Exact old manifest+fixture conditions run
 // again INSIDE successful swap batch, not merely in the preflight.
 try{await batch(db,await migrationStatements(objs,at));}catch{}
 const after=await state(db);
 return after.ok&&!after.empty&&!after.needsDepthMigration?{ok:true,s:after,depthRollbackVerified:true}:{ok:false,code:'qa_depth_migration_unconfirmed'};
}
export async function variantTopologyTestHttp({request,env},options={}){
 const u=new URL(request.url);if(u.origin!==TEST_ORIGIN||u.search||request.method!=='POST'||request.headers.get('origin')!==TEST_ORIGIN||request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'||!variantTestConfig(env))return fail(404,'test_only_unavailable');
 const action=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';if(!['status','setup','migrate-depth','review','convert','count'].includes(action))return fail(404,'test_only_unavailable');
 if(!await verifiedTestOwner(request,options))return fail(403,'test_owner_required');
 let c;try{c=await body(request);}catch{return fail(400,'invalid_request')}
 const target=Object.hasOwn(scenarios,c?.scenario)?scenarios[c.scenario]:null;
 const valid=action==='status'?exact(c,[]):action==='setup'?exact(c,['ack'])&&c.ack==='TEST ONLY VARIANT TOPOLOGY':action==='migrate-depth'?exact(c,['ack'])&&c.ack==='TEST ONLY VARIANT DEPTH MIGRATION':action==='review'?exact(c,['scenario'])&&!!target:action==='convert'?exact(c,['scenario','id','metadataVersion','stockVersion','colors','confirmPhysicalCounts','confirmNoHistoricalMapping'])&&!!target&&op(c.id)&&c.metadataVersion===2&&c.stockVersion===1&&same(c.colors,colors)&&c.confirmPhysicalCounts===true&&c.confirmNoHistoricalMapping===true:exact(c,['id','name','counted','expectedVersion'])&&op(c.id)&&colors.some(x=>x.name===c.name&&x.counted===c.counted)&&c.expectedVersion===0;
 if(!valid)return fail(400,'invalid_request');
 const meter=metered(env.QA_VARIANT_TOPOLOGY_DB),db=meter.db;
 try{
  if(action==='setup'){const r=await setup(db);return r.ok?out(200,statusBody(r.s,meter.metrics)):fail(409,r.code,{metrics:meter.metrics});}
  if(action==='migrate-depth'){const r=await migrateDepth(db,options.clock??Date.now);return r.ok?out(200,{...statusBody(r.s,meter.metrics),depthRollbackVerified:r.depthRollbackVerified??true,alreadyMigrated:r.alreadyMigrated??false}):fail(409,r.code,{metrics:meter.metrics});}
  const s=await state(db);if(!s.ok)return fail(409,'qa_fixture_conflict',{metrics:meter.metrics});
  if(action==='status')return out(200,statusBody(s,meter.metrics));
  if(s.empty)return fail(409,'qa_setup_required',{metrics:meter.metrics});
  if(s.needsDepthMigration)return fail(409,'qa_depth_migration_required',{state:s,metrics:meter.metrics});
  if(action==='review'){
   if(target.id==='P1'&&s.converted)return out(200,{ok:true,alreadyConverted:true,state:s,metrics:meter.metrics});
   const r=await admin(db,{type:'variant_topology_review',productId:target.id,expectedSKU:target.sku});
   return r.ok?out(200,{...r,state:s,metrics:meter.metrics}):fail(r.status||409,r.code,{metrics:meter.metrics});
  }
  let r;
  if(action==='convert')r=await admin(db,{type:'variant_topology_convert',id:c.id,productId:target.id,expectedSKU:target.sku,expectedMetadataVersion:c.metadataVersion,expectedStockVersion:c.stockVersion,colors:c.colors,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true});
  else{
   const row=s.stock.find(x=>x.name===c.name);if(!s.converted||!row||row.countReceipt&&row.countReceipt!==c.id)return fail(409,'count_unavailable',{metrics:meter.metrics});
   r=await admin(db,{type:'count',id:c.id,rows:[{productId:'P1',variantKey:c.name,counted:c.counted,expectedVersion:c.expectedVersion}]});
  }
  const after=await state(db);if(!after.ok)return fail(503,'qa_readback_unconfirmed_refresh',{metrics:meter.metrics});
  return r.ok?out(200,{...r,state:after,metrics:meter.metrics}):fail(r.status||409,r.code,{state:after,metrics:meter.metrics});
 }catch(e){return fail(503,String(e?.message)==='qa_meter_limit'?'qa_meter_limit_stop_refresh':'qa_rehearsal_unconfirmed_refresh',{metrics:meter.metrics});}
}
