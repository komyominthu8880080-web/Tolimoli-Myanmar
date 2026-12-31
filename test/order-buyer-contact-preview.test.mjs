import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {boundarySchema,businessHttp} from '../server/business/business-http.mjs';
import {boundedCheckout} from '../server/business/bounded-checkout.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
import {emergencySchema,emergencyInitialInsert,emergencySchemaReady,emergencyCheckoutControl,emergencyCheckoutStatus} from '../server/business/checkout-emergency.mjs';
import {emergencySchemaDigest,emergencyInstallDigest} from '../server/business/checkout-emergency-install.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
import {installAdminOrderUi} from '../client/existing-admin-order-ui.mjs';
import {readFile} from 'node:fs/promises';
globalThis.fetch=async()=>{throw Error('TEST_REAL_NETWORK_DENIED')};
const id='ORD-20261229-1234567890abcdef',id2='ORD-20261229-1234567890abcdee',sha='c'.repeat(64),owner='synthetic-owner-only',now=1798502400000,op=n=>'OP-'+String(n).padStart(32,'0');
const actor={scope:BUSINESS_SCOPE,identityVerified:true,role:'owner',uid:owner},shopper={scope:BUSINESS_SCOPE,identityVerified:true,role:'shopper',uid:'synthetic-shopper'};
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const docs=[['product','P1',{id:'P1',sku:'S1',name:'Synthetic',price:15000,cost:8000,colors:[]}],['config','shop_delivery_config',{companies:[{id:'carrier1',name:'Fixture delivery',townDetails:[{name:'Yangon',fee:3000,cod:true}]}]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_vip_config',{enabled:true}],['config','shop_member_config',{silverPct:2,goldPct:3,platinumPct:5,silverFreeDeli:false,goldFreeDeli:false,platinumFreeDeli:false,goldTarget:250000,goldOrders:5,platinumTarget:500000,platinumOrders:10,pointRedeemKs:10}],['config','foc_campaign_settings',{enabled:false,mode:'choice',minSpend:50000,tier2MinSpend:0}],['member','M1',{code:'M1',walletCredit:2000,points:300,totalSpent:250000,orderCount:5,manualTier:'Gold'}]];
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);for(const [k,key,b] of docs)sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(k,key,JSON.stringify(b));
 sql.prepare("INSERT INTO bo_stock VALUES('P1','',0,0)").run();
 sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-HISTORY',JSON.stringify({id:'SYN-HISTORY',items:[{id:'P1',sku:'S1',name:'Synthetic',qty:1,price:15000}],payment:'COD',total:15000,status:'Pending'}));
 sql.prepare("INSERT INTO bo_release_gate VALUES(1,'frozen',?,1,1)").run(sha);sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)").run(owner,now-1);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');sql.exec("UPDATE bo_release_gate SET phase='active'");
 let race=null,loseControl=false;
 function stmt(q,a=[]){return {q,a,bind:(...args)=>stmt(q,args),first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{
  if(race&&q.startsWith('INSERT INTO bo_receipts')){const f=race;race=null;await f();}
  const r=sql.prepare(q).run(...a);
  if(loseControl&&q.startsWith('INSERT INTO bo_checkout_emergency_v1_ops')){loseControl=false;throw Error('synthetic lost response')}
  return {success:true,meta:{changes:Number(r.changes)}}}}}
 const db={prepare:stmt,batch:async qs=>{sql.exec('BEGIN IMMEDIATE');try{const r=qs.map(x=>({success:true,results:sql.prepare(x.q).all(...x.a)}));sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 const install=()=>db.batch([...emergencySchema,emergencyInitialInsert].map(q=>db.prepare(q)));
 const ex=['bo_documents','bo_stock','bo_orders','bo_order_state','bo_receipts','bo_movements','bo_admin_receipts','bo_admin_movements','bo_stock_recount_confirmed','bo_stock_opening_mode','bo_opening_receipt','bo_opening_movements','bo_release_gate'];
 const snapshot=()=>JSON.stringify(ex.map(name=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const stock=()=>sql.prepare("SELECT qty FROM bo_stock WHERE product_id='P1'").get().qty;
 const saved=()=>sql.prepare('SELECT count(*) n FROM bo_receipts').get().n;
 const ops=()=>sql.prepare('SELECT count(*) n FROM bo_checkout_emergency_v1_ops').get().n;
 const command={id,cart:[{id:'P1',color:'',qty:2}],pricing:{shipping:{carrierId:'carrier1',township:'Yangon'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},contact:{customer:'TEST receiver',phone:'09200000000',address:'TEST only',specialNote:''},expectedTotal:33000};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:db};
 const bearer=sub=>'Bearer e30.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'password'},sub,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:Math.floor(now/1000),auth_time:Math.floor(now/1000),exp:Math.floor(now/1000)+3600})).toString('base64url')+'.dGVzdA';
 const transport=async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,emailVerified:true}]})};
 const raw=(route,c,extra={})=>businessHttp({request:new Request(BUSINESS_ORIGIN+'/api/business/'+route,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'sec-fetch-site':'same-origin','content-type':'application/json',...extra},body:JSON.stringify(c)}),env},{transport,clock:()=>now});
 const request=async(route,c,extra={})=>{if(route==='checkout'){const r=await raw('identity',{},extra);if(r.status===200)extra={...extra,'x-tlm-checkout-binding':(await r.json()).binding};}const r=await raw(route,c,extra);return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')}};
 const admin=(c,sub=owner)=>request('admin',c,{authorization:bearer(sub)});
 const control=(paused,v,i=1,extra={})=>admin({type:'checkout_emergency_set',id:op(i),expectedVersion:v,paused,confirm:true,...extra});
 const count=()=>admin({type:'count',id:op(1000),rows:[{productId:'P1',variantKey:'',counted:10,expectedVersion:1}]});
 const activate=()=>admin({type:'stock_recount_activate',confirmAllCounts:true});
 const guest=async()=>{const r=await request('guest',{});assert.equal(r.status,200,JSON.stringify(r.data));return r.cookie.split(';')[0]};
 const open=async()=>{await install();assert.equal((await count()).status,200);const a=await activate();assert.equal(a.status,200);assert.equal(a.data.checkoutEnabled,false);assert.equal((await control(false,0,1)).data.checkoutEnabled,true)};
 return {sql,db,env,install,snapshot,stock,saved,ops,command,request,admin,control,count,activate,guest,open,bearer,lose:()=>{loseControl=true},race:fn=>{race=fn}};
}
const change={customer:'Synthetic corrected name',phone:'09200000001',address:'Synthetic corrected address, same town'};
const contactCmd=(version=0,opn=11,details=change,orderId=id)=>({type:'edit_order_contact',id:op(opn),orderId,expectedVersion:version,details});
const invariants=f=>JSON.stringify(['bo_documents','bo_stock','bo_receipts','bo_movements','bo_admin_movements','bo_order_demand_override','bo_payment_evidence','bo_opening_receipt','bo_opening_movements'].map(name=>[name,f.sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
async function withOrder(t){const f=fixture();t.after(()=>f.sql.close());await f.open();const cookie=await f.guest();assert.equal((await f.request('checkout',f.command,{cookie})).status,200);return f;}
const view=f=>f.admin({type:'order_detail_view',orderId:id});
const archive=f=>JSON.stringify(f.sql.prepare("SELECT * FROM bo_orders WHERE historical=1").all());
const asBody=f=>JSON.parse(f.sql.prepare("SELECT body FROM bo_orders WHERE id=?").get(id).body);
test('actual owner HTTP contact amendment changes only three fields on pending order; same-ID replay and receipt; finance/stock/original order receipt unchanged',async t=>{
 const f=await withOrder(t),locked=invariants(f),old=asBody(f),oldArchive=archive(f);
 const beforeState=f.sql.prepare("SELECT * FROM bo_order_state WHERE id=?").get(id);
 const request=contactCmd();const r=await f.admin(request);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.version,1);assert.equal(r.data.replayed,false);assert.deepEqual(r.data.events,[]);
 assert.deepEqual(asBody(f),{...old,...change});assert.deepEqual({...f.sql.prepare("SELECT * FROM bo_order_state WHERE id=?").get(id)},{...beforeState,version:1});
 const replay=await f.admin(request);assert.equal(replay.status,200);assert.equal(replay.data.replayed,true);assert.equal((await view(f)).data.version,1);
 const recovered=await f.admin({type:'operation_recover',id:request.id});assert.equal(recovered.status,200);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM bo_admin_receipts WHERE id=?").get(request.id).n,1);
 assert.deepEqual(JSON.parse(f.sql.prepare("SELECT intent FROM bo_admin_receipts WHERE id=?").get(request.id).intent),request);
 assert.equal(invariants(f),locked);assert.equal(archive(f),oldArchive);
});
test('reject unauthenticated/nonowner, legacy old records, stale or changed-ID request and extra fields, preserving all rows',async t=>{
 const f=await withOrder(t),before=f.snapshot(),bad=contactCmd();
 assert.equal((await f.request('admin',bad)).status,401);assert.equal((await f.admin(bad,'synthetic-shopper')).status,403);
 for(const d of [{...change,township:'other'}, {...change,payment:'COD'}, {...change,total:1}, {...change,customer:' '}, {...change,address:'a'.repeat(401)}])assert.equal((await f.admin(contactCmd(0,12,d))).status,409);
 assert.equal((await f.admin({...bad,orderId:'SYN-HISTORY'})).status,409);assert.equal((await f.admin(contactCmd(9,13))).status,409);assert.equal(f.snapshot(),before);
 assert.equal((await f.admin(bad)).status,200);const committed=f.snapshot();
 assert.equal((await f.admin({...bad,details:{...change,address:'Another synthetic address'}})).status,409);
 assert.equal((await f.admin(contactCmd(0,14))).status,409);assert.equal(f.snapshot(),committed);
});
test('packed order contact amend allowed; dispatched order contact amendment denied, no stock, price, payment or address-tariff mutation',async t=>{
 const f=await withOrder(t),locked=invariants(f);
 assert.equal((await f.admin({type:'pack',id:op(40),orderId:id,expectedVersion:0})).status,200);assert.equal((await f.admin(contactCmd(1,41))).status,200);assert.equal((await view(f)).data.orderStatus,'packed');
 const dispatch=await f.admin({type:'order_status',id:op(42),orderId:id,expectedVersion:2,status:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',details:{busLineName:'Synthetic carrier',stationPhone:'',stationAddress:'',voucherNo:'SYNTHETIC',cancelRemark:''}});assert.equal(dispatch.status,200,JSON.stringify(dispatch.data));
 const before=f.snapshot();assert.equal((await f.admin(contactCmd(3,43,{...change,address:'Another synthetic address'}))).status,409);assert.equal(f.snapshot(),before);assert.equal(invariants(f),locked);
});
class El{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';this.value='';this.style={};this.options=[];this.hidden=false;}
 append(e){this.children.push(e);}replaceChildren(){this.children=[];}
 querySelectorAll(){return [];} remove(){}after(){}
 setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}
}
function fakeUi({confirm=()=>true,mode='ok',status='pending'}={}){
 const map=new Map(),nodes=new Map(),calls=[],opened=[];
 const doc={getElementById:id=>{if(!nodes.has(id))nodes.set(id,new El('div'));return nodes.get(id);},createElement:t=>new El(t),head:new El('head'),body:{classList:{remove(){}}}};
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const target={location:{origin:BUSINESS_ORIGIN}};
 let existing={id,customer:'Synthetic Before',phone:'09200000000',address:'Synthetic address',township:'Yangon',deliveryService:'Synthetic Deli',payment:'COD',paymentState:'collect_on_delivery',plainCodVerified:true,total:33000,deliveryFee:3000,items:[{id:'P1',name:'Synthetic',qty:2,price:15000}],status:'Pending'},version=0;
 const ui=installAdminOrderUi({target,doc,storage,locks:{request:async(_key,fn)=>fn()},getIdToken:async()=>owner,openModal:t=>opened.push(t),onNotice:()=>{},confirm,transport:async(_url,opts)=>{
 const c=JSON.parse(opts.body);calls.push(c);
 if(c.type==='order_detail_view')return Response.json({ok:true,version,orderStatus:status,order:existing});
 if(c.type==='edit_order_contact'){
  if(mode==='lost')throw Error('synthetic lost response');
  if(mode==='reject')return Response.json({ok:false,code:'order_changed'},{status:409});
  existing={...existing,...c.details};version++;
  return Response.json({ok:true,id:c.id,orderId:c.orderId,version,orderStatus:status,events:[]});
 }
 if(c.type==='operation_recover')return Response.json({ok:false,code:'operation_not_found'},{status:404});
 throw Error('Unexpected transport '+c.type);
 }});
 return {doc,ui,target,opened,calls,map};
}
test('actual installed contact-only UI uses existing modal and command without any item/product request; confirmation cancelled no write; journal only opaque',async()=>{
 let approve=false;const f=fakeUi({confirm:()=>approve});
 assert.equal((await f.ui.editContact(id)).ok,true);assert.equal(f.opened.at(-1),'orderEditModal');assert.equal(f.doc.getElementById('editOrderItemSection').hidden,true);
 assert.match(f.doc.getElementById('editOrderContactContext').textContent,/Yangon.*Synthetic Deli/);
 assert.equal(f.calls.some(c=>c.type==='product_view'),false);
 // Physical input edit to a shipping name only; other fields retain existing values.
 f.doc.getElementById('editOrderCustName').value=change.customer;
 assert.equal((await f.target.saveOrderEdits()).ok,false);assert.equal(f.map.size,0);assert.equal(f.calls.filter(c=>c.type==='edit_order_contact').length,0);
 approve=true;const saved=await f.target.saveOrderEdits();assert.equal(saved.ok,true,JSON.stringify(saved));const cmd=f.calls.find(c=>c.type==='edit_order_contact');
 assert.deepEqual(Object.keys(cmd).sort(),['details','expectedVersion','id','orderId','type']);assert.deepEqual(cmd.details,{customer:change.customer,phone:'09200000000',address:'Synthetic address'});assert.equal(f.map.size,0);assert.equal(f.opened.at(-1),'adminOrderDetailModal');
});
test('actual UI does not offer stale dispatch edits; definitive stale response clears only confirmed absent receipt, unknown response retains opaque journal',async()=>{
 const unavailable=fakeUi({status:'dispatched'});assert.equal((await unavailable.ui.editContact(id)).ok,false);assert.equal(unavailable.opened.length,0);
 for(const mode of ['reject','lost']){const f=fakeUi({mode});assert.equal((await f.ui.editContact(id)).ok,true);f.doc.getElementById('editOrderCustName').value=change.customer;assert.equal((await f.target.saveOrderEdits()).ok,false);
 assert.equal(f.map.size,mode==='lost'?1:0);if(mode==='lost')assert.doesNotMatch([...f.map.values()].join(''),/Synthetic|09200000000/);else assert.ok(f.calls.some(c=>c.type==='operation_recover'));
 }
});
test('direct list contact button binds active new order, host callback and contact-mode-only section; archive never receives contact callback',async()=>{
 const [history,admin,html]=await Promise.all(['../client/existing-history-ui.mjs','../original/admin-runtime.mjs','../admin/index.html'].map(p=>readFile(new URL(p,import.meta.url),'utf8')));
 assert.match(history,/if\(r\.historical\)action\(actions,[^\n]+else if\(onNewOrder\)[^\n]+onEditContact&&\['pending','packed'\]\.includes/);
 assert.match(admin,/onEditContact:id=>admin\.editContact\(id\)/);assert.match(html,/id="editOrderItemSection"/);assert.match(html,/id="editOrderContactContext"/);
});

test('owner adds, preserves, replaces, clears optional phone2; current order changes only and prior shopper voucher stays immutable',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const cookie=await f.guest();
 const initial='09200000002',edited='09200000003',command={...f.command,contact:{...f.command.contact,phone2:initial}};
 assert.equal((await f.request('checkout',command,{cookie})).status,200);
 const locked=invariants(f),oldArchive=archive(f),before=f.snapshot();
 for(const bad of [null,42,'123','09200000001','09200000003\n']){
  assert.equal((await f.admin(contactCmd(0,65,{...change,phone2:bad}))).status,409);
 }
 assert.equal(f.snapshot(),before);
 assert.equal((await f.admin(contactCmd(0,67,change))).status,200); // old client omits phone2
 assert.equal((await view(f)).data.order.phone2,initial);
 assert.equal((await f.admin(contactCmd(1,68,{...change,phone:initial}))).status,409); // cannot make prior secondary equal to new primary
 const c=contactCmd(1,69,{...change,phone2:edited});
 assert.equal((await f.admin(c)).status,200);assert.equal((await f.admin(c)).data.replayed,true);
 assert.equal((await f.admin({...c,details:{...c.details,phone2:initial}})).data.code,'request_id_reused');
 assert.equal((await view(f)).data.order.phone2,edited);assert.equal((await view(f)).data.order.deliveryNote,undefined);
 const recorded=(await f.request('receipt',{id},{cookie})).data.receipt;
 assert.equal(recorded.phone2,initial);assert.equal(recorded.phone,f.command.contact.phone);
 assert.equal((await f.admin(contactCmd(2,70,{...change,phone2:''}))).status,200);
 assert.equal((await view(f)).data.order.phone2,undefined);assert.equal(asBody(f).deliveryNote,undefined);
 assert.equal(invariants(f),locked);assert.equal(archive(f),oldArchive);
 const {variantTopologyCompactDiagnostics}=await import('../server/business/variant-topology.mjs');
 const parts=variantTopologyCompactDiagnostics({productId:'P1',expectedSKU:'S1',expectedMetadataVersion:0,expectedStockVersion:1});
 // Retired historical rows are unchanged; tagged current order, original receipt and
 // every admin plan remain a recognized scalar shape in the original installed SQL.
 for(const q of parts.filter(x=>['order_body_shape','original_receipt_shape','admin_order_body_shape'].includes(x.category)))assert.equal(f.sql.prepare(q.sql).get(...q.params).pass,1,q.category+': '+q.part);
});
test('existing untagged deliveryNote collision refuses overwrite and clear; audit preserves unrelated note',async t=>{
 const f=await withOrder(t),locked=invariants(f);
 f.sql.prepare("UPDATE bo_orders SET body=json_set(body,'$.deliveryNote','SYNTHETIC delivery note') WHERE id=?").run(id);
 const before=f.snapshot();
 for(const value of ['09200000003',''])assert.equal((await f.admin(contactCmd(0,75,{...change,phone2:value}))).data.code,'secondary_phone_note_conflict');
 assert.equal(f.snapshot(),before);
 assert.equal((await f.admin(contactCmd(0,76,change))).status,200);assert.equal(asBody(f).deliveryNote,'SYNTHETIC delivery note');
 assert.equal((await view(f)).data.order.phone2,undefined);assert.equal(invariants(f),locked);
});
test('owner contact modal clear and save uses separate optional field and no replacement of primary',async()=>{
 const f=fakeUi();assert.equal((await f.ui.editContact(id)).ok,true);
 f.doc.getElementById('editOrderCustPhone2').value='123';assert.equal((await f.target.saveOrderEdits()).ok,false);assert.equal(f.calls.some(c=>c.type==='edit_order_contact'),false);
 f.doc.getElementById('editOrderCustPhone2').value='09200000003';assert.equal((await f.target.saveOrderEdits()).ok,true);
 const edit=f.calls.find(c=>c.type==='edit_order_contact');assert.equal(edit.details.phone,'09200000000');assert.equal(edit.details.phone2,'09200000003');
 assert.equal((await f.ui.editContact(id)).ok,true);assert.equal(f.doc.getElementById('editOrderCustPhone2').value,'09200000003');
 f.doc.getElementById('editOrderCustPhone2').value='';assert.equal((await f.target.saveOrderEdits()).ok,true);
 assert.equal(f.calls.filter(c=>c.type==='edit_order_contact').at(-1).details.phone2,'');
});
