import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './fixtures/variant-topology-ui-fixture.mjs';
import {restrictedVariantPreviewSchema,restrictedVariantPreviewMarker} from '../server/business/restricted-variant-preview.mjs';
import {boundedAdmin} from '../server/business/bounded-admin.mjs';
import {BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
import {syntheticOwner} from './fixtures/variant-topology-preview.mjs';
import {publicCatalog} from '../server/business/storefront-read.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
const op=n=>'OP-'+String(n).padStart(32,'0');
const item=(id='P2',sku='SKU-2',color='Green')=>({id,sku,name:'SYNTHETIC',color,qty:1,price:12000});
const order=(id='HIST',items=[item()],fields={})=>({id,items,status:'Settled',payment:'COD',total:12000,customer:'SYNTHETIC',...fields});
const review={type:'variant_topology_review',productId:'P1',expectedSKU:'SKU-1'};
const convert={type:'variant_topology_convert',id:op(601),productId:'P1',expectedSKU:'SKU-1',expectedMetadataVersion:2,expectedStockVersion:1,colors:[{name:'Red',counted:2},{name:'Blue',counted:0}],confirmNoHistoricalMapping:true,confirmPhysicalCounts:true};
function dbFixture(opts={},install=true){
 const f=fixture(opts);if(install){for(const q of restrictedVariantPreviewSchema)f.sql.exec(q);f.sql.prepare('INSERT INTO qa_restricted_variant_scope VALUES(1,?,?)').run(restrictedVariantPreviewMarker,syntheticOwner.uid);}
 const call=(c,over={})=>boundedAdmin({db:f.db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor:syntheticOwner,command:c,restrictedVariantPreviewEnabled:true,now:1797984000000,...over});
 const ins=(kind,key,body)=>f.sql.prepare('INSERT INTO bo_documents VALUES(?,?,?,?)').run(kind,key,0,JSON.stringify(body));
 const state=()=>JSON.stringify({base:f.snapshot(),retired:install?f.sql.prepare('SELECT * FROM qa_restricted_variant_retired').all():[]});
 return {...f,call,ins,state};
}
const inspect=async(f,reason)=>{const before=f.state(),r=await f.call(review);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.eligible,false,JSON.stringify(r));assert.ok(r.blockers.includes(reason),JSON.stringify(r));const c=await f.call(convert);assert.equal(c.ok,false,JSON.stringify(c));assert.equal(f.state(),before);};
test('existing admin authority default disabled; exact synthetic owner and marker required',async t=>{
 const f=dbFixture();t.after(()=>f.sql.close());const before=f.state();
 for(const extra of [{restrictedVariantPreviewEnabled:false},{actor:{...syntheticOwner,role:'shopper'}},{actor:{...syntheticOwner,uid:'other-owner'}},{actor:{...syntheticOwner,identityVerified:false}}])for(const c of [review,convert])assert.equal((await f.call(c,extra)).ok,false);
 const noMarker=dbFixture({},false);t.after(()=>noMarker.sql.close());assert.equal((await noMarker.call(review)).ok,false);assert.equal((await noMarker.call(convert)).ok,false);assert.equal(f.state(),before);
});
test('real admin review/convert shared receipt: exact no-reference zero imported blank, active projection only and separate Count',async t=>{
 const f=dbFixture({historical:[order()]});t.after(()=>f.sql.close());const old=f.related();
 const r=await f.call(review);assert.equal(r.eligible,true,JSON.stringify(r));assert.equal(Object.hasOwn(r,'oldBody'),false);
 const c=await f.call(convert);assert.equal(c.ok,true,JSON.stringify(c));assert.equal(c.metadataVersion,3);assert.equal(c.checkout,'OFF');
 assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:0,version:0},{variant_key:'Red',qty:0,version:0}]);
 const retired=f.sql.prepare('SELECT * FROM qa_restricted_variant_retired').get();assert.equal(retired.variant_key,'');assert.equal(retired.old_qty,0);assert.equal(retired.op,convert.id);assert.throws(()=>f.sql.exec('DELETE FROM qa_restricted_variant_retired'),/immutable_restricted_variant_evidence/);
 // Only new conversion receipt may differ; all original order/opening/movement rows unchanged.
 let after=JSON.parse(f.related()),prior=JSON.parse(old);after.bo_admin_receipts=after.bo_admin_receipts.filter(x=>x.id!==convert.id);assert.deepEqual(after,prior);
 const ledger=await f.admin({type:'ledger_view'});assert.ok(ledger.audit.some(x=>x.id===convert.id&&x.action==='variant_topology_convert'));assert.ok(ledger.movements.some(x=>x.product==='P1'&&x.variant===''&&x.reason==='opening_baseline'));
 const p=JSON.parse(f.product().body);assert.equal(p.id,'P1');assert.equal(p.sku,'SKU-1');assert.deepEqual(p.colors,['Red','Blue']);
 const cat=await publicCatalog(f.db,'');assert.deepEqual(cat.products.find(x=>x.id==='P1').colorVariants,[{color:'Blue',qty:0},{color:'Red',qty:0}]);
 const adminView=await f.admin({type:'product_view',productId:'P1'});assert.deepEqual(adminView.rows.map(x=>x.variantKey),['Blue','Red']);
 assert.equal((await f.admin({type:'stock_recount_activate',confirmAllCounts:true})).ok,false);
 assert.equal((await f.count(602,[{productId:'P1',variantKey:'',counted:0,expectedVersion:1}])).ok,false);
 for(const [i,row] of c.draftCounts.entries())assert.equal((await f.count(603+i,[row])).ok,true);
 assert.deepEqual(f.stocks(),[{variant_key:'Blue',qty:0,version:0},{variant_key:'Red',qty:2,version:1}]);
 const count=await f.admin({type:'stock_recount_status'});assert.equal(count.required,3);assert.equal(count.counted,2);assert.equal(await checkoutEnabled(f.db),false);
 const replay=await f.call(convert);assert.equal(replay.replayed,true);assert.equal((await f.admin({type:'operation_recover',id:convert.id})).ok,true);assert.equal((await f.call({...convert,colors:[{name:'Gold',counted:0}]})).ok,false);assert.equal((await f.call({...convert,id:op(700)})).ok,false);
});
test('three generic Myanmar color labels stay exact NFC, each separately counted 1/0/0 including both explicit zeros',async t=>{
 const f=dbFixture();t.after(()=>f.sql.close());const colors=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0},{name:'ခရမ်းရောင်',counted:0}];
 assert.ok(colors.every(c=>c.name===c.name.normalize('NFC')));
 const r=await f.call({...convert,id:op(680),colors});assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.draftCounts.length,3);
 const expected=new Map(colors.map(c=>[c.name,c.counted]));assert.deepEqual(JSON.parse(f.product().body).colors,colors.map(c=>c.name));assert.ok(f.stocks().every(s=>s.qty===0&&s.version===0));assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='P1'").get().n,0);
 for(const [i,row] of r.draftCounts.entries())assert.equal((await f.count(681+i,[row])).ok,true);
 const count=f.sql.prepare("SELECT variant_key,counted,receipt_id FROM bo_stock_recount_confirmed WHERE product_id='P1'").all();assert.equal(count.length,3);for(const row of count)assert.equal(row.counted,expected.get(row.variant_key));assert.equal(new Set(count.map(x=>x.receipt_id)).size,3);
 const p=(await publicCatalog(f.db,'')).products.find(p=>p.id==='P1');assert.deepEqual(p.colors,colors.map(c=>c.name));for(const c of p.colorVariants)assert.equal(c.qty,expected.get(c.color));assert.equal(p.stock,1);
 const admin=await f.admin({type:'product_view',productId:'P1'});for(const row of admin.rows)assert.equal(row.available,expected.get(row.variantKey));assert.equal(admin.product.stock,1);assert.equal(await checkoutEnabled(f.db),false);
});
test('all historical status and explicit direct, nested bundle, gift, SKU-only and malformed/ambiguous references block',async()=>{
 for(const h of [
 order('HIST1',[item('P1','SKU-1','')]),order('HIST2',[item('P1','SKU-1','')],{status:'Pending'}),
 order('HIST3',[{id:'COMBO1',name:'SYNTHETIC COMBO',qty:1,price:20000,isCombo:true,bundleItems:[{id:'P2',color:'Green'},{id:'P1',color:''}]}]),
 order('HIST4',[item()],{focGift:{id:'P1',color:'',qty:1}}),order('HIST5',[{sku:'SKU-1',qty:1,color:''}]),order('HIST6',[item('UNKNOWN','SKU-OTHER','')]),order('HIST7',[item()],{unknownGift:{name:'unmapped'}}),order('HIST8',[{...item(),extra:'unknown'}]),
 order('HIST9',[{id:'COMBO2',qty:1,isCombo:true,bundleItems:[{name:'ambiguous'}]}])]){
  const f=dbFixture({historical:[h]});try{const r=await f.call(review);assert.equal(r.eligible,false,JSON.stringify({h,r}));assert.ok(r.blockers.some(c=>['reference_scan_shape_unconfirmed','any_order_or_return_reference'].includes(c)),JSON.stringify(r));const before=f.state();assert.equal((await f.call(convert)).ok,false);assert.equal(f.state(),before);}finally{f.sql.close();}
 }
});
test('known unrelated nested combo/gift shape permits review, unknown hidden child blocks',async t=>{
 const h=order('HIST-COMBO',[{id:'OLD-COMBO',qty:1,isCombo:true,bundleItems:[{id:'P2',color:'Green'},{id:'P3',color:'Orange'}]}],{focGift:{id:'P2',color:'Green',qty:1}});
 const f=dbFixture({historical:[h]});t.after(()=>f.sql.close());f.ins('product','P3',{id:'P3',sku:'SKU-3',name:'SYNTHETIC unrelated',colors:['Orange'],isHidden:true,price:1000});
 const r=await f.call(review);assert.equal(r.eligible,true,JSON.stringify(r));
});
test('independent immutable/history and state references cannot hide behind unrelated current order items',async()=>{
 const cases=[
 f=>f.sql.prepare('INSERT INTO bo_legacy_state VALUES(?,?,?)').run('HIST',0,JSON.stringify({status:'delivered',demand:[{productId:'P1',variantKey:'',qty:1}],received:[],returnFinancialReview:false})),
 f=>f.sql.prepare('INSERT INTO bo_order_demand_override VALUES(?,?)').run('HIST',JSON.stringify([{productId:'P1',variantKey:'',qty:1}])),
 f=>f.sql.prepare('INSERT INTO bo_order_state VALUES(?,?,?,?)').run('HIST','delivered',0,JSON.stringify([{productId:'P1',variantKey:'',sellable:1,damaged:0}]))
 ];for(const mutate of cases){const f=dbFixture({historical:[order()]});try{mutate(f);await inspect(f,'any_order_or_return_reference');}finally{f.sql.close();}}
});
test('immutable original active receipt catches old nested/gift reference even when current order body was changed',async t=>{
 const f=dbFixture();t.after(()=>f.sql.close());
 // Test-only inconsistent old state: synthesize an unrelated checkout while
 // preserving the real checkout trigger and restore the zero-opening guard.
 assert.equal((await f.count(616,[{productId:'P2',variantKey:'Green',counted:2,expectedVersion:1}])).ok,true);
 const guard=f.sql.prepare("SELECT sql FROM sqlite_master WHERE name='bo_zero_opening_checkout_guard'").get().sql;
 f.sql.exec('DROP TRIGGER bo_zero_opening_checkout_guard');
 const original=order('OLD-ACTIVE',[item()],{focGift:{id:'P1',color:'',qty:1}});
 f.sql.prepare('INSERT INTO bo_receipts(id,uid,intent,order_json,guards,demand,finance,at_ms,proof_data) VALUES(?,?,?,?,?,?,?,?,?)').run('OLD-ACTIVE','SYNTHETIC',JSON.stringify({cart:[{id:'P2',color:'Green',qty:1}]}),JSON.stringify(original),'[]',JSON.stringify([{productId:'P2',variantKey:'Green',qty:1}]),JSON.stringify({memberCode:null,couponKey:null}),1797984000000,null);
 f.sql.exec(guard);
 f.sql.prepare('UPDATE bo_orders SET body=? WHERE id=?').run(JSON.stringify(order('OLD-ACTIVE')),'OLD-ACTIVE');
 assert.equal(f.sql.prepare("SELECT json_extract(body,'$.focGift.id') gift FROM bo_orders WHERE id='OLD-ACTIVE'").get().gift,null);
 await inspect(f,'any_order_or_return_reference');
});
test('configured FOC and combo dependencies, ambiguous config, SKU aliases, metadata shapes block',async()=>{
 const cases=[
 [f=>f.ins('config','foc_campaign_settings',{enabled:false,gifts:[{id:'G1',productId:'P1',variant:''}]}),'config_dependency_or_unknown'],
 [f=>f.ins('combo','COMBO1',{mainProductId:'P1',bundleProductId:'P2'}),'config_dependency_or_unknown'],
 [f=>f.ins('combo','COMBO1',{mainProductId:'P2'}),'config_dependency_or_unknown'],
 [f=>f.ins('config','foc_campaign_settings',{gifts:[{type:'custom',name:'unknown'}]}),'config_dependency_or_unknown'],
 [f=>f.sql.exec("UPDATE bo_documents SET body=json_set(body,'$.sku','sku-1') WHERE key='P2'"),'catalog_unconfirmed'],
 [f=>f.sql.exec("UPDATE bo_documents SET body=json_set(body,'$.variants',json('[{\"color\":\"Red\",\"qty\":0}]')) WHERE key='P1'"),'catalog_unconfirmed']
 ];for(const [mutate,reason] of cases){const f=dbFixture();try{mutate(f);await inspect(f,reason)}finally{f.sql.close();}}
});
test('previous zero count, positive count, zero-delta explicit catalog count, nonzero opening or movement block',async()=>{
 for(const [action,reason] of [
 [f=>f.count(610,[{productId:'P1',variantKey:'',counted:0,expectedVersion:1}]),'original_blank_unconfirmed'],
 [f=>f.count(611,[{productId:'P1',variantKey:'',counted:2,expectedVersion:1}]),'original_blank_unconfirmed'],
 [f=>f.admin({type:'catalog_edit',id:op(612),productId:'P1',expectedMetadataVersion:2,fields:{name:'SYNTHETIC Product 1'},counts:[{variantKey:'',counted:0,expectedVersion:1}]}),'prior_stock_evidence'],
 [f=>f.admin({type:'adjust',id:op(613),productId:'P1',variantKey:'',delta:1,expectedVersion:1,reason:'SYNTHETIC'}),'original_blank_unconfirmed']
 ]){const f=dbFixture();try{assert.equal((await action(f)).ok,true);const r=await f.call(review);assert.equal(r.eligible,false,JSON.stringify(r));assert.ok(r.blockers.includes(reason),JSON.stringify(r));const before=f.state();assert.equal((await f.call(convert)).ok,false);assert.equal(f.state(),before);}finally{f.sql.close();}}
});
function raceDB(f,action){let raced=false;const wrap=(q,p)=>({bind(...args){return wrap(q,p.bind(...args))},first:()=>p.first(),all:()=>p.all(),run:async()=>{if(!raced&&q.startsWith('INSERT INTO bo_admin_receipts')){raced=true;await action(f)}return p.run()}});return {prepare:q=>wrap(q,f.db.prepare(q)),batch:f.db.batch};}
test('atomic guard catches concurrent zero count, actual activation, metadata edit, new hidden nested order/gift/config, no partial mutation',async()=>{
 const mutations=[
 async f=>{assert.equal((await f.count(620,[{productId:'P1',variantKey:'',counted:0,expectedVersion:1}])).ok,true)},
 async f=>{assert.equal((await f.count(621,[{productId:'P1',variantKey:'',counted:0,expectedVersion:1},{productId:'P2',variantKey:'Green',counted:0,expectedVersion:1}])).ok,true);assert.equal((await f.admin({type:'stock_recount_activate',confirmAllCounts:true})).ok,true)},
 async f=>{assert.equal((await f.admin({type:'metadata',id:op(622),productId:'P1',expectedMetadataVersion:2,fields:{name:'SYNTHETIC changed'}})).ok,true)},
 async f=>f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('LATE',JSON.stringify(order('LATE',[item()],{focGift:{id:'P1',color:'',qty:1}}))),
 async f=>f.ins('combo','LATECOMBO',{mainProductId:'P1',bundleProductId:'P2'})
 ];for(const change of mutations){const f=dbFixture();try{const r=await f.call(convert,{db:raceDB(f,change)});assert.equal(r.ok,false,JSON.stringify(r));assert.equal(f.sql.prepare('SELECT count(*) n FROM qa_restricted_variant_retired').get().n,0);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts WHERE id=?').get(convert.id).n,0);assert.deepEqual(f.stocks().map(x=>x.variant_key),['']);}finally{f.sql.close();}}
});
test('actual second-row SQL failure rolls back archive, product and receipt; retries retain original operation ID',async t=>{
 const f=dbFixture();t.after(()=>f.sql.close());f.sql.exec("CREATE TRIGGER qa_restricted_fault BEFORE INSERT ON bo_stock WHEN NEW.product_id='P1' AND NEW.variant_key='Blue' BEGIN SELECT RAISE(ABORT,'synthetic_second_row_fault'); END");const before=f.state();assert.equal((await f.call(convert)).ok,false);assert.equal(f.state(),before);
 f.sql.exec('DROP TRIGGER qa_restricted_fault');const a=await f.call(convert);assert.equal(a.ok,true,JSON.stringify(a));assert.equal((await f.call(convert)).replayed,true);
});
