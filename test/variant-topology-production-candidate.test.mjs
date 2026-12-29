import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {boundarySchema,businessHttp} from '../server/business/business-http.mjs';
import {boundedAdmin} from '../server/business/bounded-admin.mjs';
import {variantTopologyMigrationPlan,variantTopologyPolicy,variantTopologyDiagnosticQueries,variantTopologyCompactDiagnostics,topologyNamespace,variantTopologySchema,planVariantTopology} from '../server/business/variant-topology.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
import {publicCatalog} from '../server/business/storefront-read.mjs';
import {generalSchema,generalApprovalStatement,generalIntent,generalPlan,generalResult} from './fixtures/general-variant-topology-d1-candidate.mjs';
const D1={length:2200000,sqlLength:100000,column:100,exprDepth:100,compoundSelect:5,vdbeOp:25000,functionArg:127,attach:0,likePatternLength:50,variableNumber:100,triggerDepth:10};
const NOW=1797984000000,owner='synthetic-owner-only',source='a'.repeat(64),actor={scope:BUSINESS_SCOPE,role:'owner',identityVerified:true,uid:owner},op=n=>'OP-'+String(n).padStart(32,'0');
const colors=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0},{name:'ခရမ်းရောင်',counted:0}];
const approval={productId:'SYN-P1',sku:'SYN-SKU-1',expectedMetadataVersion:0,expectedStockVersion:1,colors,ownerUid:owner,sourceSha:source,backupSha:'b'.repeat(64),reviewedCommit:'c'.repeat(40),ownerApprovalSha:'d'.repeat(64),approvedAt:NOW,legacyAliases:[]};
const review={type:'variant_topology_review',productId:approval.productId,expectedSKU:approval.sku,expectedMetadataVersion:0,expectedStockVersion:1};
const envFor=(db,extra={})=>({APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'synthetic-key-aaaaaaaaaaaaaaaaaaaa',TLM_BUSINESS_DB:db,...extra});
const flags={BUSINESS_UI_READY:'1',BUSINESS_VARIANT_TOPOLOGY_REVIEW_READY:'1',BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY:'1',BUSINESS_VARIANT_TOPOLOGY_PRODUCT_ID:approval.productId,BUSINESS_VARIANT_TOPOLOGY_SKU:approval.sku};
const prod=n=>({id:'SYN-P'+n,sku:'SYN-SKU-'+n,name:'SYNTHETIC product '+n,price:10000,cost:5000,category:'TEST',colors:n>=250?['Red','Blue']:[],isHidden:false});
const item=n=>({id:'SYN-P'+n,sku:'SYN-SKU-'+n,name:'SYNTHETIC item',color:n>=250?'Red':'',qty:1,price:10000});
const hist=(id,items=[item(4)],extra={})=>({id,items,payment:'COD',total:10000,status:'Settled',customer:'SYNTHETIC',...extra});
function fixture({large=false,extraOrders=[],legacyShape=false,safeExtra=0,reviewPending=false}={}){
 const sql=new DatabaseSync(':memory:',{limits:D1});sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const d=(kind,key,version,body)=>sql.prepare('INSERT INTO bo_documents VALUES(?,?,?,?)').run(kind,key,version,JSON.stringify(body));
 const counts=[];for(let n=1;n<=(large?336:6)+safeExtra;n++){const p=prod(n);d('product',p.id,n===1?0:1,p);for(const v of p.colors.length?p.colors:['']){sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run(p.id,v);counts.push({productId:p.id,variantKey:v,qty:0});}}
 d('config','shop_stock_config',0,{minOrderAmount:0});d('config','shop_categories',0,{0:'TEST'});d('config','foc_campaign_settings',0,{enabled:false,gifts:[{id:'SYN-GIFT',type:'inventory',productId:'SYN-P4',variant:''}]});
 const orders=[hist('SYN-PENDING',[item(2)],{status:'Pending'}),hist('SYN-SETTLED',[item(3)]),...Array.from({length:large?454:2},(_,i)=>hist('SYN-HIST-'+i,[item(4+(i%(large?333:3)))])),...extraOrders];if(legacyShape)orders.push(hist('SYN-UNKNOWN',[item(4)],{unknownLegacyField:{unmapped:'SYNTHETIC'}}));
 for(const o of orders)sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run(o.id,JSON.stringify(o));
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',source,1,1);
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,?,?)').run(source,counts.length,JSON.stringify(reviewPending?['SYN-PENDING']:[]));sql.prepare('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)').run('zero_pending',0,owner,NOW-100);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(source,owner,NOW-90,JSON.stringify(counts),JSON.stringify(reviewPending?[{orderId:'SYN-PENDING',disposition:'deferred_pending',evidence:'synthetic owner review'}]:[]));sql.exec("UPDATE bo_release_gate SET phase='active'");
 function stmt(q,args=[]){return {q,args,bind:(...p)=>stmt(q,p),first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({success:true,results:sql.prepare(q).all(...args)}),run:async()=>{const r=sql.prepare(q).run(...args);return {success:true,meta:{changes:Number(r.changes)}}}}}
 const db={prepare:stmt,batch:async rows=>{sql.exec('BEGIN IMMEDIATE');try{const out=rows.map(x=>({success:true,results:sql.prepare(x.q).all(...x.args)}));sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 const env=envFor(db,flags);
 const call=(command,extra={})=>boundedAdmin({db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor,command,now:NOW,variantPolicy:variantTopologyPolicy(env,actor),...extra});
 const snapshot=()=>JSON.stringify(sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name<>'bo_variant_general_budget' ORDER BY name").all().map(({name})=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const install=async(a=approval)=>{const plan=await variantTopologyMigrationPlan(a);await db.batch(plan.statements.map(s=>s.params.length?db.prepare(s.sql).bind(...s.params):db.prepare(s.sql)));return plan;};
 const convert=(plan,over={})=>({type:'variant_topology_convert',id:op(1),productId:approval.productId,expectedSKU:approval.sku,expectedMetadataVersion:0,expectedStockVersion:1,colors,approvalDigest:plan.approvalDigest,confirmNoHistoricalMapping:true,confirmPhysicalCounts:true,...over});
 const token=(x={})=>'Bearer e30.'+Buffer.from(JSON.stringify({sub:owner,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:Math.floor(NOW/1000),auth_time:Math.floor(NOW/1000),exp:Math.floor(NOW/1000)+3600,firebase:{sign_in_provider:'password'},...x})).toString('base64url')+'.Zml4dHVyZQ';
 const transport=async(url,r)=>{assert.equal(new URL(url).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,disabled:false,emailVerified:true}]});};
 const http=request=>businessHttp({request,env},{transport,clock:()=>NOW});
 const api=async(c,extra={})=>{const response=await businessHttp({request:new Request(BUSINESS_ORIGIN+'/api/business/admin',{method:'POST',headers:{'Content-Type':'application/json',Origin:BUSINESS_ORIGIN,...(extra.token===null?{}:{Authorization:extra.token??token()})},body:JSON.stringify(c)}),env:extra.env??env},{transport,clock:()=>NOW});return {status:response.status,data:await response.json()}};
 return {sql,db,env,call,snapshot,install,convert,token,http,api,d,counts};
}
const ok=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r};
test('default off, owner-only preinstall aggregate diagnosis and exact target policy without data writes',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());const before=f.snapshot();
 assert.equal((await f.api(review,{env:envFor(f.db)})).status,403);assert.equal((await f.api(review,{token:null})).status,401);assert.equal((await f.api(review,{token:f.token({sub:'other-shopper'})})).status,403);
 assert.equal((await f.api({...review,productId:'SYN-P2',expectedSKU:'SYN-SKU-2'})).status,403);
 const r=ok((await f.api(review)).data);assert.equal(r.eligible,true,JSON.stringify(r));assert.equal(r.migrationReady,false);assert.equal(r.convertReady,false);assert.equal(Object.hasOwn(r,'oldBody'),false);assert.equal(await topologyNamespace(f.db),'empty');assert.equal(f.snapshot(),before);
 const q=variantTopologyDiagnosticQueries(review);assert.equal(q.length,2);for(const x of q){const data=f.sql.prepare(x.sql).get(...x.params);assert.ok(Object.values(data).every(v=>v===1));}
 assert.equal((await f.call({type:'product_view',productId:'SYN-P1'},{variantPolicy:null})).variantTopologyReviewEnabled,undefined);
});
test('actual unknown legacy shape blocks globally and aggregate reports category only; immutable migration refuses atomically',async t=>{
 const f=fixture({legacyShape:true});t.after(()=>f.sql.close());const before=f.snapshot();const r=ok(await f.call(review));assert.equal(r.eligible,false);assert.ok(r.blockers.includes('reference_scan_shape_unconfirmed'));assert.ok(r.shapeBlockers.includes('order_body_shape'));assert.equal(JSON.stringify(r).includes('SYN-UNKNOWN'),false);assert.equal(Object.hasOwn(r,'oldBody'),false);
 await assert.rejects(()=>f.install(),/reference_scan_shape_unconfirmed/);assert.equal(await topologyNamespace(f.db),'empty');assert.equal(f.snapshot(),before);
});
test('historical Pending/settled, nested bundle/gift and unknown mappings block; unrelated known nested shapes remain eligible',async()=>{
 for(const [order,code] of [[hist('SYN-TARGET',[item(1)]),'any_order_or_return_reference'],[hist('SYN-BUNDLE',[{id:'SYN-COMBO',qty:1,isCombo:true,bundleItems:[{id:'SYN-P1'},{id:'SYN-P4'}]}]),'any_order_or_return_reference'],[hist('SYN-GIFT',[item(4)],{focGift:{id:'SYN-P1',qty:1}}),'any_order_or_return_reference'],[hist('SYN-BAD',[{id:'SYN-COMBO',qty:1,isCombo:true,bundleItems:[{name:'unknown'},{id:'SYN-P4'}]}]),'reference_scan_shape_unconfirmed']]){const f=fixture({extraOrders:[order]});try{const r=ok(await f.call(review));assert.ok(r.blockers.includes(code),JSON.stringify(r));const old=f.snapshot();await assert.rejects(()=>f.install());assert.equal(f.snapshot(),old);}finally{f.sql.close()}}
 const g=fixture({extraOrders:[hist('SYN-UNRELATED',[{id:'SYN-COMBO',qty:1,isCombo:true,bundleItems:[{id:'SYN-P5'},{id:'SYN-P4'}]}],{focGift:{id:'SYN-P6',qty:1}})]});try{assert.equal((await g.call(review)).eligible,true)}finally{g.sql.close()}
});
test('approved additive schema and single exact target, owner flags, 1/0/0 distinct Count receipts and immutable original rows under D1 limits',async t=>{
 const f=fixture({large:true});t.after(()=>f.sql.close());
 const original=JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),opening=JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all());
 const plan=await f.install();assert.equal(await topologyNamespace(f.db),'installed');assert.equal(plan.statements.length,variantTopologySchema.length+1);assert.equal((await f.call(review)).convertReady,true);
 assert.throws(()=>f.sql.exec("UPDATE bo_variant_topology_control SET sku='X'"),/immutable_variant_topology_evidence/);
 await assert.rejects(()=>f.install());
 assert.equal((await f.call(f.convert(plan),{variantPolicy:null})).ok,false);
 assert.equal((await f.call(f.convert(plan,{colors:[{name:'Red',counted:1}]}))).ok,false);
 assert.equal((await f.call(f.convert(plan,{approvalDigest:'e'.repeat(64)}))).ok,false);
 assert.equal((await f.call(f.convert(plan,{productId:'SYN-P2',expectedSKU:'SYN-SKU-2'}))).ok,false);
 // Unrelated physical count is preserved and does not disable this target.
 const unrelated=ok(await f.call({type:'count',id:op(90),rows:[{productId:'SYN-P4',variantKey:'',counted:7,expectedVersion:1}]}));
 const r=ok(await f.call(f.convert(plan)));assert.equal(r.variantTopology,true);assert.deepEqual(r.draftCounts.map(x=>x.counted),[1,0,0]);assert.deepEqual(f.sql.prepare("SELECT qty,version FROM bo_stock WHERE product_id='SYN-P1' ORDER BY variant_key").all().map(x=>[x.qty,x.version]),[[0,0],[0,0],[0,0]]);
 assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id='SYN-P4'").get().qty,7);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='SYN-P1'").get().n,0);
 const retired=f.sql.prepare('SELECT * FROM bo_variant_topology_retired').get();assert.equal(retired.old_qty,0);assert.equal(retired.variant_key,'');assert.equal(retired.old_version,1);assert.equal(retired.approval_digest,plan.approvalDigest);assert.throws(()=>f.sql.exec('DELETE FROM bo_variant_topology_retired'),/immutable_variant_topology_evidence/);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),original);assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),opening);
 for(const [i,row] of r.draftCounts.entries())ok(await f.call({type:'count',id:op(100+i),rows:[row]}));
 const actual=f.sql.prepare("SELECT variant_key,counted,receipt_id FROM bo_stock_recount_confirmed WHERE product_id='SYN-P1'").all();assert.equal(actual.length,3);assert.equal(new Set(actual.map(x=>x.receipt_id)).size,3);assert.equal(actual.reduce((n,x)=>n+x.counted,0),1);assert.equal(await checkoutEnabled(f.db),false);
 assert.equal(ok(await f.call(f.convert(plan))).replayed,true);
 assert.equal(ok(await f.call({type:'operation_recover',id:r.id},{variantPolicy:null})).variantTopology,true);
 const p=ok(await f.call({type:'product_view',productId:'SYN-P1'}));assert.deepEqual(p.product.colors,colors.map(x=>x.name).sort((a,b)=>a<b?-1:a>b?1:0));assert.equal(p.product.sku,approval.sku);assert.equal(p.product.stock,1);
});
test('previous zero or positive count, metadata changed, FOC/COMBO pin, unknown namespace all fail closed',async()=>{
 for(const action of [f=>f.call({type:'count',id:op(20),rows:[{productId:'SYN-P1',variantKey:'',counted:0,expectedVersion:1}]}),f=>f.call({type:'count',id:op(20),rows:[{productId:'SYN-P1',variantKey:'',counted:1,expectedVersion:1}]}),f=>f.call({type:'metadata',id:op(21),productId:'SYN-P1',expectedMetadataVersion:0,fields:{name:'SYNTHETIC changed'}}),f=>f.sql.exec("UPDATE bo_documents SET body=json_set(body,'$.gifts[0].productId','SYN-P1') WHERE key='foc_campaign_settings'"),f=>f.d('combo','SYN-COMBO',0,{mainProductId:'SYN-P1',bundleProductId:'SYN-P4'})]){
  const f=fixture();try{await action(f);const before=f.snapshot();assert.equal((await f.call(review)).eligible,false);await assert.rejects(()=>f.install());assert.equal(f.snapshot(),before);}finally{f.sql.close()}}
 const g=fixture();try{g.sql.exec('CREATE TABLE bo_variant_topology_unknown(x)');assert.equal((await g.call(review)).code,'variant_topology_schema_unconfirmed');}finally{g.sql.close()}
});
function raceDB(f,action){let raced=false;const w=(q,p)=>({bind:(...args)=>w(q,p.bind(...args)),first:()=>p.first(),all:()=>p.all(),run:async()=>{if(!raced&&q.startsWith('INSERT INTO bo_admin_receipts')){raced=true;await action(f)}return p.run()}});return {prepare:q=>w(q,f.db.prepare(q)),batch:f.db.batch};}
test('concurrent count, metadata or hidden historical reference rechecked atomically; injected failure rolls back, no receipt reported',async()=>{
 for(const act of [f=>f.call({type:'count',id:op(31),rows:[{productId:'SYN-P1',variantKey:'',counted:0,expectedVersion:1}]}),f=>f.call({type:'metadata',id:op(32),productId:'SYN-P1',expectedMetadataVersion:0,fields:{name:'SYNTHETIC changed'}}),f=>f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-LATE',JSON.stringify(hist('SYN-LATE',[item(1)])))]){
  const f=fixture();try{const plan=await f.install();const r=await f.call(f.convert(plan),{db:raceDB(f,act)});assert.equal(r.ok,false,JSON.stringify(r));assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_topology_retired').get().n,0);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_admin_receipts WHERE id=?').get(op(1)).n,0);assert.deepEqual(f.sql.prepare("SELECT variant_key FROM bo_stock WHERE product_id='SYN-P1'").all().map(x=>x.variant_key),['']);}finally{f.sql.close()}}
 const f=fixture();try{const p=await f.install();f.sql.exec("CREATE TRIGGER synthetic_fault BEFORE INSERT ON bo_stock WHEN NEW.product_id='SYN-P1' AND NEW.variant_key='ပန်းရောင်' BEGIN SELECT RAISE(ABORT,'synthetic_injected'); END");const before=f.snapshot();assert.equal((await f.call(f.convert(p))).ok,false);assert.equal(f.snapshot(),before);f.sql.exec('DROP TRIGGER synthetic_fault');assert.ok((await f.call(f.convert(p))).ok);}finally{f.sql.close()}
});
test('ordinary catalog guard unchanged, schema tamper cannot convert or claim prior receipt success',async t=>{
 const f=fixture();t.after(()=>f.sql.close());assert.equal((await f.call({type:'catalog_edit',id:op(98),productId:'SYN-P1',expectedMetadataVersion:0,fields:{name:'SYNTHETIC product 1'},counts:[],addColors:['Red']})).code,'variant_topology_requires_separate_review');
 const plan=await f.install();ok(await f.call(f.convert(plan)));f.sql.exec('DROP TRIGGER bo_variant_topology_receipt_guard');assert.equal((await f.call({type:'operation_recover',id:op(1)})).code,'variant_topology_receipt_unconfirmed');
});
export {fixture,review,flags,approval,colors,NOW,op};

test('known historical archive scalar keys and cartKey/image/thumb shapes accepted, objects in those fields still blocked',async t=>{const extra={createdAtFormatted:'SYN',deliveryType:'SYN',slipUrl:'SYN',trxId:'SYN',busLineName:'SYN',logisticsInfo:null,telegramUser:'SYN',voucherImgUrl:'SYN',voucherNo:1,cancelRemark:'SYN',stationAddress:'SYN',stationPhone:'SYN'};const base={...item(4),cartKey:'SYN-P4',image:'https://example.test/syn',thumb:'https://example.test/syn'};const f=fixture({extraOrders:[hist('SYN-LEGACY-SAFE',[base],extra)]});t.after(()=>f.sql.close());assert.equal(ok(await f.call(review)).eligible,true);for(const [i,v] of [[0,{...extra,logisticsInfo:{productId:'SYN-P1'}}],[1,{...extra}]]){const bad=i===0?[base]:[{...base,image:{id:'SYN-P1'}}];const row=hist('SYN-LEGACY-BAD-'+i,bad,v);f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run(row.id,JSON.stringify(row));const r=ok(await f.call(review));assert.equal(r.eligible,false);assert.ok(r.shapeBlockers.includes('order_body_shape'));}});

test('historical exact alias manifest accepts only verified non-target tuples and occurrence counts, owner install atomic default-disabled',async t=>{
 const stale={...item(4),sku:'SYN-OLD-SKU',cartKey:'SYN-P4'},missing={...item(5),id:'SYN-OLD-ID',cartKey:'SYN-OLD-ID'},alias=[{oldId:'SYN-P4',oldSku:'SYN-OLD-SKU',currentId:'SYN-P4',currentSku:'SYN-SKU-4',count:1},{oldId:'SYN-OLD-ID',oldSku:'SYN-SKU-5',currentId:'SYN-P5',currentSku:'SYN-SKU-5',count:2}];
 const f=fixture({extraOrders:[hist('SYN-DRIFT',[stale,missing]),hist('SYN-DRIFT-2',[missing])]});t.after(()=>f.sql.close());
 const a={...approval,legacyAliases:alias},plan=await variantTopologyMigrationPlan(a),config={...flags,BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY:'0',BUSINESS_VARIANT_TOPOLOGY_INSTALL_READY:'1',BUSINESS_VARIANT_TOPOLOGY_APPROVAL_JSON:JSON.stringify(a),BUSINESS_VARIANT_TOPOLOGY_APPROVAL_DIGEST:plan.approvalDigest};
 const install={...review,type:'variant_topology_install',approvalDigest:plan.approvalDigest,confirmInstall:true};
 assert.equal((await f.api(review)).data.eligible,false);assert.equal((await f.api(install)).status,403);assert.equal((await f.api(install,{env:envFor(f.db,config),token:null})).status,401);
 const queries=variantTopologyCompactDiagnostics({...review,legacyAliases:alias});assert.ok(queries.every(x=>x.sql.length<3000));for(const x of queries)assert.equal(f.sql.prepare(x.sql).get(...x.params).pass,1,x.category+' '+x.part);
 const original=f.snapshot();const r=ok((await f.api(review,{env:envFor(f.db,config)})).data);assert.equal(r.installReady,true,JSON.stringify(r));assert.equal(r.convertReady,false);
 assert.equal((await f.api({...install,confirmInstall:false},{env:envFor(f.db,config)})).status,400);assert.equal((await f.api({...install,approvalDigest:'f'.repeat(64)},{env:envFor(f.db,config)})).status,409);assert.equal(f.snapshot(),original);
 const batch=f.db.batch;f.db.batch=rows=>batch([...rows.slice(0,3),f.db.prepare('SELECT fail_intentionally()'),...rows.slice(3)]);assert.equal((await f.api(install,{env:envFor(f.db,config)})).status,409);assert.equal(f.snapshot(),original);f.db.batch=batch;
 const result=ok((await f.api(install,{env:envFor(f.db,config)})).data);assert.equal(result.migrationReady,true);assert.equal((await f.api(install,{env:envFor(f.db,config)})).data.alreadyInstalled,true);
 const oldOrder=JSON.stringify(f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-DRIFT'").get());const conv=ok(await f.call(f.convert(plan)));assert.equal(conv.variantTopology,true);assert.equal(JSON.stringify(f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-DRIFT'").get()),oldOrder);assert.equal(await checkoutEnabled(f.db),false);
});
test('alias proof fails closed on changed occurrence count, active/new reference, ambiguous catalog and target identity',async t=>{
 const stale={...item(4),sku:'SYN-OLD-SKU',cartKey:'SYN-P4'},alias=[{oldId:'SYN-P4',oldSku:'SYN-OLD-SKU',currentId:'SYN-P4',currentSku:'SYN-SKU-4',count:1}];
 for(const kind of ['extra','active','ambiguous','target','cartkey']){
  const f=fixture({extraOrders:[hist('SYN-DRIFT',[stale])]});try{
   if(kind==='extra')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-ALIAS-REPLAY',JSON.stringify(hist('SYN-ALIAS-REPLAY',[stale])));
   if(kind==='active')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,0)').run('SYN-NEW',JSON.stringify(hist('SYN-NEW',[stale])));
   if(kind==='ambiguous')f.d('product','SYN-P7',0,{...prod(7),sku:'SYN-OLD-SKU'});
   if(kind==='target')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-TARGET',JSON.stringify(hist('SYN-TARGET',[{...stale,id:'SYN-P1',cartKey:'SYN-P1'}])));
   if(kind==='cartkey')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-OTHER',JSON.stringify(hist('SYN-OTHER',[{...item(5),cartKey:'SYN-P1_Red'}])));
   const before=f.snapshot();await assert.rejects(()=>f.install({...approval,legacyAliases:alias}));assert.equal(f.snapshot(),before,kind);
  }finally{f.sql.close();}
 }
});

test('general TEST-only D1 schema permits two independently approved uncolored SKUs while v1 immutable evidence survives',async t=>{
 const f=fixture({safeExtra:2});t.after(()=>f.sql.close());
 const old=await f.install();ok(await f.call(f.convert(old)));assert.equal(await topologyNamespace(f.db),'installed');
 const originalOrders=JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),originalOpening=JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all());
 const v1Evidence=JSON.stringify(f.sql.prepare('SELECT * FROM bo_variant_topology_retired').all());
 await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));assert.equal(await topologyNamespace(f.db),'installed');
 const packet=(n,colors)=>({...approval,productId:'SYN-P'+n,sku:'SYN-SKU-'+n,expectedMetadataVersion:1,colors});
 async function proposed(a,id,{ownerUid=owner,badSecond=false,mutateIntent=null}={}){
  const ap=await generalApprovalStatement(a),body=f.sql.prepare("SELECT body FROM bo_documents WHERE kind='product' AND key=?").get(a.productId).body;
  const intent=generalIntent(a,ap.digest,id);if(mutateIntent)mutateIntent(intent);
  const plan=generalPlan(body,intent.colors),result=generalResult(intent);
  const steps=[f.db.prepare(ap.sql).bind(...ap.params),f.db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(id,ownerUid,JSON.stringify(intent),JSON.stringify(plan),JSON.stringify(result),NOW)];
  if(badSecond)steps.push(f.db.prepare('INSERT INTO bo_stock VALUES(?,?,?,?)').bind(a.productId,intent.colors[0].name,0,0));
  return {steps,result,intent};
 }
 const a=packet(7,[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0}]),b=packet(8,[{name:'ခရမ်းရောင်',counted:0},{name:'အပြာ',counted:3}]);
 let p=await proposed(a,op(201),{ownerUid:'wrong-owner'}),before=f.snapshot();await assert.rejects(()=>f.db.batch(p.steps),/variant_topology_approval_unconfirmed/);assert.equal(f.snapshot(),before);
 p=await proposed(a,op(202),{badSecond:true});await assert.rejects(()=>f.db.batch(p.steps));assert.equal(f.snapshot(),before);
 p=await proposed(a,op(203),{mutateIntent:i=>i.approvalDigest='0'.repeat(64)});await assert.rejects(()=>f.db.batch(p.steps),/variant_topology_approval_unconfirmed/);assert.equal(f.snapshot(),before);
 p=await proposed(a,op(204));await f.db.batch(p.steps);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock WHERE product_id='SYN-P7' AND qty=0 AND version=0").get().n,2);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock WHERE product_id='SYN-P8' AND variant_key=''").get().n,1);
 for(const [i,row] of p.result.draftCounts.entries())ok(await f.call({type:'count',id:op(220+i),rows:[row]}));
 const stock7=JSON.stringify(f.sql.prepare("SELECT * FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key").all());
 p=await proposed(b,op(205));await f.db.batch(p.steps);
 for(const [i,row] of p.result.draftCounts.entries())ok(await f.call({type:'count',id:op(230+i),rows:[row]}));
 assert.equal(JSON.stringify(f.sql.prepare("SELECT * FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key").all()),stock7);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_control').get().n,2);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_retired').get().n,2);
 assert.equal(f.sql.prepare('SELECT count(DISTINCT receipt_id) n FROM bo_stock_recount_confirmed WHERE product_id IN (?,?)').get(a.productId,b.productId).n,4);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_variant_topology_retired').all()),v1Evidence);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),originalOrders);
 assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),originalOpening);
 assert.throws(()=>f.sql.exec('DELETE FROM bo_variant_general_control'),/immutable_variant_topology_evidence/);
 assert.throws(()=>f.sql.exec('DELETE FROM bo_variant_general_retired'),/immutable_variant_topology_evidence/);
 assert.equal(await checkoutEnabled(f.db),false);assert.equal(await topologyNamespace(f.db),'installed');
});

test('dormant general runtime: actual owner HTTP proposals, two SKUs, atomic approval+convert, lost response recovery and stock confirmations',async t=>{
 const f=fixture({safeExtra:2});t.after(()=>f.sql.close());
 const {generalSchema:runtimeSchema,generalTopologyNamespace}=await import('../server/business/variant-topology-general.mjs');
 const env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:source,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:'c'.repeat(40),BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12'});
 const review=n=>({type:'variant_topology_general_review',productId:'SYN-P'+n,expectedSKU:'SYN-SKU-'+n,expectedMetadataVersion:1,expectedStockVersion:1,colors:n===7?[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0}]:[{name:'ခရမ်းရောင်',counted:0},{name:'အပြာ',counted:3}]});
 const call=async(c,extra={})=>f.api(c,{env,...extra});
 assert.equal((await f.api(review(7))).status,403);assert.equal((await call(review(7),{token:null})).status,401);assert.equal((await call(review(7),{token:f.token({sub:'other-shopper'})})).status,403);
 const first=await f.install();ok(await f.call(f.convert(first)));assert.equal((await call(review(7))).data.code,'variant_topology_schema_unconfirmed');
 await f.db.batch(runtimeSchema.map(q=>f.db.prepare(q)));assert.equal(await generalTopologyNamespace(f.db),'installed');assert.equal(await topologyNamespace(f.db),'installed');
 // P2 is a real fixture with historical Pending. It stays blocked.
 const blocked=ok((await call(review(2))).data);assert.equal(blocked.eligible,false);assert.ok(blocked.blockers.includes('any_order_or_return_reference'));
 assert.equal((await call({type:'product_view',productId:'SYN-P7'})).data.generalVariantReviewEnabled,true);
 const initial=f.snapshot();const r=ok((await call(review(7))).data);assert.equal(r.eligible,true);assert.equal(r.convertReady,true);assert.equal(Object.hasOwn(r,'body'),false);assert.equal(Object.hasOwn(r,'statement'),false);assert.equal(f.snapshot(),initial);
 const command=(n,r,id)=>({...review(n),type:'variant_topology_general_convert',id,approvedAt:r.approvedAt,approvalDigest:r.approvalDigest,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true});
 const c=command(7,r,op(701));assert.equal((await call({...c,approvalDigest:'0'.repeat(64)})).data.ok,false);
 assert.equal((await call({...c,colors:[{name:'Red',counted:1}]})).data.ok,false);assert.equal((await call({...c,confirmPhysicalCounts:false})).data.ok,false);
 assert.equal((await call({...c,approvedAt:NOW-610000})).data.ok,false);assert.equal(f.snapshot(),initial);
 const converted=ok((await call(c)).data);assert.equal(converted.variantTopologyGeneral,true);assert.equal(converted.recountRequired,true);
 assert.equal((await call(c)).data.replayed,true);assert.equal((await call({type:'operation_recover',id:c.id},{env:envFor(f.db)})).data.replayed,true);
 for(const [i,row] of converted.draftCounts.entries())ok(await f.call({type:'count',id:op(710+i),rows:[row]}));
 const saved7=JSON.stringify(f.sql.prepare("SELECT * FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key").all());
 const r8=ok((await call(review(8))).data);assert.equal(r8.eligible,true);const c8=command(8,r8,op(801));
 // Inject a failing second variant insert; both per-product approval and receipt must roll back.
 f.sql.exec("CREATE TRIGGER synthetic_general_fail BEFORE INSERT ON bo_stock WHEN NEW.product_id='SYN-P8' AND NEW.variant_key='အပြာ' BEGIN SELECT RAISE(ABORT,'synthetic general fail'); END");
 const snap=f.snapshot();assert.equal((await call(c8)).data.ok,false);assert.equal(f.snapshot(),snap);
 f.sql.exec('DROP TRIGGER synthetic_general_fail');
 const converted8=ok((await call(c8)).data);for(const [i,row] of converted8.draftCounts.entries())ok(await f.call({type:'count',id:op(810+i),rows:[row]}));
 assert.equal(JSON.stringify(f.sql.prepare("SELECT * FROM bo_stock WHERE product_id='SYN-P7' ORDER BY variant_key").all()),saved7);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_retired').get().n,2);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_topology_retired').get().n,1);
 assert.equal(await checkoutEnabled(f.db),false);
 assert.equal((await call({...c8,colors:[{name:'Other',counted:1}]})).data.code,'request_id_reused');
 assert.equal(f.sql.prepare('SELECT reserved FROM bo_variant_general_budget').get().reserved,12);
 const noBudget=await call(review(7));assert.equal(noBudget.data.ok,false);
 const unchanged=f.snapshot();const denied=await call(review(2),{env:{...env,BUSINESS_VARIANT_GENERAL_BUDGET_DAY:'2020-01-01'}});assert.equal(denied.data.code,'variant_topology_daily_budget_unavailable');assert.equal(f.snapshot(),unchanged);
});

test('actual existing Product form general mode works at 390 and 1440 with synthetic HTTP and existing D1 guards',async t=>{
 const {readFile}=await import('node:fs/promises');const {createRequire}=await import('node:module');const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const {generalSchema:runtimeSchema}=await import('../server/business/variant-topology-general.mjs');
 const markup=(await readFile(new URL('../admin/index.html',import.meta.url),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,'');
 const module=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');const stockModule=await readFile(new URL('../client/existing-stock-ui.mjs',import.meta.url),'utf8');
 for(const width of [390,1440]){
  const f=fixture({safeExtra:2});try{
   const v1=await f.install();ok(await f.call(f.convert(v1)));await f.db.batch(runtimeSchema.map(q=>f.db.prepare(q)));
   const env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:source,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:'c'.repeat(40),BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12'});
   const p=await browser.newPage({viewport:{width,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==BUSINESS_ORIGIN)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(u.pathname==='/client/existing-product-ui.mjs')return route.fulfill({contentType:'text/javascript',body:module});if(u.pathname==='/client/existing-stock-ui.mjs')return route.fulfill({contentType:'text/javascript',body:stockModule});return route.abort()});
   await p.exposeFunction('syntheticOwnerSend',async c=>(await f.api(c,{env})).data);
   await p.goto(BUSINESS_ORIGIN+'/admin/');
   await p.evaluate(async()=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}const {createProductionStockUi}=await import('/client/existing-stock-ui.mjs');let id=9200;const stock=createProductionStockUi({origin:location.origin,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,newId:()=> 'OP-'+String(id++).padStart(32,'0'),openModal:()=>{document.getElementById('stockAdjustmentModal').style.display='block';}});window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,onNotice:t=>window.currentNotice=t,onStock:(productId,o)=>stock.openStockAdjustment({productId,doc:document,...o})});const i=await syntheticOwnerSend({type:'inventory_view'});window.ui.render(i.rows,i.categories,i.categoryVersion);await window.ui.open('SYN-P7');});
   const panel=p.locator('#tlmRestrictedVariantPanel');await panel.waitFor();
   assert.equal(await p.locator('#tlmGeneralColorDraft').inputValue(),'');
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();
   await panel.getByText('နမူနာစာသာ ဖြစ်ပါသည်။',{exact:false}).waitFor();
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_budget').get().n,0);
   await p.locator('#tlmGeneralColorDraft').fill('Red');
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();
   await panel.getByText('နမူနာစာသာ ဖြစ်ပါသည်။',{exact:false}).waitFor();
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_budget').get().n,0);
   await p.locator('#tlmGeneralColorDraft').fill('');await p.locator('[aria-label="အရောင်အမည်အသစ်"]').fill('အကြည်');await p.locator('[aria-label="အရောင်အသစ် အရေအတွက်"]').fill('၁');await panel.getByRole('button',{name:'အရောင်ထည့်မည်',exact:true}).click();await p.locator('[aria-label="အရောင်အမည်အသစ်"]').fill('ပန်းရောင်');await p.locator('[aria-label="အရောင်အသစ် အရေအတွက်"]').fill('၀');await panel.getByRole('button',{name:'အရောင်ထည့်မည်',exact:true}).click();
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();
   await p.locator('#tlmGeneralColorDraft').fill('အကြည် | 2\nပန်းရောင် | 0');assert.equal(await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).isVisible(),false);
   await p.locator('#tlmGeneralColorDraft').fill('အကြည် | 1\nပန်းရောင် | 0');await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).click();try{await p.waitForFunction(()=>window.currentNotice?.includes('အရောင်ခွဲခြင်း အတည်ပြုပြီး'),{},{timeout:30000})}catch(e){throw Error('UI notice: '+await p.evaluate(()=>window.currentNotice)+' errors:'+errors.join(';'))};
   assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_variant_general_retired WHERE product_id='SYN-P7'").get().n,1);
   const quick=p.locator('#tlmQuickCount');await quick.waitFor();assert.equal(await quick.getByLabel('အကြည် အရေအတွက်').inputValue(),'1');assert.equal(await quick.getByLabel('ပန်းရောင် အရေအတွက်').inputValue(),'0');
   assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P7'").get().n,0);
   await quick.getByRole('button',{name:'အရောင်အားလုံး အတည်ပြုသိမ်းမည်'}).click();await quick.getByText('သိမ်းပြီးပါပြီ။').waitFor();
   assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P7'").get().n,1);
   assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='SYN-P7'").get().n,2);
   await p.evaluate(()=>document.getElementById('stockAdjustmentModal').style.display='none');

   await p.evaluate(()=>window.ui.open('SYN-P8'));await panel.waitFor();await p.locator('#tlmGeneralColorDraft').fill('ခရမ်းရောင် | 0\nအပြာ | 3');await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).click();try{await p.waitForFunction(()=>window.currentNotice?.includes('အရောင်ခွဲခြင်း အတည်ပြုပြီး'),{},{timeout:30000})}catch(e){throw Error('UI notice: '+await p.evaluate(()=>window.currentNotice)+' errors:'+errors.join(';'))};
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_retired').get().n,2);
   await p.evaluate(()=>window.ui.open('SYN-P2'));await panel.waitFor();await p.locator('#tlmGeneralColorDraft').fill('Red | 1');await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByText('any_order_or_return_reference',{exact:false}).waitFor();assert.equal(await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).isVisible(),false);
   assert.equal(errors.length,0,errors.join('\n'));assert.equal(await checkoutEnabled(f.db),false);await p.close();
  }finally{f.sql.close();}
 }
});

test('SYNTHETIC history-safe color boundary keeps original historical order bytes and stock proof; active or ambiguous reference blocks',async t=>{
 const {historySchema,proposeHistory}=await import('./fixtures/historical-color-boundary-preview.mjs');
 const {generalSchema:liveGeneralSchema,generalTopologyNamespace}=await import('../server/business/variant-topology-general.mjs');
 const cases=[['direct_pending',null],['direct_settled',null],['active','active'],['nested','nested'],['other_id','other_id'],['nonblank','nonblank'],['enrolled','enrolled'],['target_note','target_note'],['late_reference','late_reference']];
 for(const [label,invalid] of cases){
  const f=fixture();try{
   await f.install();await f.db.batch(liveGeneralSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));
   const target=prod(2),packet={...approval,productId:target.id,sku:target.sku,expectedMetadataVersion:1,colors:[{name:'Gold',counted:6},{name:'Black',counted:5}]};
   // Fixture contains a pending direct uncolored item for target 2.
   const original=f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body;
   if(label==='direct_settled')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-SETTLED-V3',JSON.stringify(hist('SYN-SETTLED-V3',[item(2)],{status:'ငွေစာရင်းရှင်းပြီး (COD Settled)'})));
   if(invalid==='active')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,0)').run('SYN-ACTIVE',JSON.stringify(hist('SYN-ACTIVE',[item(2)])));
   if(invalid==='nested')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-NEST',JSON.stringify(hist('SYN-NEST',[item(4)],{focGift:{id:target.id,qty:1}})));
   if(invalid==='other_id')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-ALIAS',JSON.stringify(hist('SYN-ALIAS',[{...item(4),sku:target.sku}])));
   if(invalid==='nonblank')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-COLOR',JSON.stringify(hist('SYN-COLOR',[{...item(2),color:'Red'}])));
   if(invalid==='enrolled')f.sql.prepare('INSERT INTO bo_legacy_state VALUES(?,?,?)').run('SYN-PENDING',0,JSON.stringify({status:'packed',demand:[{productId:target.id,variantKey:'',qty:1}],received:[]}));
   if(invalid==='target_note')f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-NOTE',JSON.stringify(hist('SYN-NOTE',[item(2)],{note:target.sku})));
   const oldBody=f.sql.prepare("SELECT body FROM bo_documents WHERE key=? AND kind='product'").get(target.id).body;
   const p=await proposeHistory(packet,oldBody,op(850));const before=f.snapshot();
   const plans=[f.db.prepare(p.sql).bind(...p.args),f.db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(p.intent.id,owner,JSON.stringify(p.intent),JSON.stringify(p.plan),JSON.stringify(p.result),NOW)];
   if(invalid==='late_reference'){
    // Even if eligibility and approval happened first, the receipt rechecks the complete state atomically.
    plans.splice(1,0,f.db.prepare('INSERT INTO bo_orders VALUES(?,?,1)').bind('SYN-LATE',JSON.stringify(hist('SYN-LATE',[item(4)],{note:target.sku}))));
   }
   if(invalid){await assert.rejects(()=>f.db.batch(plans),undefined,label);assert.equal(f.snapshot(),before,label);continue;}
   const oldOrders=JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),opening=JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all());
   await f.db.batch(plans);assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),oldOrders);
   assert.equal(f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body,original);
   assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_opening_movements ORDER BY product_id,variant_key').all()),opening);
   assert.equal(await generalTopologyNamespace(f.db),'installed');assert.equal(await topologyNamespace(f.db),'installed');
   assert.deepEqual(f.sql.prepare("SELECT variant_key,qty FROM bo_stock WHERE product_id=? ORDER BY variant_key").all(target.id).map(x=>[x.variant_key,x.qty]),[['Black',0],['Gold',0]]);
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_history_retired').get().n,1);
   for(const [i,row] of p.result.draftCounts.entries())ok(await f.call({type:'count',id:op(860+i),rows:[row]}));
   assert.equal(f.sql.prepare('SELECT sum(qty) n FROM bo_stock WHERE product_id=?').get(target.id).n,11);
   assert.equal(await checkoutEnabled(f.db),false);
   assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),oldOrders);
  }finally{f.sql.close();}
 }
});

test('SYNTHETIC pending color conversion requires explicit owner allocation; pending/return history stays intact and stock moves once',async t=>{
 const {historySchema,proposeHistory}=await import('./fixtures/historical-color-boundary-preview.mjs');
 const {generalSchema:liveGeneralSchema}=await import('../server/business/variant-topology-general.mjs');
 const f=fixture({reviewPending:true});t.after(()=>f.sql.close());
 await f.install();await f.db.batch(liveGeneralSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));
 const target=prod(2),packet={...approval,productId:target.id,sku:target.sku,expectedMetadataVersion:1,colors:[{name:'Gold',counted:6},{name:'Black',counted:5}]};
 const original=f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body;
 const origBody=f.sql.prepare("SELECT body FROM bo_documents WHERE key=? AND kind='product'").get(target.id).body;
 const p=await proposeHistory(packet,origBody,op(900));await f.db.batch([f.db.prepare(p.sql).bind(...p.args),f.db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(p.intent.id,owner,JSON.stringify(p.intent),JSON.stringify(p.plan),JSON.stringify(p.result),NOW)]);
 for(const [i,row] of p.result.draftCounts.entries())ok(await f.call({type:'count',id:op(905+i),rows:[row]}));
 const enroll={id:op(910),type:'legacy_enroll',orderId:'SYN-PENDING',expectedVersion:-1,physicalStatus:'packed',paymentReview:'uncollected_cod',evidence:'synthetic physical check',openingTreatment:'counted_and_reserve_now',priorReturnsConfirmedNone:true};
 const before=f.snapshot();
 for(const extra of [{},{colorMappings:[{productId:target.id,variantKey:'Gold',qty:1}],confirmLegacyColorMapping:false},{colorMappings:[{productId:target.id,variantKey:'Gold',qty:2}],confirmLegacyColorMapping:true},{colorMappings:[{productId:target.id,variantKey:'Blue',qty:1}],confirmLegacyColorMapping:true},{colorMappings:[{productId:'SYN-P4',variantKey:'Gold',qty:1}],confirmLegacyColorMapping:true}]){
  const r=await f.call({...enroll,...extra});assert.equal(r.ok,false,JSON.stringify(r));assert.equal(f.snapshot(),before);
 }
 const valid={...enroll,colorMappings:[{productId:target.id,variantKey:'Gold',qty:1}],confirmLegacyColorMapping:true};
 const r=ok(await f.call(valid));assert.equal(r.version,0);assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id=? AND variant_key='Gold'").get(target.id).qty,5);
 assert.equal(ok(await f.call(valid)).replayed,true);assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id=? AND variant_key='Gold'").get(target.id).qty,5);
 const ret={id:op(911),type:'legacy_return_intake',orderId:'SYN-PENDING',expectedVersion:0,evidence:'synthetic inspected return',reason:'buyer_refused',rows:[{productId:target.id,variantKey:'Gold',sellable:1,damaged:0}]};
 assert.equal((await f.call({...ret,rows:[{productId:target.id,variantKey:'Black',sellable:1,damaged:0}]})).ok,false);
 ok(await f.call(ret));assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id=? AND variant_key='Gold'").get(target.id).qty,6);assert.equal(ok(await f.call(ret)).replayed,true);
 assert.equal(f.sql.prepare("SELECT qty FROM bo_stock WHERE product_id=? AND variant_key='Gold'").get(target.id).qty,6);
 assert.equal(f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body,original);assert.equal(await checkoutEnabled(f.db),false);
});

test('SYNTHETIC history runtime exact target owner HTTP, shared budget, atomic conversion and recovery',async t=>{
 const f=fixture({reviewPending:true});t.after(()=>f.sql.close());
 const {generalSchema}=await import('../server/business/variant-topology-general.mjs');
 const {historySchema,historyTopologyNamespace}=await import('../server/business/variant-topology-history.mjs');
 const target=prod(2),review={type:'variant_topology_history_review',productId:target.id,expectedSKU:target.sku,expectedMetadataVersion:1,expectedStockVersion:1,colors:[{name:'Gold',counted:6},{name:'Black',counted:5}]};
 const env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_SOURCE_SHA:source,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:'c'.repeat(40),BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_HISTORY_POLICY:JSON.stringify({reviewReady:true,convertReady:true,backupSha:'b'.repeat(64),reviewedCommit:'c'.repeat(40),targets:[{productId:target.id,sku:target.sku}]}),BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12'});
 const call=(c,extra={})=>f.api(c,{env,...extra});
 assert.equal((await f.api(review)).status,403);assert.equal((await call(review,{token:null})).status,401);assert.equal((await call({...review,productId:prod(4).id,expectedSKU:prod(4).sku})).status,403);
 await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));
 assert.equal((await call(review)).data.code,'variant_topology_schema_unconfirmed');
 await f.db.batch(historySchema.map(q=>f.db.prepare(q)));assert.equal(await historyTopologyNamespace(f.db),'installed');
 const orig=f.snapshot();const r=ok((await call(review)).data);assert.equal(r.eligible,true,JSON.stringify(r));assert.equal(r.convertReady,true);assert.equal(f.snapshot(),orig);
 assert.equal((await call({type:'product_view',productId:target.id})).data.historyVariantReviewEnabled,true);
 const c={...review,type:'variant_topology_history_convert',id:op(981),approvedAt:r.approvedAt,approvalDigest:r.approvalDigest,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true};
 assert.equal((await call({...c,approvalDigest:'0'.repeat(64)})).data.ok,false);assert.equal(f.snapshot(),orig);
 const original=f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body;
 const x=ok((await call(c)).data);assert.equal(x.variantTopologyHistory,true);
 assert.equal((await call(c)).data.replayed,true);assert.equal((await f.api({type:'operation_recover',id:c.id})).data.replayed,true);
 assert.equal(f.sql.prepare('SELECT reserved FROM bo_variant_general_budget').get().reserved,4);
 for(const [i,row] of x.draftCounts.entries())ok(await f.call({type:'count',id:op(982+i),rows:[row]}));
 assert.equal(f.sql.prepare('SELECT sum(qty) n FROM bo_stock WHERE product_id=?').get(target.id).n,11);
 assert.equal(f.sql.prepare("SELECT body FROM bo_orders WHERE id='SYN-PENDING'").get().body,original);
 assert.equal(await checkoutEnabled(f.db),false);
});

test('SYNTHETIC history Product form works on mobile and desktop; source history stays immutable',async t=>{
 const {readFile}=await import('node:fs/promises');const {createRequire}=await import('node:module');const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const {generalSchema:runtimeSchema}=await import('../server/business/variant-topology-general.mjs');
 const {historySchema}=await import('../server/business/variant-topology-history.mjs');
 const markup=(await readFile(new URL('../admin/index.html',import.meta.url),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,'');
 const module=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');const stockModule=await readFile(new URL('../client/existing-stock-ui.mjs',import.meta.url),'utf8');
 for(const width of [390,1440]){
  const f=fixture({safeExtra:2});try{
   const v1=await f.install();ok(await f.call(f.convert(v1)));await f.db.batch(runtimeSchema.map(q=>f.db.prepare(q)));await f.db.batch(historySchema.map(q=>f.db.prepare(q)));const priorOrders=JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all());
   const env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'1',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1',BUSINESS_VARIANT_HISTORY_POLICY:JSON.stringify({reviewReady:true,convertReady:true,backupSha:'b'.repeat(64),reviewedCommit:'c'.repeat(40),targets:[{productId:'SYN-P2',sku:'SYN-SKU-2'}]}),BUSINESS_VARIANT_GENERAL_SOURCE_SHA:source,BUSINESS_VARIANT_GENERAL_BACKUP_SHA:'b'.repeat(64),BUSINESS_VARIANT_GENERAL_REVIEWED_COMMIT:'c'.repeat(40),BUSINESS_VARIANT_GENERAL_LEGACY_ALIASES:'[]',BUSINESS_VARIANT_GENERAL_BUDGET_DAY:new Date(NOW).toISOString().slice(0,10),BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12'});
   const p=await browser.newPage({viewport:{width,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==BUSINESS_ORIGIN)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(u.pathname==='/client/existing-product-ui.mjs')return route.fulfill({contentType:'text/javascript',body:module});if(u.pathname==='/client/existing-stock-ui.mjs')return route.fulfill({contentType:'text/javascript',body:stockModule});return route.abort()});
   await p.exposeFunction('syntheticOwnerSend',async c=>(await f.api(c,{env})).data);
   await p.goto(BUSINESS_ORIGIN+'/admin/');
   await p.evaluate(async()=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}const {createProductionStockUi}=await import('/client/existing-stock-ui.mjs');let id=9200;const stock=createProductionStockUi({origin:location.origin,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,newId:()=> 'OP-'+String(id++).padStart(32,'0'),openModal:()=>{document.getElementById('stockAdjustmentModal').style.display='block';}});window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,onNotice:t=>window.currentNotice=t,onStock:(productId,o)=>stock.openStockAdjustment({productId,doc:document,...o})});const i=await syntheticOwnerSend({type:'inventory_view'});window.ui.render(i.rows,i.categories,i.categoryVersion);await window.ui.open('SYN-P2');});
   const panel=p.locator('#tlmRestrictedVariantPanel');await panel.waitFor();
   assert.equal(await p.locator('#tlmGeneralColorDraft').inputValue(),'');
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();
   await panel.getByText('နမူနာစာသာ ဖြစ်ပါသည်။',{exact:false}).waitFor();
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_budget').get().n,0);
   await p.locator('#tlmGeneralColorDraft').fill('Red');
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();
   await panel.getByText('နမူနာစာသာ ဖြစ်ပါသည်။',{exact:false}).waitFor();
   assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_variant_general_budget').get().n,0);
   await p.locator('#tlmGeneralColorDraft').fill('');await p.locator('[aria-label="အရောင်အမည်အသစ်"]').fill('အကြည်');await p.locator('[aria-label="အရောင်အသစ် အရေအတွက်"]').fill('၁');await panel.getByRole('button',{name:'အရောင်ထည့်မည်',exact:true}).click();await p.locator('[aria-label="အရောင်အမည်အသစ်"]').fill('ပန်းရောင်');await p.locator('[aria-label="အရောင်အသစ် အရေအတွက်"]').fill('၀');await panel.getByRole('button',{name:'အရောင်ထည့်မည်',exact:true}).click();
   await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();
   await p.locator('#tlmGeneralColorDraft').fill('အကြည် | 2\nပန်းရောင် | 0');assert.equal(await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).isVisible(),false);
   await p.locator('#tlmGeneralColorDraft').fill('အကြည် | 1\nပန်းရောင် | 0');await panel.getByRole('button',{name:'အရောင်ခွဲနိုင်မှု စစ်မည်'}).click();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).waitFor();
   await panel.locator('input[type=checkbox]').nth(0).check();await panel.locator('input[type=checkbox]').nth(1).check();await panel.getByRole('button',{name:'အတည်ပြု၍ အရောင်ခွဲမည်'}).click();try{await p.waitForFunction(()=>window.currentNotice?.includes('အရောင်ခွဲခြင်း အတည်ပြုပြီး'),{},{timeout:30000})}catch(e){throw Error('UI notice: '+await p.evaluate(()=>window.currentNotice)+' errors:'+errors.join(';'))};
   assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_variant_history_retired WHERE product_id='SYN-P2'").get().n,1);
   const quick=p.locator('#tlmQuickCount');await quick.waitFor();assert.equal(await quick.getByLabel('အကြည် အရေအတွက်').inputValue(),'1');assert.equal(await quick.getByLabel('ပန်းရောင် အရေအတွက်').inputValue(),'0');
   assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P2'").get().n,0);
   await quick.getByRole('button',{name:'အရောင်အားလုံး အတည်ပြုသိမ်းမည်'}).click();await quick.getByText('သိမ်းပြီးပါပြီ။').waitFor();
   assert.equal(f.sql.prepare("SELECT sum(qty) n FROM bo_stock WHERE product_id='SYN-P2'").get().n,1);
   assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_stock_recount_confirmed WHERE product_id='SYN-P2'").get().n,2);
   await p.evaluate(()=>document.getElementById('stockAdjustmentModal').style.display='none');

   assert.equal(JSON.stringify(f.sql.prepare('SELECT * FROM bo_orders ORDER BY id').all()),priorOrders);
   assert.equal(errors.length,0,errors.join('\n'));assert.equal(await checkoutEnabled(f.db),false);await p.close();
  }finally{f.sql.close();}
 }
});

test('SYNTHETIC V3 additive install authorization, rollback, unchanged stock/history and exact namespace',async t=>{
 const {generalSchema,generalTopologyNamespace}=await import('../server/business/variant-topology-general.mjs');
 const {historyTopologyNamespace}=await import('../server/business/variant-topology-history.mjs');
 const {historyInstallDigest}=await import('../server/business/history-topology-install.mjs');
 const f=fixture();t.after(()=>f.sql.close());await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));
 const packet={ownerUid:owner,sourceSha:source,backupSha:'e'.repeat(64),reviewedCommit:'f'.repeat(40),bookmarkSha:'c'.repeat(64),day:new Date(NOW).toISOString().slice(0,10)},approvalDigest=await historyInstallDigest(packet);
 const env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'0',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_HISTORY_POLICY:JSON.stringify({installPacket:packet,installDigest:approvalDigest})});
 const command={type:'variant_topology_history_install',approvalDigest,confirmInstall:true},call=(c,extra={})=>f.api(c,{env,...extra});
 const snapshot=()=>JSON.stringify(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'bo_variant_history_*' ORDER BY name").all().map(({name})=>[name,f.sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const prior=snapshot();
 assert.equal((await f.api(command)).status,403);assert.equal((await call(command,{token:null})).status,401);assert.equal((await call(command,{env:{...env,BUSINESS_VARIANT_GENERAL_CONVERT_READY:'1'}})).status,403);
 assert.equal((await call({...command,approvalDigest:'0'.repeat(64)})).status,409);
 assert.equal((await call(command,{env:{...env,BUSINESS_VARIANT_HISTORY_POLICY:JSON.stringify({installPacket:{...packet,day:'2000-01-01'},installDigest:approvalDigest})}})).status,409);
 f.sql.exec('CREATE TABLE bo_variant_history_unknown(x)');assert.equal((await call(command)).status,409);f.sql.exec('DROP TABLE bo_variant_history_unknown');
 const offer=(await call({type:'inventory_view'})).data.generalInstallOffer;assert.equal(offer.approvalDigest,approvalDigest);assert.equal(offer.kind,'history');assert.equal(snapshot(),prior);
 const batch=f.db.batch;f.db.batch=rows=>batch([...rows.slice(0,4),f.db.prepare('SELECT synthetic_fault()'),...rows.slice(4)]);
 assert.equal((await call(command)).status,409);assert.equal(await historyTopologyNamespace(f.db),'empty');assert.equal(snapshot(),prior);
 f.db.batch=batch;const done=ok((await call(command)).data);assert.equal(done.schemaReady,true);assert.equal(snapshot(),prior);
 assert.equal(await historyTopologyNamespace(f.db),'installed');assert.equal(await generalTopologyNamespace(f.db),'installed');assert.equal((await call(command)).data.alreadyInstalled,true);
 assert.equal(await checkoutEnabled(f.db),false);
});

test('SYNTHETIC history install-only panel hidden by default and exact owner installer at 390 and 1440',async t=>{
 const {readFile}=await import('node:fs/promises');const {createRequire}=await import('node:module');const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const origin='https://www.tolimolimyanmar.com',markup=(await readFile(new URL('../admin/index.html',import.meta.url),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,''),module=await readFile(new URL('../client/existing-product-ui.mjs',import.meta.url),'utf8');
 for(const width of [390,1440]){
  const {generalSchema}=await import('../server/business/variant-topology-general.mjs');const {historyTopologyNamespace}=await import('../server/business/variant-topology-history.mjs');const {historyInstallDigest}=await import('../server/business/history-topology-install.mjs');const f=fixture();await f.install();await f.db.batch(generalSchema.map(q=>f.db.prepare(q)));
 const packet={ownerUid:owner,sourceSha:source,backupSha:'e'.repeat(64),reviewedCommit:'f'.repeat(40),bookmarkSha:'c'.repeat(64),day:new Date(NOW).toISOString().slice(0,10)},approvalDigest=await historyInstallDigest(packet),env=envFor(f.db,{BUSINESS_UI_READY:'1',BUSINESS_VARIANT_GENERAL_REVIEW_READY:'0',BUSINESS_VARIANT_GENERAL_CONVERT_READY:'0',BUSINESS_VARIANT_HISTORY_POLICY:JSON.stringify({installPacket:packet,installDigest:approvalDigest})}),command={type:'variant_topology_history_install',approvalDigest,confirmInstall:true};
 const snapshot=f=>JSON.stringify(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'bo_variant_history_*' ORDER BY name").all().map(({name})=>[name,f.sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));try{const old=snapshot(f),p=await browser.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(u.pathname==='/client/existing-product-ui.mjs')return route.fulfill({contentType:'text/javascript',body:module});return route.abort()});
  const sent=[];await p.exposeFunction('syntheticOwnerSend',async c=>{sent.push(c);return (await f.api(c,{env})).data});await p.goto(origin+'/admin/');
  await p.evaluate(async()=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend});const i=await syntheticOwnerSend({type:'inventory_view'});window.inv=i;window.ui.render(i.rows,i.categories,i.categoryVersion);});
  const panel=p.locator('#tlmGeneralInstallPanel');assert.equal(await panel.isVisible(),false);
  await p.evaluate(()=>window.ui.render(window.inv.rows,window.inv.categories,window.inv.categoryVersion,window.inv.generalInstallOffer));await panel.waitFor();
  const button=panel.getByRole('button',{name:'အတည်ပြု၍ စနစ်ပြင်ဆင်မည်'});assert.equal(await button.isEnabled(),false);
  await panel.locator('input[type=checkbox]').check();await button.click();await panel.getByText('အရောင်ခွဲစနစ် ပြင်ဆင်ပြီးပါပြီ။ Stock မပြောင်းပါ။ Checkout OFF ဖြစ်နေဆဲ။').waitFor();
  assert.deepEqual(sent.filter(x=>x.type==='variant_topology_history_install'),[command]);assert.equal(await historyTopologyNamespace(f.db),'installed');assert.equal(snapshot(f),old);assert.equal(errors.length,0,errors.join('\n'));await p.close();
  }finally{f.sql.close();}
 }
});
