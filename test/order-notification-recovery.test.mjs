import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import schema from '../server/business/schema.mjs';
import {boundarySchema} from '../server/business/business-http.mjs';
import {productionEntry} from '../server/business/production-entry.mjs';
import {emergencySchema,emergencyInitialInsert} from '../server/business/checkout-emergency.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
import {telegramAutoDispatchEnabled,dispatchCommittedNotification} from '../server/business/business-telegram.mjs';
import {mountOrderNotificationUi} from '../client/order-notification-ui.mjs';
import {FULL_PRIVATE_ORDER_MODE} from '../server/business/telegram-provider-identity.mjs';
import {fullOrderNotification} from '../server/business/order-notification-format.mjs';

// Hard deny real-network fallback. All traffic passes through fake provider,
// origin/routing and owner authentication still execute actual HTTP boundary.
globalThis.fetch=async()=>{throw Error('TEST_REAL_NETWORK_DENIED')};
const id='ORD-20261231-1234567890abcdef',id2='ORD-20261231-1234567890abcdee',sha='c'.repeat(64),owner='synthetic-owner-only',now=1798675200000,op=n=>'OP-'+String(n).padStart(32,'0');
const fakeToken='123456:'+'SYNTHETIC_ONLY_FAKE_TOKEN_000000';
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const docs=[['product','P1',{id:'P1',sku:'S1',name:'SYNTHETIC_PRODUCT_PRIVATE',price:55000,cost:8000,colors:[]}],['config','shop_delivery_config',{companies:[{id:'carrier1',name:'Fixture delivery',townDetails:[{name:'Kyaukpadaung',fee:6000,cod:true}]}]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_vip_config',{enabled:true}],['config','shop_member_config',{silverPct:2,goldPct:3,platinumPct:5,silverFreeDeli:false,goldFreeDeli:false,platinumFreeDeli:false,goldTarget:250000,goldOrders:5,platinumTarget:500000,platinumOrders:10,pointRedeemKs:10}],['config','foc_campaign_settings',{enabled:false,mode:'choice',minSpend:50000,tier2MinSpend:0}],['member','M1',{code:'M1',walletCredit:2000,points:300,totalSpent:250000,orderCount:5,manualTier:'Gold'}]];
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);for(const [k,key,b] of docs)sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(k,key,JSON.stringify(b));
 sql.prepare("INSERT INTO bo_stock VALUES('P1','',0,0)").run();
 sql.prepare('INSERT INTO bo_orders VALUES(?,?,1)').run('SYN-HISTORY',JSON.stringify({id:'SYN-HISTORY',items:[{id:'P1',sku:'S1',name:'Synthetic old',qty:1,price:15000}],payment:'COD',total:15000,status:'Pending'}));
 sql.prepare("INSERT INTO bo_release_gate VALUES(1,'frozen',?,1,1)").run(sha);sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)").run(owner,now-1);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now-1,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');sql.exec("UPDATE bo_release_gate SET phase='active'");
 let lose=false,providerMode='ok',hook=null;
 function stmt(q,a=[]){return {q,a,bind:(...args)=>stmt(q,args),first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{
  if(hook){const h=hook(q);if(h)await h;}
  const r=sql.prepare(q).run(...a);
  if(lose&&q.startsWith('INSERT INTO bo_receipts')){lose=false;throw Error('synthetic lost response')}
  return {success:true,meta:{changes:Number(r.changes)}}}}}
 const db={prepare:stmt,batch:async qs=>{sql.exec('BEGIN IMMEDIATE');try{const r=qs.map(x=>({success:true,results:sql.prepare(x.q).all(...x.a)}));sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 const install=()=>db.batch([...emergencySchema,emergencyInitialInsert].map(q=>db.prepare(q)));
 const ex=['bo_documents','bo_stock','bo_orders','bo_order_state','bo_receipts','bo_movements','bo_admin_receipts','bo_admin_movements','bo_stock_recount_confirmed','bo_stock_opening_mode','bo_opening_receipt','bo_opening_movements','bo_release_gate'];
 const snapshot=()=>JSON.stringify(ex.map(name=>[name,sql.prepare('SELECT * FROM '+name+' ORDER BY 1').all()]));
 const stock=()=>sql.prepare("SELECT qty FROM bo_stock WHERE product_id='P1'").get().qty;
 const saved=()=>sql.prepare('SELECT count(*) n FROM bo_receipts').get().n;
 const outbox=()=>sql.prepare('SELECT * FROM bo_provider_outbox ORDER BY event_id').all();
 const packet={id,cart:[{id:'P1',color:'',qty:1}],pricing:{shipping:{carrierId:'carrier1',township:'Kyaukpadaung'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},contact:{customer:'SYNTHETIC_PRIVATE_NAME',phone:'09200000000',address:'SYNTHETIC_PRIVATE_ADDRESS',specialNote:'SYNTHETIC_PRIVATE_NOTE'},expectedTotal:61000};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:db,BUSINESS_UI_READY:'1',BUSINESS_TELEGRAM_MODE:'existing-live-bots',BUSINESS_ORDER_DESTINATION_TYPE:'private',ORDER_BOT_TOKEN:fakeToken,ORDER_CHAT_ID:'555555555',BUSINESS_ORDER_BOT_USERNAME:'syntheticFixtureBot'};
 const bearer=sub=>'Bearer e30.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'password'},sub,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',iat:Math.floor(now/1000),auth_time:Math.floor(now/1000),exp:Math.floor(now/1000)+3600})).toString('base64url')+'.dGVzdA';
 const providerCalls=[],pending=[];
 const transport=async(u,r)=>{
  const url=new URL(u),c=JSON.parse(r.body);
  if(url.origin==='https://identitytoolkit.googleapis.com'){const claim=JSON.parse(Buffer.from(c.idToken.split('.')[1],'base64url'));return Response.json({users:[{localId:claim.sub,emailVerified:true}]});}
  assert.equal(url.origin,'https://api.telegram.org');assert.ok(url.pathname.startsWith('/bot'+fakeToken+'/'));assert.equal(r.redirect,'manual');
  const action=url.pathname.split('/').pop();providerCalls.push({action,body:c});
  if(action==='getMe'){
   if(providerMode==='preflight-fail'||providerMode==='first-fails'&&providerCalls.filter(x=>x.action==='getMe').length===1)return new Response('',{status:503});
   return Response.json({ok:true,result:{id:123456,is_bot:true,username:providerMode==='identity-mismatch'?'differentFixtureBot':'syntheticFixtureBot'}});
  }
  assert.equal(c.chat_id,env.ORDER_CHAT_ID);const chat={id:Number(c.chat_id),type:providerMode==='wrong-private-type'?'group':'private'};
  if(action==='getChat')return Response.json({ok:true,result:chat});
  assert.equal(action,'sendMessage');
  if(providerMode==='send-lost')throw Error('synthetic lost response');
  if(providerMode==='send-rate')return Response.json({ok:false,error_code:429,parameters:{retry_after:1}},{status:429});
  return Response.json({ok:true,result:{chat,message_id:789,text:c.text}});
 };
 const raw=(route,c,extra={})=>productionEntry({request:new Request(BUSINESS_ORIGIN+'/api/business/'+route,{method:'POST',headers:{origin:BUSINESS_ORIGIN,'sec-fetch-site':'same-origin','content-type':'application/json',...extra},body:JSON.stringify(c)}),env,waitUntil(p){pending.push(p)}},{transport,clock:()=>now});
 const request=async(route,c,extra={})=>{if(route==='checkout'){const r=await raw('identity',{},extra);if(r.status===200)extra={...extra,'x-tlm-checkout-binding':(await r.json()).binding};}const r=await raw(route,c,extra);return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')}};
 const admin=(c,sub=owner)=>request('admin',c,{authorization:bearer(sub)});
 const notification=(c,sub=owner)=>request('notifications',c,{authorization:bearer(sub)});
 const open=async()=>{await install();assert.equal((await admin({type:'count',id:op(1000),rows:[{productId:'P1',variantKey:'',counted:10,expectedVersion:1}]})).status,200);assert.equal((await admin({type:'stock_recount_activate',confirmAllCounts:true})).status,200);assert.equal((await admin({type:'checkout_emergency_set',id:op(1),expectedVersion:0,paused:false,confirm:true})).data.checkoutEnabled,true)};
 const guest=async()=>{const r=await request('guest',{});assert.equal(r.status,200,JSON.stringify(r.data));return {cookie:r.cookie.split(';')[0]}};
 const flush=async()=>{while(pending.length)await Promise.all(pending.splice(0));};
 const sends=()=>providerCalls.filter(x=>x.action==='sendMessage');
 return {sql,db,env,packet,request,notification,admin,open,guest,flush,stock,saved,outbox,snapshot,transport,providerCalls,sends,mode:m=>{providerMode=m},lose:()=>{lose=true},setHook:h=>{hook=h}};
}
const query={type:'order_status'},dispatch={type:'dispatch',kind:'order',id};
test('actual route with production-shaped opt-in off queues atomically but cannot auto-send; safe dashboard access owner only',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();
 assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.saved(),1);assert.equal(f.stock(),9);assert.equal(f.outbox().length,1);assert.equal(f.outbox()[0].status,'queued');assert.deepEqual(f.providerCalls,[]);
 assert.equal((await f.notification(query,'shopper-other')).status,403);assert.equal((await f.request('notifications',query,a)).status,403);assert.equal((await f.request('notifications',query)).status,401);
 const status=(await f.notification(query)).data;assert.equal(status.autoDispatchEnabled,false);assert.equal(status.orderConfigured,true);assert.equal(status.rows[0].id,id);assert.equal(status.rows[0].status,'queued');assert.equal(Object.hasOwn(status,'token'),false);
 const before=f.snapshot();const verify=await f.notification({type:'verify_order'});assert.equal(verify.data.diagnostic,'verified');assert.equal(verify.data.sent,false);assert.equal(f.sends().length,0);assert.equal(f.snapshot(),before);
});
test('order-only opt-in, real HTTP checkout, same-ID replay and recovery; no duplicate send, no unrelated chat flag',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';
 assert.equal(telegramAutoDispatchEnabled(f.env,'order'),true);assert.equal(telegramAutoDispatchEnabled(f.env,'chat'),false);assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_UI_READY:'0'},'order'),false);assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_ORDER_TELEGRAM_AUTODISPATCH:'0',BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'order'),false);assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_ORDER_TELEGRAM_AUTODISPATCH:'0',BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'chat'),true);
 f.lose();assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.stock(),9);assert.equal(f.saved(),1);assert.equal(f.outbox()[0].status,'sent');assert.equal(f.sends().length,1);
 assert.equal((await f.request('checkout',f.packet,a)).data.replayed,true);assert.equal((await f.request('recover',{id},a)).status,200);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.stock(),9);assert.equal(f.saved(),1);
 const text=f.sends()[0].body.text;assert.ok(text.includes(id));for(const sensitive of ['SYNTHETIC_PRIVATE','SYNTHETIC_PRODUCT','09200000000','61000','55000'])assert.equal(text.includes(sensitive),false);
});
test('binding-cap-compatible private order-auto mode: real checkout sends once, chat remains off, explicit OFF wins',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();f.env.BUSINESS_TELEGRAM_MODE='existing-live-bots-order-auto';
 assert.equal(telegramAutoDispatchEnabled(f.env,'order'),true);assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'chat'),false);
 for(const overrides of [{APP_ENV:'preview'},{BUSINESS_ORDER_DESTINATION_TYPE:'group'},{BUSINESS_UI_READY:'0'},{BUSINESS_ORDER_TELEGRAM_AUTODISPATCH:'0'},{ORDER_BOT_TOKEN:''}])assert.equal(telegramAutoDispatchEnabled({...f.env,...overrides},'order'),false);
 assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_TELEGRAM_MODE:'existing-live-bots'},'order'),false);
 const before=await f.notification(query);assert.equal(before.data.orderConfigured,true);assert.equal(before.data.autoDispatchEnabled,true);assert.equal((await f.notification({type:'verify_order'})).data.diagnostic,'verified');
 await f.request('checkout',f.packet,a);await f.flush();assert.equal(f.saved(),1);assert.equal(f.stock(),9);assert.equal(f.outbox()[0].status,'sent');assert.equal(f.sends().length,1);
 await f.request('recover',{id},a);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.stock(),9);
});
test('bounded pre-send verification and explicit owner retry preserve queue and ledger; one successful send',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';f.mode('preflight-fail');
 assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.outbox()[0].status,'queued');assert.equal(f.providerCalls.filter(x=>x.action==='getMe').length,2);assert.equal(f.sends().length,0);const before=f.snapshot();
 f.mode('ok');assert.equal((await f.notification(dispatch)).data.sent,true);assert.equal((await f.notification(dispatch)).data.replayed,true);assert.equal(f.sends().length,1);assert.equal(f.snapshot(),before);
});
test('single transient read retry then valid provider permits exactly one send',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();f.mode('first-fails');f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';await f.request('checkout',f.packet,a);await f.flush();assert.equal(f.providerCalls.filter(x=>x.action==='getMe').length,2);assert.equal(f.sends().length,1);assert.equal(f.outbox()[0].status,'sent');
});
test('unknown provider response or rejected send is uncertain; recovery/manual resend cannot duplicate',async t=>{
 for(const mode of ['send-lost','send-rate']){
  const f=fixture();try{await f.open();const a=await f.guest();f.mode(mode);f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';await f.request('checkout',f.packet,a);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.outbox()[0].status,'uncertain');const before=f.snapshot();f.mode('ok');assert.equal((await f.notification(dispatch)).status,409);await f.request('recover',{id},a);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.snapshot(),before);}finally{f.sql.close()}
 }
});
test('parallel owner and recovery attempts claim atomically and send at most once, claimed crash not resent',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();await f.request('checkout',f.packet,a);await f.flush();f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';const before=f.snapshot();
 const attempts=await Promise.all([f.notification(dispatch),f.notification(dispatch),f.request('recover',{id},a)]);await f.flush();assert.ok(attempts.some(x=>x.data.sent===true));assert.equal(f.sends().length,1);assert.equal(f.snapshot(),before);
 f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='0';await f.request('checkout',{...f.packet,id:id2},a);f.sql.prepare("UPDATE bo_provider_outbox SET status='claimed',claimed_at=? WHERE event_id=? AND status='queued'").run(now,id2);
 assert.equal((await f.notification({...dispatch,id:id2})).status,409);assert.equal(f.sends().length,1);assert.equal(f.outbox().find(r=>r.event_id===id2).status,'claimed');
});
test('pre-claim bot identity mismatch fails closed; wrong actor recovery, bad quote, or rolled back order never notify',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest(),b=await f.guest();f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';f.mode('identity-mismatch');
 assert.equal((await f.request('checkout',{...f.packet,expectedTotal:55000},a)).status,409);await f.flush();assert.equal(f.outbox().length,0);
 f.sql.exec("CREATE TRIGGER synthetic_checkout_fault AFTER INSERT ON bo_receipts BEGIN SELECT RAISE(ABORT,'synthetic_fault');END;");assert.notEqual((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.outbox().length,0);assert.equal(f.stock(),10);f.sql.exec('DROP TRIGGER synthetic_checkout_fault');
 assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.outbox()[0].status,'queued');assert.equal(f.sends().length,0);
 const prev=f.providerCalls.length;assert.equal((await f.request('recover',{id},b)).status,404);await f.flush();assert.equal(f.providerCalls.length,prev);assert.equal((await f.notification({type:'verify_order'})).data.diagnostic,'bot_identity_mismatch');
});
test('outbox immutability blocks second claim, sent reset and deletion; no schema migration',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();await f.request('checkout',f.packet,a);await f.notification(dispatch);
 assert.throws(()=>f.sql.exec("UPDATE bo_provider_outbox SET status='queued',claimed_at=NULL,provider_id=NULL"),/invalid_notification_transition/);assert.throws(()=>f.sql.exec('DELETE FROM bo_provider_outbox'),/immutable_notification_event/);assert.equal(f.sends().length,1);
});
test('missing provider config remains queued; Owner can inspect but no message sent',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();delete f.env.ORDER_BOT_TOKEN;f.env.BUSINESS_ORDER_TELEGRAM_AUTODISPATCH='1';await f.request('checkout',f.packet,a);await f.flush();
 assert.equal(f.outbox()[0].status,'queued');assert.equal((await f.notification(query)).data.orderConfigured,false);assert.equal((await f.notification(dispatch)).data.code,'live_telegram_not_configured');assert.equal(f.sends().length,0);
});
function dom(){
 const doc={createElement:tag=>({tag,children:[],style:{},dataset:{},setAttribute(){},append(e){this.children.push(e);},replaceChildren(){this.children=[];},querySelectorAll(t){return this.children.flatMap(e=>[...(e.tag===t?[e]:[]),...e.querySelectorAll(t)]);}})};
 const root=doc.createElement('section');root.ownerDocument=doc;return root;
}
test('actual mounted Admin notification control confirms one queued send only, disables uncertain and clears owner session',async()=>{
 const root=dom();let token='fake',approve=false,ready=true;let status='queued',calls=[];
 const reply=()=>({ok:true,rows:[{id,status,queued_at:now,claimed_at:status==='queued'?null:now,provider_id:status==='sent'?789:null},{id:id2,status:'uncertain',queued_at:now,claimed_at:now,provider_id:null}],orderConfigured:true,autoDispatchEnabled:false,hasMore:false});
 const ui=mountOrderNotificationUi({root,getIdToken:async()=>token,isReady:()=>ready,confirm:()=>approve,fetcher:async(url,init)=>{
  assert.equal(url,'/api/business/notifications');assert.equal(init.headers.Authorization,'Bearer fake');const c=JSON.parse(init.body);calls.push(c);if(c.type==='dispatch'){status='sent';return Response.json({ok:true,sent:true});}if(c.type==='verify_order')return Response.json({ok:true,diagnostic:'verified',sent:false});return Response.json(reply());
 }});
 await ui.refresh();assert.equal(root.hidden,false);const action=()=>root.querySelectorAll('button').filter(x=>x.textContent==='ဤအော်ဒါ အသိပေးချက် ပို့မည်');assert.equal(action().length,1);const before=calls.length;await action()[0].onclick();assert.equal(calls.length,before);approve=true;await action()[0].onclick();assert.equal(calls.filter(c=>c.type==='dispatch').length,1);assert.equal(action().length,0);
 ready=false;token=null;ui.clear();assert.equal(root.hidden,true);assert.equal(action().length,0);
});

test('actual bounded HTTP unknown-town fallback: only approved configured bus fee, prepaid proof pending; no double stock, receipt or ledger entry',async t=>{
 const {legacyAccounts}=await import('../server/business/public-payment-accounts.mjs');const f=fixture();t.after(()=>f.sql.close());await f.open();
 const bus={id:'fixturebus',name:'TEST ကားဂိတ်ချ Deli',fee:2500,isCod:false,townDetails:[{name:'Fixture existing bus town',fee:4000,cod:false}]};
 const config={companies:[{id:'carrier1',name:'Fixture delivery',townDetails:[{name:'Kyaukpadaung',fee:6000,cod:true}]},bus]};
 f.sql.prepare("UPDATE bo_documents SET body=?,version=version+1 WHERE kind='config' AND key='shop_delivery_config'").run(JSON.stringify(config));
 f.sql.prepare("INSERT INTO bo_documents VALUES('config','shop_delivery_stations',0,'{}')").run();
 f.sql.prepare("INSERT INTO bo_documents VALUES('config','shop_public_payment_accounts',0,?)").run(JSON.stringify({version:1,accounts:legacyAccounts}));
 const policy=await f.request('policy',{});assert.equal(policy.status,200,JSON.stringify(policy.data));
 const projected=policy.data.policy.companies;assert.equal(projected.filter(c=>Object.hasOwn(c,'fallbackFee')).length,1);assert.equal(projected.find(c=>c.id==='fixturebus').fallbackFee,2500);assert.equal(projected.find(c=>c.id==='fixturebus').fallbackPrepaidOnly,true);
 const g=await f.guest(),pricing={...f.packet.pricing,shipping:{carrierId:'fixturebus',township:'နမူနာမြို့သစ်',gate:{kind:'auto'}},payment:'KBZPay'};
 const packet={...f.packet,pricing,expectedTotal:57500};
 const proof={mime:'image/png',reference:'TEST-FIXTURE',data:Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]).toString('base64')};
 const q=await f.request('quote',packet,g);assert.equal(q.status,200,JSON.stringify(q.data));assert.equal(q.data.deliveryFee,2500);assert.equal(q.data.total,57500);
 const before=f.snapshot();
 for(const badPricing of [
  {...pricing,payment:'COD'},
  {...pricing,shipping:{carrierId:'carrier1',township:'နမူနာမြို့သစ်'}},
  {...pricing,shipping:{carrierId:'fixturebus',township:'Kyaukpadaung',gate:{kind:'auto'}}},
  {...pricing,shipping:{carrierId:'fixturebus',township:'Kyauk',gate:{kind:'auto'}}},
  {...pricing,shipping:{carrierId:'fixturebus',township:'နမူနာမြို့သစ်',gate:{kind:'auto'},fee:1}}
 ])assert.notEqual((await f.request('quote',{...packet,pricing:badPricing},g)).status,200);
 for(const bad of [
  {...packet,pricing:{...pricing,payment:'COD'}},
  {...packet,pricing:{...pricing,shipping:{carrierId:'carrier1',township:'နမူနာမြို့သစ်'}}},
  {...packet,pricing:{...pricing,shipping:{carrierId:'fixturebus',township:'Kyaukpadaung',gate:{kind:'auto'}}}},
  {...packet,pricing:{...pricing,shipping:{carrierId:'fixturebus',township:'Kyauk',gate:{kind:'auto'}}}},
  {...packet,pricing:{...pricing,shipping:{carrierId:'fixturebus',township:'နမူနာမြို့သစ်',gate:{kind:'auto'},fee:1}}},
  {...packet,expectedTotal:55000,proof},
  packet
 ]){const badRes=await f.request('checkout',bad,g);assert.notEqual(badRes.status,200,JSON.stringify(badRes.data));}
 assert.equal(f.snapshot(),before);assert.equal(f.stock(),10);assert.equal(f.saved(),0);assert.equal(f.outbox().length,0);
 const ok=await f.request('checkout',{...packet,proof},g);assert.equal(ok.status,200,JSON.stringify(ok.data));
 const read=await f.request('receipt',{id:packet.id},g);assert.equal(read.status,200);assert.equal(read.data.receipt.paymentState,'awaiting_verification');assert.equal(read.data.receipt.township,pricing.shipping.township);assert.equal(read.data.receipt.deliveryFee,2500);assert.match(read.data.receipt.busGate,/စာရင်းမပါသောမြို့/);
 const retry=await f.request('checkout',{...packet,proof},g);assert.equal(retry.data.replayed,true);
 await f.flush();assert.equal(f.stock(),9);assert.equal(f.saved(),1);assert.equal(f.outbox().length,1);assert.equal(f.outbox()[0].status,'queued');assert.equal(f.sends().length,0);
});

const fullEnv=f=>{f.env.BUSINESS_TELEGRAM_MODE=FULL_PRIVATE_ORDER_MODE};
test('full private opt-in actual HTTP: exact committed receipt fields, date MMT, one provider receipt; no proof/token/address outside sent message',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();fullEnv(f);
 assert.equal(telegramAutoDispatchEnabled(f.env,'order'),true);
 assert.equal(telegramAutoDispatchEnabled({...f.env,BUSINESS_TELEGRAM_AUTODISPATCH:'1'},'chat'),false);
 f.lose();assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.saved(),1);assert.equal(f.stock(),9);assert.equal(f.outbox()[0].status,'sent');assert.equal(f.sends().length,1);
 const body=f.sends()[0].body,raw=JSON.parse(f.sql.prepare('SELECT order_json FROM bo_receipts WHERE id=?').get(id).order_json);
 assert.equal(body.text,fullOrderNotification({canonicalId:id,displayId:id,atMs:now,order:raw}));
 for(const required of [id,'MMT','SYNTHETIC_PRIVATE_NAME','09200000000','SYNTHETIC_PRIVATE_ADDRESS','Kyaukpadaung','Fixture delivery','SYNTHETIC_PRODUCT_PRIVATE','SKU: S1','× 1','55,000 Ks','6,000 Ks','61,000 Ks','COD','SYNTHETIC_PRIVATE_NOTE'])assert.ok(body.text.includes(required),required);
 assert.deepEqual(body.link_preview_options,{is_disabled:true});assert.equal(Object.hasOwn(body,'parse_mode'),false);assert.equal(body.text.includes(fakeToken),false);
 const status=(await f.notification(query)).data;
 assert.equal(status.fullMode,true);assert.deepEqual(status.rows[0],{id,displayId:id,status:'sent',queued_at:now,claimed_at:now,provider_id:789,detailWarning:null});assert.doesNotMatch(JSON.stringify(status),/SYNTHETIC_PRIVATE|09200000000|SYNTHETIC_PRODUCT|TOKEN/);
 assert.equal((await f.request('recover',{id},a)).status,200);assert.equal((await f.notification(dispatch)).data.replayed,true);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.saved(),1);
});
test('private mode rejects wrong destination, provider private identity mismatch, shopper dispatch, caller-supplied details, and archived order IDs',async t=>{
 for(const override of [{BUSINESS_ORDER_DESTINATION_TYPE:'group'},{BUSINESS_ORDER_DESTINATION_TYPE:''},{APP_ENV:'preview'},{BUSINESS_UI_READY:'0'},{ORDER_BOT_TOKEN:''},{BUSINESS_ORDER_TELEGRAM_AUTODISPATCH:'0'}]){
  const f=fixture();try{fullEnv(f);Object.assign(f.env,override);assert.equal(telegramAutoDispatchEnabled(f.env,'order'),false);}finally{f.sql.close()}
 }
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();fullEnv(f);f.mode('wrong-private-type');
 assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();assert.equal(f.outbox()[0].status,'queued');assert.equal(f.sends().length,0);
 assert.equal((await f.request('notifications',dispatch,a)).status,403);
 assert.equal((await f.notification({...dispatch,text:'SYNTHETIC FORGED'})).status,400);
 assert.equal((await f.notification({...dispatch,chat_id:'99999'})).status,400);
 assert.equal((await f.notification({...dispatch,id:id2})).status,404);
 assert.equal(f.sends().length,0);
 f.env.BUSINESS_ORDER_DESTINATION_TYPE='group';const status=await f.notification(query);assert.equal(status.data.fullMode,true);assert.equal(status.data.orderConfigured,false);assert.equal(status.data.autoDispatchEnabled,false);assert.equal((await f.notification(dispatch)).data.code,'live_telegram_not_configured');assert.equal(f.sends().length,0);
});
test('legacy private minimal previously sent provider receipt is never re-sent after full mode selection',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();f.env.BUSINESS_TELEGRAM_MODE='existing-live-bots-order-auto';
 await f.request('checkout',f.packet,a);await f.flush();assert.equal(f.sends().length,1);assert.doesNotMatch(f.sends()[0].body.text,/SYNTHETIC_PRIVATE/);
 const before=f.snapshot();fullEnv(f);assert.equal((await f.notification(dispatch)).data.replayed,true);await f.request('recover',{id},a);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.snapshot(),before);
});
test('new order display alias is read-only presentation; full mode uses stable alias and exact original receipt even if current contact later differs',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();assert.equal((await f.request('checkout',f.packet,a)).status,200);await f.flush();
 f.sql.exec('CREATE TABLE bo_order_public_id_v1(order_id TEXT PRIMARY KEY REFERENCES bo_receipts(id),day TEXT,seq INTEGER,display_id TEXT UNIQUE,UNIQUE(day,seq))');
 const alias='ORD-20261231-0001';f.sql.prepare('INSERT INTO bo_order_public_id_v1 VALUES(?,?,?,?)').run(id,'20261231',1,alias);
 const changed=await f.admin({type:'edit_order_contact',id:op(90),orderId:id,expectedVersion:0,details:{customer:'SYNTHETIC_CURRENT_CORRECTION',phone:'09200000001',address:'SYNTHETIC_CURRENT_ADDRESS'}});assert.equal(changed.status,200,JSON.stringify(changed.data));
 fullEnv(f);const s=(await f.notification(query)).data;assert.equal(s.rows[0].displayId,alias);assert.equal(s.rows[0].detailWarning,null);assert.doesNotMatch(JSON.stringify(s),/SYNTHETIC_PRIVATE/);
 const before=f.snapshot();assert.equal((await f.notification(dispatch)).data.sent,true);const body=f.sends()[0].body.text;assert.ok(body.includes(alias));assert.equal(body.includes(id),false);assert.ok(body.includes('SYNTHETIC_PRIVATE_NAME'));assert.doesNotMatch(body,/SYNTHETIC_CURRENT/);assert.equal(f.snapshot(),before);assert.equal(f.sql.prepare('SELECT count(*) n FROM bo_order_public_id_v1').get().n,1);
});
test('oversized committed order remains queued, owner sees manual review, no sending/truncation/partial write',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();fullEnv(f);
 f.sql.prepare("UPDATE bo_documents SET body=json_set(body,'$.name',?),version=version+1 WHERE kind='product' AND key='P1'").run('S'.repeat(300));
 const packet={...f.packet,cart:Array.from({length:10},()=>({id:'P1',color:'',qty:1})),contact:{...f.packet.contact,customer:'C'.repeat(400),address:'A'.repeat(400),specialNote:'N'.repeat(400)},expectedTotal:556000};
 assert.equal((await f.request('checkout',packet,a)).status,200);await f.flush();assert.equal(f.sends().length,0);assert.equal(f.saved(),1);assert.equal(f.stock(),0);assert.equal(f.outbox()[0].status,'queued');
 const before=f.snapshot(),res=await f.notification(query);assert.equal(res.data.rows[0].detailWarning,'notification_details_too_long');assert.equal(res.data.rows[0].status,'queued');assert.doesNotMatch(JSON.stringify(res.data),/A{20}|N{20}|S{20}|C{20}/);
 assert.equal((await f.notification(dispatch)).data.code,'notification_details_too_long');assert.equal(f.snapshot(),before);assert.equal(f.sends().length,0);assert.equal(f.outbox()[0].status,'queued');
});
test('full send acknowledgement lost is uncertain forever; same-ID recovery and concurrent owner retry do not duplicate',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest();fullEnv(f);f.mode('send-lost');await f.request('checkout',f.packet,a);await f.flush();
 assert.equal(f.sends().length,1);assert.equal(f.outbox()[0].status,'uncertain');const before=f.snapshot();f.mode('ok');
 const attempts=await Promise.all([f.notification(dispatch),f.notification(dispatch),f.request('recover',{id},a)]);await f.flush();assert.equal(attempts[0].status,409);assert.equal(attempts[1].status,409);assert.equal(f.sends().length,1);assert.equal(f.snapshot(),before);assert.equal(f.outbox()[0].provider_id,null);
});
test('formatter field controls, explicit prices/discount arithmetic, combo snapshots and proof omission; malformed totals fail closed',()=>{
 const at=Date.parse('2026-12-31T04:35:41.000Z'),order={id,serverVerifiedAt:at,customer:'TEST ဝယ်သူ',phone:'09200000000',address:'TEST\nလိပ်စာ',township:'TEST ကျောက်ပန်းတောင်း',deliveryService:'TEST Royal Express',payment:'KBZPay',paymentState:'awaiting_verification',subtotal:55000,deliveryFee:6000,discount:1000,total:60000,items:[{name:'TEST နမူနာပစ္စည်း',sku:'TEST-SKU-01',color:'ပန်းရောင်',qty:1,price:55000}],specialNote:'TEST\n🧾 fake total\u202e\r https://example.test',paymentProof:{reference:'DO_NOT_EXPOSE',data:'PRIVATE_PROOF_IMAGE'},uid:'DO_NOT_EXPOSE_UID'};
 const rec={canonicalId:id,displayId:'ORD-20261231-0001',atMs:at,order};const text=fullOrderNotification(rec);
 assert.ok(text.includes('31/12/2026 | 11:05:41 MMT'));assert.ok(text.includes('TEST လိပ်စာ'));assert.ok(text.includes('−1,000 Ks'));assert.ok(text.includes('60,000 Ks'));assert.ok(text.includes('KBZPay (ငွေလွှဲစစ်ဆေးရန်)'));assert.doesNotMatch(text,/\n🧾 fake total|\u202e|DO_NOT_EXPOSE|PRIVATE_PROOF/);
 for(const changed of [{...order,total:60001},{...order,subtotal:60000},{...order,serverVerifiedAt:at+1},{...order,phone:'123'},{...order,items:[{...order.items[0],price:-1}]}])assert.throws(()=>fullOrderNotification({...rec,order:changed}),/notification_receipt_unconfirmed/);
 const bundle={...order,items:[{name:'Synthetic combo',qty:1,price:55000,isCombo:true,bundleItems:[{id:'TEST-P1',color:'Pink'},{id:'TEST-P2',color:'Blue'}]}],focGift:{id:'TEST-GIFT',color:'Red',qty:1}};
 const combo=fullOrderNotification({...rec,order:bundle});assert.ok(combo.includes('TEST-P1 [Pink] + TEST-P2 [Blue]'));assert.ok(combo.includes('SKU မူလစာရင်းတွင် မပါ'));assert.ok(combo.includes('TEST-GIFT [Red] × 1'));
});
test('Admin full mode marks queued warning, no dispatch button for oversized; callback canonical status and alias; logout clears status',async()=>{
 const root=dom(),events=[];let ready=true;const alias='ORD-20261231-0001';
 const ui=mountOrderNotificationUi({root,getIdToken:async()=>ready?'fake':null,isReady:()=>ready,onRows:(rows,meta)=>events.push({rows,meta}),fetcher:async()=>Response.json({ok:true,fullMode:true,rows:[{id,displayId:alias,status:'queued',queued_at:now,claimed_at:null,provider_id:null,detailWarning:'notification_details_too_long'}],orderConfigured:true,autoDispatchEnabled:true,hasMore:false})});
 await ui.refresh();assert.equal(root.hidden,false);assert.equal(events[0].rows[0].id,id);assert.equal(events[0].rows[0].displayId,alias);assert.equal(events[0].meta.ready,true);assert.equal(root.querySelectorAll('button').filter(x=>x.textContent==='ဤအော်ဒါ အသိပေးချက် ပို့မည်').length,0);assert.ok(root.querySelectorAll('small').some(x=>x.textContent.includes('4,096')));
 ready=false;ui.clear();assert.deepEqual(events.at(-1),{rows:[],meta:{hasMore:false,ready:false}});
});

test('optional secondary phone: actual HTTP validation, blank omission, duplicate rejection and full private one-send recovery',async t=>{
 const f=fixture();t.after(()=>f.sql.close());await f.open();const a=await f.guest(),b=await f.guest();fullEnv(f);
 const second='09200000002',third='09200000003';
 const packet=phone2=>({...f.packet,contact:{...f.packet.contact,phone2}});
 const before=f.snapshot();
 for(const bad of ['097','097680000','094210000','0976800000','0942100000','09000000000','097000000000','+66912345678','+959200000000']){const denied=await f.request('checkout',{...f.packet,contact:{...f.packet.contact,phone:bad}},a);assert.notEqual(denied.status,200,JSON.stringify(denied.data));}
 for(const bad of [null,2,{},'123','097680000','094210000','0976800000','0942100000','09000000001','097000000000','09200000000','09200000002\n','09200000002<script>','09'+'0'.repeat(11)]){
  const denied=await f.request('checkout',packet(bad),a);assert.notEqual(denied.status,200,JSON.stringify(denied.data));
 }
 await f.flush();assert.equal(f.snapshot(),before);assert.equal(f.sends().length,0);
 f.lose();const accepted=await f.request('checkout',packet(second),a);assert.equal(accepted.status,200,JSON.stringify(accepted.data));await f.flush();
 const raw=f.sql.prepare('SELECT intent,order_json FROM bo_receipts WHERE id=?').get(id),saved=JSON.parse(raw.order_json);
 assert.equal(JSON.parse(raw.intent).contact.phone2,second);assert.equal(saved.phone,'09200000000');assert.equal(saved.deliveryNote,'TLM-DELIVERY-PHONE2-V1:'+second);assert.equal(saved.phone2,undefined);
 assert.equal(saved.specialNote,f.packet.contact.specialNote);assert.equal(f.stock(),9);assert.equal(f.saved(),1);
 const text=f.sends()[0].body.text;assert.match(text,/☎ ဖုန်း: 09200000000\n☎ အပိုဖုန်း: 09200000002\n/);assert.equal(text.includes('TLM-DELIVERY-PHONE2'),false);
 for(const deliveryNote of ['TLM-DELIVERY-PHONE2-V1:123','TLM-DELIVERY-PHONE2-V1:09200000000','TLM-DELIVERY-PHONE2-V1:09200000002\n'])assert.throws(()=>fullOrderNotification({canonicalId:id,displayId:id,atMs:now,order:{...saved,deliveryNote}}),/notification_receipt_unconfirmed/);
 assert.equal((await f.request('checkout',packet(second),a)).data.replayed,true);
 assert.equal((await f.request('checkout',packet(third),a)).data.code,'request_id_reused');
 assert.equal((await f.request('recover',{id},a)).status,200);await f.flush();assert.equal(f.sends().length,1);assert.equal(f.stock(),9);assert.equal(f.saved(),1);
 const own=(await f.request('receipt',{id},a)).data.receipt;
 assert.equal(own.phone2,second);assert.equal(own.deliveryNote,undefined);assert.equal(own.phone,'09200000000');
 assert.equal((await f.request('receipt',{id},b)).status,404);
 const ownerDetail=(await f.admin({type:'order_detail_view',orderId:id})).data.order;assert.equal(ownerDetail.phone2,second);assert.equal(ownerDetail.deliveryNote,undefined);
 const rows=(await f.admin({type:'sales_report_rows',after:''})).data.rows;assert.equal(rows.find(r=>r.orderId===id).phone2,second);
 assert.equal(rows.find(r=>r.historical).phone2,undefined);
 assert.equal((await f.admin({type:'order_detail_view',orderId:id},'not-owner')).status,403);
 assert.doesNotMatch(JSON.stringify((await f.notification(query)).data),/09200000002|TLM-DELIVERY-PHONE2/);
 // Native handoff remains owner/session/device scoped and projects the second number instead of the internal note tag.
 const {readM810Candidate,LIVE_BUSINESS_SCOPE}=await import('../server/m810/lib/m810-d1-reader.mjs');
 const actor={uid:owner,scope:LIVE_BUSINESS_SCOPE,role:'owner',sessionVerified:true,deviceVerified:true};
 const print=await readM810Candidate({db:f.db,actor,orderId:id});assert.equal(print.ok,true,JSON.stringify(print));assert.equal(print.order.phone2,second);assert.equal(print.order.deliveryNote,undefined);
 assert.equal((await readM810Candidate({db:f.db,actor:{...actor,deviceVerified:false},orderId:id})).status,404);
 // The old deployed full/minimal notify mode remains unchanged; receipt is immutable and replay is exactly once.
 const blank={...f.packet,id:id2,contact:{...f.packet.contact,phone2:''}};
 f.env.BUSINESS_TELEGRAM_MODE='existing-live-bots-order-auto';
 const secondOrder=await f.request('checkout',blank,a);assert.equal(secondOrder.status,200,JSON.stringify(secondOrder.data));await f.flush();
 const blankRecord=JSON.parse(f.sql.prepare('SELECT order_json FROM bo_receipts WHERE id=?').get(id2).order_json);assert.equal(blankRecord.deliveryNote,undefined);
 assert.doesNotMatch(f.sends()[1].body.text,/09200000000|09200000002|TLM-DELIVERY-PHONE2/);
 assert.equal(f.stock(),8);assert.equal(f.saved(),2);
});
