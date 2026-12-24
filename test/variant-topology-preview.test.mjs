import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {boundarySchema} from '../server/business/business-http.mjs';
import {boundedAdmin} from '../server/business/bounded-admin.mjs';
import {publicCatalog} from '../server/business/storefront-read.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
import {syntheticTopologySchema,syntheticMode,syntheticOwner,syntheticConvert,reviewSyntheticHistory} from './fixtures/variant-topology-preview.mjs';
const now=1797984000000,source='a'.repeat(64);
const op=n=>'OP-'+String(n).padStart(32,'0');
const item=(id='P1',sku='SKU-1',color='')=>({id,sku,name:'SYNTHETIC',color,qty:1,price:10000});
const hist=(id='HIST-1',items=[item()],status='Pending')=>({id,status,items,payment:'COD',total:10000,customer:'SYNTHETIC ONLY'});
function fixture({historical=[],reviewIds=[],legacyMetadata={},lost=false}={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema,...syntheticTopologySchema])sql.exec(q);
 sql.prepare('INSERT INTO qa_variant_topology_scope VALUES(1,?,?)').run(syntheticMode,syntheticOwner.uid);
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 const doc=(kind,key,ver,body)=>sql.prepare('INSERT INTO bo_documents VALUES(?,?,?,?)').run(kind,key,ver,JSON.stringify(body));
 doc('product','P1',2,{id:'P1',sku:'SKU-1',name:'SYNTHETIC Product 1',price:10000,cost:5000,category:'Test',colors:[],...legacyMetadata});
 doc('product','P2',4,{id:'P2',sku:'SKU-2',name:'SYNTHETIC Product 2',price:12000,cost:7000,category:'Test',colors:['Green']});
 doc('member','M1',0,{walletCredit:2500,points:30,totalSpent:10000});doc('coupon','C1',0,{code:'SYN',used:2,limit:20});doc('config','shop_stock_config',1,{minOrderAmount:0});
 for(const h of historical)sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run(h.id,JSON.stringify(h));
 sql.prepare("INSERT INTO bo_stock VALUES('P1','',0,0)").run();sql.prepare("INSERT INTO bo_stock VALUES('P2','Green',0,0)").run();
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',source,1,1);
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,?,?)').run(source,2,JSON.stringify(reviewIds));
 sql.prepare('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)').run('zero_pending',0,syntheticOwner.uid,now-100);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(source,syntheticOwner.uid,now-90,JSON.stringify([{productId:'P1',variantKey:'',qty:0},{productId:'P2',variantKey:'Green',qty:0}]),JSON.stringify(reviewIds.map(orderId=>({orderId,disposition:'deferred_pending',evidence:'SYNTHETIC prior opening review'}))));
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 let lostOnce=lost;
 const prepare=(q,args=[])=>({first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>{const r=sql.prepare(q).run(...args);if(lostOnce&&q.startsWith('INSERT INTO qa_variant_topology_receipts')){lostOnce=false;throw Error('SYNTHETIC response lost');}return {success:true,meta:{changes:Number(r.changes)}};},bind(...p){return prepare(q,p)}});
 const db={prepare,batch:async rows=>{sql.exec('BEGIN');try{const r=[];for(const x of rows)r.push(await x.all());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const admin=c=>boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor:syntheticOwner,command:c,now});
 const count=(n,lines)=>admin({id:op(n),type:'count',rows:lines});
 const command=(over={})=>({id:op(100),productId:'P1',expectedSKU:'SKU-1',expectedMetadataVersion:2,expectedStockVersion:1,expectedBlankQty:0,expectedRecount:null,colors:[{name:'Red',counted:2},{name:'Blue',counted:1}],historicalReviews:[],confirmPhysicalCounts:true,confirmNoAutomaticHistoricalMapping:true,...over});
 const convert=(c=command(),extra={})=>syntheticConvert({db,mode:syntheticMode,actor:syntheticOwner,command:c,now,...extra});
 const stocks=()=>sql.prepare("SELECT variant_key,qty,version FROM bo_stock WHERE product_id='P1' ORDER BY variant_key").all().map(x=>({...x}));
 const related=()=>JSON.stringify(Object.fromEntries(['bo_orders','bo_order_state','bo_order_demand_override','bo_receipts','bo_legacy_state','bo_movements','bo_opening_receipt','bo_opening_movements','bo_admin_receipts','bo_admin_movements'].map(name=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()])));
 const product=()=>sql.prepare("SELECT version,body FROM bo_documents WHERE kind='product' AND key='P1'").get();
 const snapshot=()=>JSON.stringify({p:product(),stock:stocks(),related:related(),recount:sql.prepare('SELECT * FROM bo_stock_recount_confirmed ORDER BY product_id,variant_key').all(),ops:sql.prepare('SELECT * FROM qa_variant_topology_receipts').all(),retired:sql.prepare('SELECT * FROM qa_variant_retired_blank').all()});
 return {sql,db,admin,count,command,convert,stocks,related,product,snapshot};
}
test('real existing catalog edit guard rejects uncolored-to-colored without mutation; synthetic planner not a Live route',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const before=f.snapshot();
 const r=await f.admin({id:op(1),type:'catalog_edit',productId:'P1',expectedMetadataVersion:2,fields:{name:'SYNTHETIC Product 1'},counts:[],addColors:['Red']});
 assert.equal(r.ok,false);assert.equal(r.code,'variant_topology_requires_separate_review');assert.equal(f.snapshot(),before);
 assert.equal((await f.convert(f.command(),{mode:'production-candidate'})).ok,false);
 assert.equal((await f.convert(f.command(),{actor:{...syntheticOwner,role:'shopper'}})).ok,false);
 assert.equal((await f.convert(f.command(),{actor:{...syntheticOwner,identityVerified:false}})).ok,false);
 assert.equal(f.snapshot(),before);assert.equal(await checkoutEnabled(f.db),false);
});
test('safe no-obligation synthetic conversion retires active blank with immutable archive, preserves product/SKU/order/opening; new rows ZERO/unconfirmed then deliberate real count',async t=>{
 const f=fixture({historical:[hist('UNRELATED',[item('P2','SKU-2','Green')],'Settled')]});t.after(()=>f.sql.close());const old=f.related();
 const r=await f.convert();assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.metadataVersion,3);assert.equal(r.recountRequired,true);
 assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:0,version:0},{variant_key:'Red',qty:0,version:0}]);
 const product=JSON.parse(f.product().body);assert.equal(product.id,'P1');assert.equal(product.sku,'SKU-1');assert.deepEqual(product.colors,['Red','Blue']);assert.equal(f.related(),old);
 assert.equal(f.sql.prepare("SELECT variant_key FROM bo_opening_movements WHERE product_id='P1'").get().variant_key,'');
 const retired=f.sql.prepare('SELECT * FROM qa_variant_retired_blank').get();assert.equal(retired.variant_key,'');assert.equal(retired.old_qty,0);assert.equal(retired.old_version,1);assert.equal(retired.old_recount,'null');
 assert.throws(()=>f.sql.exec('DELETE FROM qa_variant_retired_blank'),/immutable_synthetic_topology_audit/);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='P1'").get().n,0);
 const catalog=await publicCatalog(f.db,'');const p=catalog.products.find(x=>x.id==='P1');assert.deepEqual(p.colorVariants,[{color:'Blue',qty:0},{color:'Red',qty:0}]);assert.equal(await checkoutEnabled(f.db),false);
 const status=await f.admin({type:'stock_recount_status'});assert.deepEqual([status.required,status.counted],[3,0]);
 assert.equal((await f.admin({type:'stock_recount_activate',confirmAllCounts:true})).ok,false);
 assert.equal((await f.count(7,r.draftCounts)).ok,true);assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:1,version:1},{variant_key:'Red',qty:2,version:1}]);
 const confirmed=(await f.admin({type:'stock_recount_status'}));assert.deepEqual([confirmed.required,confirmed.counted],[3,2]);assert.equal(await checkoutEnabled(f.db),false);
 const replay=await f.convert();assert.equal(replay.replayed,true);assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:1,version:1},{variant_key:'Red',qty:2,version:1}]);
});
test('prior blank count requires exact receipt/version/qty and reconciled aggregate; old admin/movement receipt retained',async t=>{
 const f=fixture();t.after(()=>f.sql.close());assert.equal((await f.count(10,[{productId:'P1',variantKey:'',counted:3,expectedVersion:1}])).ok,true);
 const before=f.snapshot();assert.equal((await f.convert()).code,'stock_or_count_changed');assert.equal(f.snapshot(),before);
 const c=f.command({expectedStockVersion:2,expectedBlankQty:3,expectedRecount:{receiptId:op(10),counted:3}});
 assert.equal((await f.convert({...c,expectedRecount:{receiptId:op(11),counted:3}})).code,'stock_or_count_changed');
 assert.equal((await f.convert({...c,colors:[{name:'Red',counted:4}]})).code,'count_reconciliation_required');
 assert.equal(f.snapshot(),before);
 const evidence=f.related(),r=await f.convert(c);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(f.related(),evidence);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_admin_receipts WHERE id=?").get(op(10)).n,1);
 assert.equal(f.sql.prepare("SELECT reason FROM bo_admin_movements WHERE receipt_id=?").get(op(10)).reason,'physical_sellable_count');
 const retired=f.sql.prepare('SELECT old_qty,old_version,old_recount FROM qa_variant_retired_blank').get();assert.equal(retired.old_qty,3);assert.equal(retired.old_version,2);assert.deepEqual(JSON.parse(retired.old_recount),{receiptId:op(10),counted:3});
 assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:0,version:0},{variant_key:'Red',qty:0,version:0}]);assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='P1'").get().n,0);
});
test('invalid colors/counts, dupe NFC/case, missing evidence, stale metadata and duplicate SKU fail before any mutation',async t=>{
 const f=fixture();t.after(()=>f.sql.close());const before=f.snapshot();for(const colors of [[],[{name:' Red',counted:1}],[{name:'Red',counted:-1}],[{name:'Red',counted:1.5}],[{name:'Red',counted:1000001}],[{name:'Red',counted:0},{name:'red',counted:1}],[{name:'Re\u0301d',counted:1}],[{name:'Red'}],[{name:'Red',counted:1,guess:true}]]){
  assert.equal((await f.convert(f.command({colors}))).ok,false);assert.equal(f.snapshot(),before);}
 assert.equal((await f.convert(f.command({confirmPhysicalCounts:false}))).ok,false);assert.equal((await f.convert(f.command({confirmNoAutomaticHistoricalMapping:false}))).ok,false);assert.equal((await f.convert(f.command({expectedMetadataVersion:1}))).code,'catalog_changed');assert.equal(f.snapshot(),before);
 f.sql.exec("UPDATE bo_documents SET body=json_set(body,'$.sku','SKU-1') WHERE key='P2'");const duplicate=f.snapshot();assert.equal((await f.convert()).code,'duplicate_sku_review_required');assert.equal(f.snapshot(),duplicate);
});
test('historical pending/settled raw labels and ambiguous mapping block conversion, no guessed historical allocation',async t=>{
 for(const h of [hist(),hist('HIST-SETTLED',[item()],'Settled'),hist('HIST-AMBI',[{...item(),id:'OTHER'}]),hist('HIST-NOID',[{sku:'SKU-1',qty:1,color:''}]),hist('HIST-COLORED',[item('P1','SKU-1','Red')]),hist('HIST-BAD',[])]){
  const f=fixture({historical:[h]});try{const before=f.snapshot(),r=await f.convert();assert.equal(r.code,'historical_mapping_required',JSON.stringify(r));assert.equal(f.snapshot(),before);}finally{f.sql.close();}
 }
});
test('actual legacy owner-verified terminal closure may be reviewed explicitly; archive items and original blank untouched',async t=>{
 const h=hist('HIST-CLOSED'),f=fixture({historical:[h],reviewIds:[h.id]});t.after(()=>f.sql.close());
 assert.equal((await f.convert()).code,'historical_mapping_required');
 const close=await f.admin({id:op(20),type:'legacy_close_historical',orderId:h.id,expectedVersion:-1,resolution:'settled_before_opening',confirmedPreviouslyAccounted:true,evidence:'SYNTHETIC owner verified historical closure'});assert.equal(close.ok,true,JSON.stringify(close));
 const before=f.snapshot(),review=await f.convert();assert.equal(review.code,'historical_review_required');assert.equal(review.requiredHistoricalReviews.length,1);assert.equal(f.snapshot(),before);
 assert.equal((await f.convert(f.command({historicalReviews:[{orderId:h.id,reviewHash:'f'.repeat(64),confirmedClosedNoFurtherReturn:true}]}))).code,'historical_review_required');
 const evidence=f.related(),actual=await f.convert(f.command({historicalReviews:review.requiredHistoricalReviews}));assert.equal(actual.ok,true,JSON.stringify(actual));assert.equal(f.related(),evidence);
 assert.equal(JSON.parse(f.sql.prepare('SELECT body FROM bo_orders WHERE id=?').get(h.id).body).items[0].color,'');assert.equal(await checkoutEnabled(f.db),false);
});
test('settled active and pending legacy orders still require future return/demand mapping; only definitive cancelled active closure eligible for explicit review',async()=>{
 const base={id:'ACTIVE-1',historical:0,items:[item()],status:'Settled',returnReview:0,orderStatus:'settled',orderVersion:3,activeReceived:[],receiptDemand:[{productId:'P1',variantKey:'',qty:1}],overrideDemand:null,legacyVersion:null,legacyStatus:null,legacyResolution:null,legacyPaymentReview:null,legacyReturnReview:null,legacyReturnStatus:null,legacyDemand:null,legacyReceived:null};
 assert.equal((await reviewSyntheticHistory([base],{productId:'P1',sku:'SKU-1'})).code,'historical_mapping_required');
 assert.equal((await reviewSyntheticHistory([{...base,orderStatus:'pending',items:[item('P2','SKU-2','Green')],overrideDemand:[{productId:'P2',variantKey:'Green',qty:1}]}],{productId:'P1',sku:'SKU-1'})).code,'historical_mapping_required');
 assert.equal((await reviewSyntheticHistory([{...base,orderStatus:'cancelled',returnReview:1}],{productId:'P1',sku:'SKU-1'})).code,'historical_mapping_required');
 const safe=await reviewSyntheticHistory([{...base,orderStatus:'cancelled'}],{productId:'P1',sku:'SKU-1'});assert.equal(safe.ok,true);assert.equal(safe.requiredHistoricalReviews.length,1);
});
test('race stale product/stock/count/order evidence and injected atomic failure reject without partial conversion',async t=>{
 for(const [mutate,code] of [
 [f=>f.sql.exec("UPDATE bo_documents SET version=version+1 WHERE key='P1'"),'catalog_changed'],
 [f=>f.sql.exec("UPDATE bo_stock SET version=version+1 WHERE product_id='P1'"),'stock_or_count_changed'],
 [f=>f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('LATE',JSON.stringify(hist('LATE'))),'order_evidence_changed'],
 [f=>f.sql.exec("UPDATE bo_release_gate SET phase='frozen'"),'synthetic_scope_or_checkout_changed']
 ]){const f=fixture();try{const r=await f.convert(f.command(),{beforeWrite:()=>mutate(f)});assert.equal(r.code,code,JSON.stringify(r));assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_variant_retired_blank').get().n,0);assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_variant_topology_receipts').get().n,0);assert.deepEqual(f.stocks().map(x=>x.variant_key),['']);}finally{f.sql.close();}}
 const f=fixture();t.after(()=>f.sql.close());
 // Force actual second-color insert to fail AFTER retirement archiving and
 // deletion of old projection; transaction must restore everything.
 f.sql.exec("CREATE TRIGGER qa_inject_failure BEFORE INSERT ON bo_stock WHEN NEW.product_id='P1' AND NEW.variant_key='Blue' BEGIN SELECT RAISE(ABORT,'synthetic injected failure after retirement'); END");
 const before=f.snapshot();assert.equal((await f.convert()).ok,false);assert.equal(f.snapshot(),before);
});
test('lost response, replay and concurrent different operation are idempotent; explicit zero counts valid',async t=>{
 const f=fixture({lost:true});t.after(()=>f.sql.close());const c=f.command({colors:[{name:'Red',counted:0},{name:'Blue',counted:5}]});const a=await f.convert(c);assert.equal(a.ok,true);assert.equal(a.replayed,true);
 const before=f.snapshot();assert.equal((await f.convert(c)).replayed,true);assert.equal((await f.convert({...c,colors:[{name:'Red',counted:1}]})).code,'operation_reused');assert.equal((await f.convert({...c,id:op(101)})).code,'already_converted');assert.equal(f.snapshot(),before);
 const race=fixture();try{const first=race.command(),second=race.command({id:op(102)});let competing;
 const a=await race.convert(first,{beforeWrite:async()=>{competing=await race.convert(second);}});
 assert.equal(competing.ok,true);assert.equal(a.ok,false);assert.equal(race.sql.prepare('SELECT count(*) n FROM qa_variant_topology_receipts').get().n,1);assert.equal(race.sql.prepare('SELECT count(*) n FROM qa_variant_retired_blank').get().n,1);
 }finally{race.sql.close();}
});
