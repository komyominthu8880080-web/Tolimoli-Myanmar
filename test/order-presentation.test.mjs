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
import {orderPresentationSchema,orderPresentationSchemaReady,ensureOrderPresentation,readOrderPresentation,allocateOrderPublicIdSQL,backfillOrderPublicIdsSQL} from '../server/business/order-presentation.mjs';
import {orderPresentationSchemaDigest,orderPresentationInstallDigest} from '../server/business/order-presentation-install.mjs';
import {decodeTelegramRuntimeMode} from '../server/business/telegram-runtime-mode.mjs';
import {telegramAutoDispatchEnabled} from '../server/business/business-telegram.mjs';
import {telegramConfig} from '../server/business/telegram-provider-identity.mjs';
globalThis.fetch=async()=>{throw Error('TEST_REAL_NETWORK_DENIED')};
const id='ORD-20261231-1234567890abcdef',id2='ORD-20261231-1234567890abcdee',id3='ORD-20261231-1234567890abcded',sha='c'.repeat(64),owner='synthetic-owner-only',now=Date.parse('2026-12-31T05:00:00Z'),op=n=>'OP-'+String(n).padStart(32,'0');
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
 let race=null,loseControl=false,loseTracking=false,failAlias=false,failInstall=false,loseInstall=false,currentTime=now;
 function stmt(q,a=[]){return {q,a,bind:(...args)=>stmt(q,args),first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{
  if(race&&q.startsWith('INSERT INTO bo_receipts')){const f=race;race=null;await f();}
  if(failAlias&&q===allocateOrderPublicIdSQL)throw Error('synthetic alias fault');
  const r=sql.prepare(q).run(...a);
  if(loseTracking&&q.startsWith('INSERT INTO bo_admin_receipts')){loseTracking=false;throw Error('synthetic lost tracking response')}
  if(loseControl&&q.startsWith('INSERT INTO bo_checkout_emergency_v1_ops')){loseControl=false;throw Error('synthetic lost response')}
  return {success:true,meta:{changes:Number(r.changes)}}}}}
 const db={prepare:stmt,batch:async qs=>{sql.exec('BEGIN IMMEDIATE');try{const r=qs.map(x=>{if(failInstall&&x.q===backfillOrderPublicIdsSQL)throw Error('synthetic fault');return {success:true,results:sql.prepare(x.q).all(...x.a)}});sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 const install=()=>db.batch([...emergencySchema,emergencyInitialInsert].map(q=>db.prepare(q)));
 const ex=['bo_documents','bo_stock','bo_orders','bo_order_state','bo_receipts','bo_movements','bo_admin_receipts','bo_admin_movements','bo_stock_recount_confirmed','bo_stock_opening_mode','bo_opening_receipt','bo_opening_movements','bo_release_gate'];
 const snapshot=()=>JSON.stringify(ex.map(name=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const stock=()=>sql.prepare("SELECT qty FROM bo_stock WHERE product_id='P1'").get().qty;
 const saved=()=>sql.prepare('SELECT count(*) n FROM bo_receipts').get().n;
 const ops=()=>sql.prepare('SELECT count(*) n FROM bo_checkout_emergency_v1_ops').get().n;
 const command={id,cart:[{id:'P1',color:'',qty:2}],pricing:{shipping:{carrierId:'carrier1',township:'Yangon'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},contact:{customer:'TEST receiver',phone:'09200000000',address:'TEST only',specialNote:''},expectedTotal:33000};
 const env={BUSINESS_UI_READY:'1',APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:db};
 const bearer=sub=>'Bearer e30.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'password'},sub,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:Math.floor(now/1000),auth_time:Math.floor(now/1000),exp:Math.floor(now/1000)+3600})).toString('base64url')+'.dGVzdA';
 const transport=async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,emailVerified:true}]})};
 const raw=(route,c,extra={})=>businessHttp({request:new Request(BUSINESS_ORIGIN+'/api/business/'+route,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'sec-fetch-site':'same-origin','content-type':'application/json',...extra},body:JSON.stringify(c)}),env},{transport,clock:()=>currentTime});
 const request=async(route,c,extra={})=>{if(route==='checkout'){const r=await raw('identity',{},extra);if(r.status===200)extra={...extra,'x-tlm-checkout-binding':(await r.json()).binding};}const r=await raw(route,c,extra);return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')}};
 const admin=(c,sub=owner)=>request('admin',c,{authorization:bearer(sub)});
 const control=(paused,v,i=1,extra={})=>admin({type:'checkout_emergency_set',id:op(i),expectedVersion:v,paused,confirm:true,...extra});
 const count=()=>admin({type:'count',id:op(1000),rows:[{productId:'P1',variantKey:'',counted:10,expectedVersion:1}]});
 const activate=()=>admin({type:'stock_recount_activate',confirmAllCounts:true});
 const guest=async()=>{const r=await request('guest',{});assert.equal(r.status,200,JSON.stringify(r.data));return r.cookie.split(';')[0]};
 const open=async()=>{await install();assert.equal((await count()).status,200);const a=await activate();assert.equal(a.status,200);assert.equal(a.data.checkoutEnabled,false);assert.equal((await control(false,0,1)).data.checkoutEnabled,true)};
 return {sql,db,env,install,snapshot,stock,saved,ops,command,request,admin,control,count,activate,guest,open,bearer,lose:()=>{loseControl=true},race:fn=>{race=fn},setTime:n=>{currentTime=n;},failAlias:v=>{failAlias=v},loseTracking:()=>{loseTracking=true},failInstall:v=>{failInstall=v}};
}
const installStatus={type:'order_presentation_install_status'};
async function packet(f,expected=f.saved(),over={}){
 const p={ownerUid:owner,sourceSha:sha,reviewedCommit:'a'.repeat(40),backupSha:'b'.repeat(64),bookmarkSha:'d'.repeat(64),day:new Date(now).toISOString().slice(0,10),schemaSha:await orderPresentationSchemaDigest(),expectedReceipts:expected,...over};
 const approvalDigest=await orderPresentationInstallDigest(p);
 f.env.BUSINESS_TELEGRAM_MODE=JSON.stringify({mode:'existing-live-bots-order-auto',orderPresentationInstallPolicy:{installPacket:p,installDigest:approvalDigest}});
 return {type:'order_presentation_install',approvalDigest,confirmInstall:true};
}
async function setup(t,withInstall=false){const f=fixture();t.after(()=>f.sql.close());f.sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('ORD-20261231-0001',JSON.stringify({id:'ORD-20261231-0001',status:'Settled',total:1}));await f.open();const cookie=await f.guest();if(withInstall){const x=await f.admin(await packet(f));assert.equal(x.status,200,JSON.stringify(x));}return {f,cookie};}
const buy=(f,cookie,which=id)=>f.request('checkout',{...f.command,id:which},{cookie});
const aliasRows=f=>f.sql.prepare('SELECT * FROM bo_order_public_id_v1 ORDER BY day,seq').all().map(r=>({...r}));
const core=f=>JSON.stringify(['bo_documents','bo_stock','bo_receipts','bo_movements','bo_orders','bo_order_state','bo_admin_movements','bo_order_demand_override','bo_payment_evidence','bo_opening_receipt','bo_opening_movements','bo_provider_outbox'].map(n=>[n,f.sql.prepare('SELECT * FROM '+n+' ORDER BY 1').all()]));
const track=(idn=200,version=0,number='D2026-1234',orderId=id)=>({type:'edit_order_tracking',id:op(idn),orderId,expectedTrackingVersion:version,trackingNumber:number,confirm:true});

test('missing migration cannot stop checkout, recover, receipt, or admin detail; no automatic backfill',async t=>{
 const {f,cookie}=await setup(t);assert.equal(await orderPresentationSchemaReady(f.db),false);
 const bought=await buy(f,cookie);assert.equal(bought.status,200,JSON.stringify(bought));assert.equal(bought.data.orderId,id);assert.equal(bought.data.displayId,id);assert.equal(f.stock(),8);
 const rec=await f.request('recover',{id},{cookie});assert.equal(rec.data.displayId,id);const receipt=await f.request('receipt',{id},{cookie});assert.equal(receipt.data.receipt.displayId,id);
 const d=await f.admin({type:'order_detail_view',orderId:id});assert.equal(d.data.trackingReady,false);assert.equal(d.data.trackingVersion,null);
 assert.equal((await f.admin(track())).status,409);assert.equal((await f.admin(installStatus)).status,403);assert.equal((await f.admin({type:'order_presentation_install',approvalDigest:'0'.repeat(64),confirmInstall:true})).status,403);
 assert.equal(f.saved(),1);assert.equal(await orderPresentationSchemaReady(f.db),false);
});
test('explicit guarded atomic installer backfills only fresh committed orders, skips historical alias, preserves all core data',async t=>{
 const {f,cookie}=await setup(t);assert.equal((await buy(f,cookie,id)).status,200);assert.equal((await buy(f,cookie,id2)).status,200);
 const before=core(f),allBefore=f.snapshot(),command=await packet(f);
 assert.equal((await f.admin(command,'synthetic-shopper')).status,403);assert.equal((await f.admin({...command,confirmInstall:false})).status,400);assert.equal((await f.admin({...command,approvalDigest:'0'.repeat(64)})).status,400);assert.equal(await orderPresentationSchemaReady(f.db),false);
 const offer=await f.admin(installStatus);assert.equal(offer.data.expectedReceipts,2);
 const result=await f.admin(command);assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.data.aliases,2);assert.equal(result.data.missing,0);assert.equal(await orderPresentationSchemaReady(f.db),true);
 assert.deepEqual(aliasRows(f).map(r=>[r.order_id,r.display_id]),[[id2,'ORD-20261231-0002'],[id,'ORD-20261231-0003']]);assert.equal(core(f),before);assert.equal(f.snapshot(),allBefore);
 const repeated=await f.admin(command);assert.equal(repeated.data.alreadyInstalled,true);assert.equal(core(f),before);assert.equal(aliasRows(f).length,2);
 assert.throws(()=>f.sql.exec('UPDATE bo_order_public_id_v1 SET seq=10'));assert.throws(()=>f.sql.exec('DELETE FROM bo_order_public_id_v1'));assert.throws(()=>f.sql.exec("INSERT OR REPLACE INTO bo_order_public_id_v1 SELECT order_id,day,99,'ORD-'||day||'-0099' FROM bo_order_public_id_v1 WHERE order_id='"+id+"'"));
});
test('install count change, injected D1 batch error, expired manifest leave optional schema absent and sales working',async t=>{
 const {f,cookie}=await setup(t);const command=await packet(f,0);assert.equal((await buy(f,cookie)).status,200);
 assert.equal((await f.admin(command)).status,409);assert.equal(await orderPresentationSchemaReady(f.db),false);
 const valid=await packet(f);f.failInstall(true);assert.equal((await f.admin(valid)).status,409);assert.equal(await orderPresentationSchemaReady(f.db),false);assert.equal(f.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name GLOB 'bo_order_*_v1*'").get().n,0);
 f.failInstall(false);const expired=await packet(f,1,{day:'2026-12-30'});assert.equal((await f.admin(expired)).status,403);
 assert.equal((await buy(f,cookie,id2)).status,200);assert.equal(f.saved(),2);assert.equal(f.stock(),6);
});
test('concurrent distinct receipts get unique aliases; replay same receipt stable, original canonical id not replaced',async t=>{
 const {f,cookie}=await setup(t,true);
 const out=await Promise.all([buy(f,cookie,id),buy(f,cookie,id2)]);assert.deepEqual(out.map(x=>x.status),[200,200]);
 assert.equal(new Set(out.map(x=>x.data.displayId)).size,2);assert.deepEqual(out.map(x=>x.data.displayId).sort(),['ORD-20261231-0002','ORD-20261231-0003']);
 const first=out[0].data.displayId,repeat=await buy(f,cookie,id);assert.equal(repeat.data.replayed,true);assert.equal(repeat.data.displayId,first);assert.equal(f.stock(),6);assert.equal(f.saved(),2);assert.equal(aliasRows(f).length,2);
 const a=await Promise.all([ensureOrderPresentation(f.db,id),ensureOrderPresentation(f.db,id)]);assert.deepEqual(a.map(x=>x.displayId),[first,first]);
 assert.equal((await f.request('recover',{id:first},{cookie})).status,400);assert.equal((await f.request('checkout',{...f.command,id:first},{cookie})).status,400);assert.equal(f.saved(),2);
});
test('authenticated short receipt lookup cannot disclose another guest, guessed or archived order; canonical/short same voucher',async t=>{
 const {f,cookie}=await setup(t,true),other=await f.guest(),bought=await buy(f,cookie),alias=bought.data.displayId;
 assert.equal(alias,'ORD-20261231-0002');
 const full=await f.request('receipt',{id},{cookie}),short=await f.request('receipt',{id:alias},{cookie});assert.equal(short.status,200);assert.deepEqual(short.data.receipt,full.data.receipt);assert.equal(short.data.receipt.orderId,id);
 for(const q of [{id:alias},{id},{id:'ORD-20261231-0999'},{id:'ORD-20261231-0001'}]){const missing=await f.request('receipt',q,{cookie:other});assert.equal(missing.status,404);assert.deepEqual(missing.data,{ok:false,code:'order_not_found'});}
 assert.equal((await f.request('receipt',{id:alias})).status,401);assert.equal((await f.request('receipt',{id:alias},{authorization:f.bearer(owner)})).status,403);
});
test('alias allocator failure and missing trigger do not stop a real checkout; same canonical recover can restore alias without stock replay',async t=>{
 const {f,cookie}=await setup(t,true);f.failAlias(true);const x=await buy(f,cookie);assert.equal(x.status,200,JSON.stringify(x));assert.equal(x.data.displayId,id);assert.equal(f.saved(),1);assert.equal(f.stock(),8);
 f.failAlias(false);const r=await f.request('recover',{id},{cookie});assert.equal(r.data.displayId,'ORD-20261231-0002');assert.equal(f.saved(),1);assert.equal(f.stock(),8);
 f.sql.exec('DROP TRIGGER bo_order_public_id_v1_no_update');const y=await buy(f,cookie,id2);assert.equal(y.status,200);assert.equal(y.data.displayId,id2);assert.equal(f.saved(),2);assert.equal(f.stock(),6);
 assert.equal((await f.admin(track())).status,409);assert.equal((await f.request('receipt',{id:r.data.displayId},{cookie})).status,404);assert.equal((await f.request('receipt',{id},{cookie})).status,200);
});
test('owner confirmed tracking with independent version, exact replay and lost acknowledgement recovery; no order, ledger or finance mutation',async t=>{
 const {f,cookie}=await setup(t,true),bought=await buy(f,cookie),before=core(f),alias=bought.data.displayId,c=track();
 assert.equal((await f.admin(c,'synthetic-shopper')).status,403);assert.equal((await f.admin({...c,confirm:false})).status,409);assert.equal((await f.admin({...c,trackingNumber:'<script>'})).status,409);assert.equal((await f.admin({...c,orderId:'ORD-20261231-0001'})).status,409);assert.equal(core(f),before);
 f.loseTracking();const r=await f.admin(c);assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.data.trackingVersion,1);assert.equal(r.data.trackingNumber,c.trackingNumber);assert.equal(r.data.replayed,true);assert.deepEqual(r.data.events,[]);assert.equal(r.data.displayId,alias);
 const replay=await f.admin(c);assert.equal(replay.data.replayed,true);assert.equal((await f.admin({type:'operation_recover',id:c.id})).data.trackingVersion,1);assert.equal((await f.admin({...c,trackingNumber:'CHANGED'})).status,409);assert.equal((await f.admin(track(201,0,'STALE'))).status,409);
 const d=await f.admin({type:'order_detail_view',orderId:id});assert.equal(d.data.version,0);assert.equal(d.data.trackingVersion,1);assert.equal(d.data.trackingNumber,c.trackingNumber);assert.equal(d.data.displayId,alias);
 const list=await f.admin({type:'sales_report_rows',after:''});const row=list.data.rows.find(r=>r.orderId===id),old=list.data.rows.find(r=>r.orderId==='ORD-20261231-0001');assert.equal(row.displayId,alias);assert.equal(row.trackingNumber,c.trackingNumber);assert.equal(old.trackingReady,false);assert.equal(old.displayId,'ORD-20261231-0001');
 const shopper=await f.request('receipt',{id:alias},{cookie});assert.equal(shopper.data.receipt.trackingNumber,c.trackingNumber);
 const out=await Promise.all([f.admin(track(202,1,'ONE')),f.admin(track(203,1,'TWO'))]);assert.equal(out.filter(x=>x.status===200).length,1);
 const cleared=await f.admin(track(204,2,''));assert.equal(cleared.status,200);assert.equal((await f.admin({type:'order_detail_view',orderId:id})).data.trackingNumber,'');
 assert.equal(core(f),before);assert.throws(()=>f.sql.exec("UPDATE bo_order_tracking_v1 SET tracking_number='FORGED'"));assert.throws(()=>f.sql.exec('DELETE FROM bo_order_tracking_v1'));
});
test('Myanmar midnight day derived from actual verified receipt timestamp, ignores client supplied date',async t=>{
 const {f,cookie}=await setup(t,true);
 f.setTime(Date.parse('2026-12-31T17:29:59Z'));const before=await buy(f,cookie,id);assert.equal(before.status,200);assert.equal(before.data.displayId,'ORD-20261231-0002');
 f.setTime(Date.parse('2026-12-31T17:30:01Z'));const after=await buy(f,cookie,id2);assert.equal(after.status,200);assert.equal(after.data.displayId,'ORD-20270101-0001');assert.equal(after.data.orderId,id2);
});

test('temporary installer envelope reuses one existing mode variable; only exact pinned minimal private order mode is preserved',async t=>{
 const {f}=await setup(t);await packet(f);
 const env={...f.env,ORDER_BOT_TOKEN:'12345:'+('a'.repeat(30)),ORDER_CHAT_ID:'555555555',BUSINESS_ORDER_DESTINATION_TYPE:'private',BUSINESS_ORDER_BOT_USERNAME:'syntheticFixtureBot'};
 const decoded=decodeTelegramRuntimeMode(env.BUSINESS_TELEGRAM_MODE);
 assert.equal(decoded.mode,'existing-live-bots-order-auto');assert.ok(decoded.orderPresentationInstallPolicy);
 assert.deepEqual(telegramConfig(env,'order'),telegramConfig({...env,BUSINESS_TELEGRAM_MODE:'existing-live-bots-order-auto'},'order'));assert.equal(telegramAutoDispatchEnabled(env,'order'),true);assert.equal(telegramAutoDispatchEnabled({...env,BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'chat'),false);
 assert.equal(telegramAutoDispatchEnabled({...env,BUSINESS_ORDER_DESTINATION_TYPE:'group'},'order'),false);
 const data=JSON.parse(env.BUSINESS_TELEGRAM_MODE);
 for(const x of [{...data,mode:'live-owner-notifications'},{...data,extra:true},{...data,orderPresentationInstallPolicy:{...data.orderPresentationInstallPolicy,installDigest:'broken'}}]){
  const value=JSON.stringify(x);assert.equal(decodeTelegramRuntimeMode(value).mode,null);assert.equal(telegramConfig({...env,BUSINESS_TELEGRAM_MODE:value},'order'),null);assert.equal(telegramAutoDispatchEnabled({...env,BUSINESS_TELEGRAM_MODE:value,BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'order'),false);
 }
 f.env.BUSINESS_TELEGRAM_MODE='existing-live-bots-order-auto';assert.equal((await f.admin(installStatus)).status,403);assert.equal(await orderPresentationSchemaReady(f.db),false);
});

test('owner installer UI does not install on mount/status/cancel; explicit fresh digest confirmation and readback',async()=>{
 const {mountOrderPresentationInstallUi}=await import('../client/order-presentation-install-ui.mjs');
 const elems=[],root={ownerDocument:{createElement:tag=>({tag,setAttribute(){}})},append:e=>elems.push(e)};
 let allow=false,identity='synthetic owner',ready=true,wasInstalled=false,changed=false,notifications=[],calls=[];
 const offer={ok:true,schemaReady:false,approvalDigest:'a'.repeat(64),expectedReceipts:1},done={ok:true,schemaReady:true,aliases:1,missing:0};
 const ui=mountOrderPresentationInstallUi({root,getIdentity:()=>identity,isReady:()=>ready,locks:{request:async(_k,fn)=>fn()},confirm:()=>allow,onNotice:v=>notifications.push(v),send:async c=>{calls.push(c);if(c.type==='order_presentation_install_status')return wasInstalled?done:changed?{...offer,approvalDigest:'b'.repeat(64)}:offer;if(c.type==='order_presentation_install'){assert.equal(c.confirmInstall,true);assert.equal(c.approvalDigest,'a'.repeat(64));wasInstalled=true;return done;}throw Error('unexpected');}});
 const status=elems[2],install=elems[3];
 assert.equal(calls.length,0);assert.equal(install.hidden,true);ready=false;await status.onclick();assert.equal(calls.length,0);ready=true;await status.onclick();assert.equal(calls.length,1);assert.equal(install.hidden,false);
 await install.onclick();assert.equal(calls.length,1);allow=true;changed=true;await install.onclick();assert.equal(calls.length,2);assert.equal(wasInstalled,false);
 changed=false;await status.onclick();await install.onclick();assert.deepEqual(calls.filter(c=>c.type==='order_presentation_install'),[{type:'order_presentation_install',approvalDigest:offer.approvalDigest,confirmInstall:true}]);assert.equal(wasInstalled,true);assert.equal(install.hidden,true);assert.match(elems[1].textContent,/အဆင်သင့်/);
 ui.clear();identity=null;await status.onclick();assert.equal(install.hidden,true);assert.equal(calls.filter(c=>c.type==='order_presentation_install').length,1);
});

test('separate Admin host uses same actual owner-auth boundary, blocks customer routes, cross-site, guest, staff and arbitrary host',async t=>{
 const {f,cookie}=await setup(t,true);
 const {adminOriginEntry}=await import('../server/business/admin-origin-entry.mjs');
 const {ADMIN_ORIGIN}=await import('../client/admin-origin.mjs');
 const {onRequest}=await import('../functions/_middleware.js');
 const transport=async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,emailVerified:true}]})};
 const call=(path,command={},sub=owner,origin=ADMIN_ORIGIN,site='same-origin')=>adminOriginEntry({request:new Request(ADMIN_ORIGIN+path,{method:'POST',headers:{origin,'sec-fetch-site':site,'content-type':'application/json',...(sub?{authorization:f.bearer(sub)}:{cookie})},body:JSON.stringify(command)}),env:f.env},{transport,clock:()=>now});
 const snapshot=core(f);
 const ok=await call('/api/business/admin',{type:'dashboard_summary'});assert.equal(ok.status,200,await ok.clone().text());
 for(const sub of [null,'synthetic-shopper'])assert.ok([401,403,404].includes((await call('/api/business/admin',{type:'dashboard_summary'},sub)).status));
 for(const route of ['checkout','guest','quote','catalog','policy','receipt','recover','google-config','identity','browse','news'])assert.equal((await call('/api/business/'+route,{})).status,404,route);
 assert.equal((await call('/api/business/admin',{type:'dashboard_summary'},owner,BUSINESS_ORIGIN,'same-site')).status,404);
 assert.equal((await call('/api/business/admin',{type:'dashboard_summary'},owner,ADMIN_ORIGIN,'cross-site')).status,404);
 assert.equal((await call('/api/business/admin?x=1',{type:'dashboard_summary'})).status,404);
 assert.equal((await call('/api/business/notifications',{type:'order_status'},'synthetic-shopper')).status,403);
 const read=await call('/api/business/admin',{type:'inventory_view'});assert.equal(read.status,200);
 assert.equal(core(f),snapshot);
 let served=0;
 const asset=(host,path,env=f.env)=>onRequest({request:new Request(host+path),env,next(){served++;return new Response('TEST STATIC ASSET')}});
 assert.equal((await asset(ADMIN_ORIGIN,'/')).headers.get('location'),ADMIN_ORIGIN+'/admin/');
 for(const path of ['/admin/','/admin/manifest.webmanifest','/admin/sw.js','/client/admin-origin.mjs','/original/admin-runtime.mjs','/client/existing-admin-order-ui.mjs'])assert.equal((await asset(ADMIN_ORIGIN,path)).status,200,path);
 const before=served;
 for(const path of ['/index.html','/original/','/original/index.html','/original/runtime.mjs','/client/checkout-client.mjs','/manifest.json','/sw.js','/api/m810-daily'])assert.equal((await asset(ADMIN_ORIGIN,path)).status,404,path);
 assert.equal((await asset('https://admin.tolimolimyanmar.com.evil.invalid','/admin/')).status,404);
 assert.notEqual((await asset(ADMIN_ORIGIN,'/admin/',{...f.env,BUSINESS_UI_READY:'0'})).status,200);
 assert.equal(served,before);
 assert.equal((await asset(BUSINESS_ORIGIN,'/')).status,200);
 for(const path of ['/m810-print/','/m810-print/index.html','/js/m810-launch.js','/.well-known/assetlinks.json']){assert.equal((await asset(BUSINESS_ORIGIN,path)).status,200);assert.equal((await asset(ADMIN_ORIGIN,path)).status,404);}
});

test('native authenticated production route returns short ID and tracking through actual raster, with both phones and safe collection',async t=>{
 const {productionEntry}=await import('../server/business/production-entry.mjs');
 const {adminOriginEntry}=await import('../server/business/admin-origin-entry.mjs');
 const {ADMIN_ORIGIN}=await import('../client/admin-origin.mjs');
 const {sessionSchema}=await import('../server/m810/lib/m810-production-route.mjs');
 const {waybillFields,renderWaybillRaster}=await import('../server/m810/lib/m810-waybill-raster.mjs');
 const {createHash}=await import('node:crypto');
 const {f,cookie}=await setup(t,true);
 const bought=await f.request('checkout',{...f.command,contact:{...f.command.contact,phone2:'09200000002'}},{cookie});assert.equal(bought.status,200,JSON.stringify(bought));
 assert.equal((await f.admin(track(467,0,'TEST-TRACK-42'))).status,200);
 for(const q of sessionSchema)f.sql.exec(q);
 const device='a'.repeat(43);
 Object.assign(f.env,{M810_RELEASE_SCOPE:BUSINESS_SCOPE,M810_DAILY_ENABLED:'1',M810_DAILY_MODE:'standard-d1',M810_OWNER_UID:owner,M810_DAILY_DEVICE_SHA256:createHash('sha256').update(device).digest('hex'),M810_DAILY_LINK_KEY:'c'.repeat(64)});
 const transport=async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');const c=JSON.parse(Buffer.from(JSON.parse(r.body).idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:c.sub,emailVerified:true}]})};
 const call=async (path,method,headers={},body)=>productionEntry({request:new Request(BUSINESS_ORIGIN+path,{method,headers,body}),env:f.env},{transport,clock:()=>now});
 const web=(method,headers={},body,path='/api/m810-daily')=>adminOriginEntry({request:new Request(ADMIN_ORIGIN+path,{method,headers,body}),env:f.env},{transport,clock:()=>now});
 const pre=core(f),issue={'authorization':f.bearer(owner),origin:ADMIN_ORIGIN,'x-m810-action':'issue','sec-fetch-site':'same-origin'};
 assert.equal((await web('POST',{...issue,origin:BUSINESS_ORIGIN})).status,404);
 assert.equal((await web('POST',{...issue,'sec-fetch-site':'same-site'})).status,404);
 assert.equal((await web('POST',{...issue,authorization:f.bearer('synthetic-shopper')})).status,401);
 assert.equal((await web('POST',{...issue,authorization:''})).status,401);
 f.env.M810_DAILY_ENABLED='0';assert.equal((await web('POST',issue)).status,404);f.env.M810_DAILY_ENABLED='1';
 f.env.M810_DAILY_MODE='standard';assert.equal((await web('POST',issue)).status,404);f.env.M810_DAILY_MODE='standard-d1';
 assert.equal(core(f),pre);
 const control={...issue,'content-type':'application/json'};
 for(const invalid of ['','{ }','[]','{"x":1}','{} ']) assert.equal((await web('POST',control,invalid)).status,404);
 assert.equal((await web('POST',{...control,origin:'null'},'{}')).status,404);
 assert.equal((await web('POST',{...control,'sec-fetch-site':'cross-site'},'{}')).status,404);
 assert.equal((await web('POST',{...control,authorization:f.bearer('synthetic-shopper')},'{}')).status,401);
 const auth=await web('POST',control,'{}');
 assert.equal(auth.status,200);const browser=(await auth.json()).token;
 const pair=await web('POST',{origin:ADMIN_ORIGIN,'x-admin-token':browser,'x-m810-action':'pair','sec-fetch-site':'same-origin','content-type':'application/json'},'{}');
 assert.equal(pair.status,200);const {pairingCode}=await pair.json();
 assert.equal((await web('POST',{'content-type':'application/json'},JSON.stringify({pin:pairingCode}),'/api/admin-auth')).status,404);
 const native=await call('/api/admin-auth','POST',{'content-type':'application/json'},JSON.stringify({pin:pairingCode}));
 assert.equal(native.status,200);const nativeToken=(await native.json()).token;
 const prepare=await web('POST',{origin:ADMIN_ORIGIN,'x-admin-token':browser,'x-m810-action':'prepare','x-m810-order':id,'sec-fetch-site':'same-origin','content-type':'application/json'},'{}');
 assert.equal(prepare.status,200);const {ticket}=await prepare.json();
 const headers={'x-admin-token':nativeToken,'x-m810-action':'read','x-m810-device':device,'x-m810-ticket':ticket};
 assert.equal((await call('/api/m810-daily','GET',{...headers,'x-m810-device':'b'.repeat(43)})).status,404);
 assert.equal((await web('GET',headers)).status,404);
 const snapshot=core(f),response=await call('/api/m810-daily','GET',headers);
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 const {order}=await response.json();assert.equal(order.id,id);assert.equal(order.phone,'09200000000');assert.equal(order.phone2,'09200000002');
 const fields=Object.fromEntries(waybillFields(order));
 assert.equal(core(f),snapshot);assert.equal(fields['ကောက်ခံရန်'],'COD: 33,000 MMK');assert.equal(fields['ဖုန်း 2'],'09200000002');assert.equal(fields.Product,'Discreet Parcel');
 assert.equal(order.displayId,bought.data.displayId,'verified alias must reach native projection');
 assert.equal(order.trackingNumber,'TEST-TRACK-42');assert.equal(fields['Order ID'],bought.data.displayId);assert.equal(fields.Tracking,'TEST-TRACK-42');assert.match(fields.Date,/31-12-2026/);
 const ctx={txt:[],measureText:s=>({width:[...s].length*10}),fillRect(){},strokeRect(){},fillText(s){this.txt.push(s);}};
 await renderWaybillRaster(order,{widthDots:576},{fonts:{ready:Promise.resolve()},createElement(){return {getContext:()=>ctx}}});
 const text=ctx.txt.join(' ');for(const s of ['PS ONLINE SHOP',bought.data.displayId,'TEST-TRACK-42','09200000002','COD: 33,000 MMK'])assert.ok(text.includes(s),s);
 assert.doesNotMatch(JSON.stringify(order),/deliveryNote|items|paymentProof|specialNote/);
 // A compromised optional schema cannot disclose a stored alias or tracking.
 f.sql.exec('DROP TRIGGER bo_order_tracking_v1_no_delete');
 const fallback=await call('/api/m810-daily','GET',headers);assert.equal(fallback.status,200);
 const fallbackOrder=(await fallback.json()).order;assert.equal(fallbackOrder.displayId,undefined);assert.equal(fallbackOrder.trackingNumber,undefined);assert.equal(Object.fromEntries(waybillFields(fallbackOrder))['Order ID'],id);
 assert.equal(core(f),snapshot);
});
test('native prepaid gate slip distinguishes carrier freight from prepaid shop collection',async ()=>{
 const {readM810Candidate}=await import('../server/m810/lib/m810-d1-reader.mjs');
 const {waybillFields,renderWaybillRaster}=await import('../server/m810/lib/m810-waybill-raster.mjs');
 // Deliberately a synthetic bounded reader fixture, not a real payment or live order.
 const body={id,customer:'TEST receiver',phone:'09200000000',deliveryNote:'TLM-DELIVERY-PHONE2-V1:09200000002',address:'TEST only',township:'TEST unlisted',busGate:'TEST gate',deliveryService:'TEST bus gate',deliveryFee:2500,total:57500,payment:'WavePay',paymentState:'prepaid_verified',prepaidReceived:57500,serverVerifiedAt:now};
 const db={prepare(q){return {bind(){return this},first:async()=>({id,body:JSON.stringify(body),historical:0,current_status:'pending',current_received:'[]',legacy_state:null}),all:async()=>({results:[]})}}};
 const nativeActor={scope:BUSINESS_SCOPE,role:'owner',uid:owner,sessionVerified:true,deviceVerified:true};
 const r=await readM810Candidate({db,actor:nativeActor,orderId:id});assert.equal(r.ok,true,JSON.stringify(r));
 const fields=Object.fromEntries(waybillFields(r.order));
 assert.equal(fields['ကောက်ခံရန်'],'DO NOT COLLECT');assert.match(fields['ဂိတ်ခ'],/ကားတန်ဆာခ.*ကားဂိတ်တွင် သီးသန့်ပေးချေ/);
 assert.equal(fields['ဖုန်း 2'],'09200000002');assert.equal(fields['Order ID'],id);
 const ctx={txt:[],measureText:s=>({width:[...s].length*10}),fillRect(){},strokeRect(){},fillText(s){this.txt.push(s);}};
 await renderWaybillRaster(r.order,{widthDots:576},{fonts:{ready:Promise.resolve()},createElement(){return {getContext:()=>ctx}}});
 assert.match(ctx.txt.join(' '),/DO NOT COLLECT/);assert.match(ctx.txt.join(' '),/ကားတန်ဆာခ/);assert.doesNotMatch(ctx.txt.join(' '),/COD:|57,500/);
});

test('authoritative quote and checkout reject COD for category-only and flagged prepaid product without changing stock/order',async t=>{
 const {f,cookie}=await setup(t,true);
 for(const patch of [{isNonCod:true},{isNonCod:false,categories:['COD မရပစ္စည်းများ']}]) {
  f.sql.prepare("UPDATE bo_documents SET body=json_patch(body,?) WHERE kind='product' AND key='P1'").run(JSON.stringify(patch));
  const catalog=await f.request('catalog',{after:''});assert.equal(catalog.status,200);assert.equal(catalog.data.products.find(x=>x.id==='P1').isNonCod,true);
  const snapshot=core(f);for(const route of ['quote','checkout']){const denied=await f.request(route,f.command,{cookie});assert.equal(denied.data.code,'prepaid_required',JSON.stringify(denied));}
  assert.equal(core(f),snapshot);
 }
});
