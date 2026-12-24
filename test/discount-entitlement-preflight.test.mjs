import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {readFile} from 'node:fs/promises';
import {FIXTURE_SCOPE as scope,FIXTURE_POLICY as policy,fixtureReservationPreview,fixtureBaseQuote,fixtureEntitlementPreflight,fixtureReviewOnly} from './fixtures/discount-entitlement-preflight.mjs';
import {BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {resolveLegacyCatalogQuote} from '../server/business/legacy-authoritative-quote.mjs';
const issue=Date.parse('2026-12-24T08:00:00Z'),expiry=issue+policy.expiryMs;
const dig=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),id=(prefix,n)=>prefix+n.toString(16).padStart(32,'0');
const oId=n=>id('FIXTURE-ORDER-',n),gId=n=>id('FIXTURE-GRANT-',n),bind=n=>'FIXTURE-BIND-'+n.toString(16).padStart(64,'0');
const context=(over={})=>({mode:'synthetic-preflight-only',scope,allowSimulation:true,releaseVerified:true,liveEnabled:false,issuerEnabled:true,nowMs:issue,...over});
const actor=(n=1,over={})=>({scope,role:'shopper',identityVerified:true,emailVerified:true,authority:'fixture-independent-google',subjectBinding:bind(n),...over});
const owner=actor(99,{role:'owner',authority:'fixture-owner-password'});
const grant=(kind='discount-1000',over={})=>({id:gId(1),ownerBinding:bind(1),policy:policy.id,kind,nominal:policy.kinds[kind],issuedAt:issue,expiresAt:expiry,version:0,state:'unused',...over});
const r0={orderId:oId(1),grantId:gId(1),expectedTotal:19900,intentHash:dig('fixture-intent')};
const q0={source:'fixture-authoritative-base-quote-v1',subtotal:20000,deliveryFee:900,baseTotal:20900,guardVersion:0};
const pre=(over={})=>fixtureEntitlementPreflight({context:context(),actor:actor(),request:r0,grant:grant(),quote:q0,...over});
const oldCoupon={code:'FIXTURE-GENERIC',category:'discount',type:'fixed',val:1000,used:0,limit:1};
const vip={silverPct:2,goldPct:3,platinumPct:5,silverFreeDeli:false,goldFreeDeli:false,platinumFreeDeli:false,goldTarget:250000,goldOrders:5,platinumTarget:500000,platinumOrders:10,pointRedeemKs:10};
const member={code:'FIXTURE-MEMBER',walletCredit:5000,points:300,totalSpent:250000,orderCount:5,manualTier:'Gold'};
const pricing={shipping:{carrierId:'fixture-carrier',township:'Yangon'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null};
function unchangedQuote({price=10000,qty=2,fee=900,available=10,p=pricing,withMember=false}={}){
 const snapshot={business_scope:BUSINESS_SCOPE,shop_products:[{id:'FIXTURE-P1',sku:'TESTSKU',name:'Synthetic product',price,cost:7000,stock:available}],combo_deals:{},promo_codes:{[oldCoupon.code]:oldCoupon},shop_members:{'FIXTURE-MEMBER':member},shop_delivery_config:{companies:[{id:'fixture-carrier',name:'Fixture delivery',townDetails:[{name:'Yangon',fee,cod:true}]}]},shop_stock_config:{minOrderAmount:0},shop_vip_config:{enabled:true},shop_member_config:vip,foc_campaign_settings:{enabled:false,mode:'choice',minSpend:50000,tier2MinSpend:0}};
 const buyer={scope:BUSINESS_SCOPE,role:'shopper',identityVerified:true,uid:'fixture-buyer',...(withMember?{memberCode:'FIXTURE-MEMBER',memberOwnershipVerified:true}:{})};
 return resolveLegacyCatalogQuote({snapshot,actor:buyer,command:{id:oId(1),cart:[{id:'FIXTURE-P1',color:'',qty}],pricing:p,contact:{customer:'TEST receiver',phone:'09000000000',address:'TEST only',specialNote:''}},now:issue});
}
test('fixture only, explicit gate and identity; deny guest/owner/production, malformed contexts and actors',()=>{
 for(const c of [context({allowSimulation:false}),context({liveEnabled:true}),context({scope:BUSINESS_SCOPE}),context({releaseVerified:false}),context({mode:'production-candidate'}),context({nowMs:1.5})])assert.equal(pre({context:c}).status,403);
 assert.equal(fixtureEntitlementPreflight().status,403);assert.equal(pre({actor:owner}).status,403);assert.equal(pre({actor:actor(1,{authority:'guest'})}).status,403);assert.equal(pre({actor:actor(1,{identityVerified:false})}).status,403);assert.equal(pre({actor:actor(1,{emailVerified:false})}).status,403);
 assert.equal(pre({actor:actor(2)}).status,404);assert.equal(pre({grant:grant('discount-1000',{id:gId(2)})}).status,404);assert.equal(pre({grant:grant('discount-1000',{nominal:1500})}).status,404);assert.equal(pre({request:{...r0,uid:'injected'}}).status,400);
 assert.equal(pre().financialEffect,false);
});
test('deterministic owner allocation preview checks full nominal and hard caps only; no random draw or issuance',()=>{
 const a={context:context(),owner,buyer:actor(),request:{kind:'delivery-1500',campaignDay:7},stats:{dayCount:4,dayReserved:3500,campaignReserved:33500,buyerAlreadyReceived:false}};
 const r=fixtureReservationPreview(a);assert.equal(r.canReserve,true);assert.equal(r.nominal,1500);assert.equal(r.financialEffect,false);assert.equal('grant' in r,false);
 for(const stats of [{...a.stats,dayReserved:3501,campaignReserved:33501},{...a.stats,campaignReserved:33501}])assert.equal(fixtureReservationPreview({...a,stats}).reason,'budget_limit');
 for(const stats of [{...a.stats,buyerAlreadyReceived:true},{...a.stats,dayCount:20}])assert.equal(fixtureReservationPreview({...a,stats}).reason,'daily_limit');
 assert.equal(fixtureReservationPreview({...a,context:context({issuerEnabled:false})}).reason,'allocation_off');
 assert.equal(fixtureReservationPreview({...a,owner:actor()}).status,403);
 assert.equal(fixtureReservationPreview({...a,request:{kind:'discount-1000',campaignDay:8}}).status,400);
});
test('unchanged authoritative quote: deterministic arithmetic works only on no-benefit server quote; stack and malformed source fail closed',()=>{
 const clean=fixtureBaseQuote({context:context(),prepared:unchangedQuote(),pricing,guardVersion:0});assert.deepEqual(clean,q0);
 for(const p of [{...pricing,couponCode:oldCoupon.code},{...pricing,memberCode:'FIXTURE-MEMBER'},{...pricing,memberCode:'FIXTURE-MEMBER',useWallet:true},{...pricing,memberCode:'FIXTURE-MEMBER',pointsUsed:10}])assert.equal(fixtureBaseQuote({context:context(),prepared:unchangedQuote({p,withMember:p.memberCode!==null}),pricing:p,guardVersion:0}),null);
 const combo=unchangedQuote();combo.order.items[0].isCombo=true;assert.equal(fixtureBaseQuote({context:context(),prepared:combo,pricing,guardVersion:0}),null);
 const tampered=unchangedQuote();tampered.order.couponDiscount=500;assert.equal(fixtureBaseQuote({context:context(),prepared:tampered,pricing,guardVersion:0}),null);
 assert.equal(pre({quote:{...q0,source:'client'}}).reason,'base_quote_unconfirmed');assert.equal(pre({quote:{...q0,subtotal:19999,baseTotal:20899}}).reason,'minimum_subtotal');
 assert.equal(pre({request:{...r0,expectedTotal:1}}).reason,'quote_changed');assert.equal(pre({context:context({issuerEnabled:false})}).ok,true); // prior valid grant is honored OFF
 assert.equal(pre({grant:grant('discount-500'),request:{...r0,expectedTotal:20400}}).items,500);
 const deli=pre({grant:grant('delivery-1500'),request:{...r0,expectedTotal:20000}});assert.equal(deli.deli,900);assert.equal(deli.nominalReserved,1500);
 assert.equal(pre({grant:grant('delivery-1500'),quote:{...q0,deliveryFee:0,baseTotal:20000},request:{...r0,expectedTotal:20000}}).reason,'zero_application');
 const upper=pre({grant:grant('delivery-1500'),quote:{...q0,deliveryFee:9000,baseTotal:29000},request:{...r0,expectedTotal:27500}});assert.equal(upper.deli,1500);
});
test('exact timestamp expiry, one use and server-clock ordering; matching historical receipt recover even after OFF/expiry/review',()=>{
 assert.equal(pre({context:context({nowMs:issue-1})}).reason,'entitlement_expired');assert.equal(pre({context:context({nowMs:expiry-1})}).ok,true);assert.equal(pre({context:context({nowMs:expiry})}).reason,'entitlement_expired');
 assert.equal(pre({grant:grant('discount-1000',{expiresAt:expiry+1})}).status,404);assert.equal(pre({grant:grant('discount-1000',{state:'used'})}).status,404);
 const rec={orderId:r0.orderId,grantId:r0.grantId,ownerBinding:bind(1),intentHash:r0.intentHash,total:r0.expectedTotal,applied:1000,state:'cancel-review'};
 const replay=pre({context:context({nowMs:expiry+1,issuerEnabled:false}),grant:null,quote:null,previousReceipt:rec});assert.equal(replay.replayed,true);assert.equal(replay.state,'cancel-review');
 assert.equal(pre({actor:actor(2),previousReceipt:rec}).status,404);assert.equal(pre({request:{...r0,intentHash:dig('different')},previousReceipt:rec}).reason,'order_id_conflict');
 for(const kind of ['cancel','refund','return']){const review=fixtureReviewOnly({context:context(),owner,receipt:rec,kind});assert.equal(review.reviewRequired,true);assert.equal(review.restoreEntitlement,false);assert.equal(review.recycleBudget,false);assert.equal(review.refundConfirmed,false);assert.equal(review.stockAdjusted,false);}
});
// Entirely artificial SQLite model of a FUTURE atomic receipt invariant. It
// deliberately does NOT import the production schema/checkout writer or any
// actual DB binding. Every table is fixture-prefixed, initialized in memory.
// The base quote, above, is the unchanged production-shaped pure quote math.
function dbFixture(kind='discount-1000'){
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE fixture_meta(active INTEGER CHECK(active IN(0,1)),now_ms INTEGER NOT NULL);INSERT INTO fixture_meta VALUES(1,${issue});
 CREATE TABLE fixture_catalog(price INTEGER NOT NULL,delivery INTEGER NOT NULL,stock INTEGER NOT NULL,version INTEGER NOT NULL);INSERT INTO fixture_catalog VALUES(10000,900,10,0);
 CREATE TABLE fixture_wallet(owner_binding TEXT PRIMARY KEY,balance INTEGER,points INTEGER);INSERT INTO fixture_wallet VALUES('${bind(1)}',5000,300);
 CREATE TABLE fixture_entitlement(grant_id TEXT PRIMARY KEY,owner_binding TEXT NOT NULL,kind TEXT NOT NULL,nominal INTEGER NOT NULL,issued_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL,version INTEGER NOT NULL, CHECK(expires_ms=issued_ms+604800000),CHECK((kind='discount-500' AND nominal=500) OR (kind='discount-1000' AND nominal=1000) OR (kind='delivery-1500' AND nominal=1500)));
 CREATE TABLE fixture_receipt(order_id TEXT PRIMARY KEY,grant_id TEXT NOT NULL UNIQUE REFERENCES fixture_entitlement(grant_id),owner_binding TEXT NOT NULL,intent_hash TEXT NOT NULL,total INTEGER NOT NULL,applied INTEGER NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),subtotal INTEGER NOT NULL,delivery INTEGER NOT NULL,quote_version INTEGER NOT NULL,grant_version INTEGER NOT NULL,at_ms INTEGER NOT NULL,CHECK(total=subtotal+delivery-applied));
 CREATE TABLE fixture_consumption(grant_id TEXT PRIMARY KEY REFERENCES fixture_entitlement(grant_id),order_id TEXT UNIQUE NOT NULL REFERENCES fixture_receipt(order_id));
 CREATE TABLE fixture_order(order_id TEXT PRIMARY KEY REFERENCES fixture_receipt(order_id),total INTEGER NOT NULL);
 CREATE TABLE fixture_movement(order_id TEXT PRIMARY KEY REFERENCES fixture_receipt(order_id),before_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL);
 CREATE TRIGGER fixture_guard BEFORE INSERT ON fixture_receipt BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM fixture_meta WHERE active=1 AND now_ms=NEW.at_ms) THEN RAISE(ABORT,'fixture_release_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM fixture_catalog WHERE version=NEW.quote_version AND stock>=NEW.qty AND NEW.subtotal=price*NEW.qty AND NEW.delivery=delivery AND NEW.subtotal>=20000) THEN RAISE(ABORT,'fixture_quote_or_stock_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM fixture_entitlement WHERE grant_id=NEW.grant_id AND owner_binding=NEW.owner_binding AND version=NEW.grant_version AND NEW.at_ms>=issued_ms AND NEW.at_ms<expires_ms AND NEW.applied=CASE WHEN kind='delivery-1500' THEN min(NEW.delivery,nominal) ELSE nominal END AND NEW.applied>0) OR EXISTS(SELECT 1 FROM fixture_consumption WHERE grant_id=NEW.grant_id) THEN RAISE(ABORT,'fixture_entitlement_changed') END;
 END;
 CREATE TRIGGER fixture_apply AFTER INSERT ON fixture_receipt BEGIN
 INSERT INTO fixture_consumption VALUES(NEW.grant_id,NEW.order_id);
 INSERT INTO fixture_order VALUES(NEW.order_id,NEW.total);
 INSERT INTO fixture_movement SELECT NEW.order_id,stock,stock-NEW.qty FROM fixture_catalog;
 UPDATE fixture_catalog SET stock=stock-NEW.qty,version=version+1;
 END;
 CREATE TRIGGER fixture_receipt_no_delete BEFORE DELETE ON fixture_receipt BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;
 CREATE TRIGGER fixture_receipt_no_update BEFORE UPDATE ON fixture_receipt BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;
 CREATE TRIGGER fixture_consumption_no_delete BEFORE DELETE ON fixture_consumption BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;
 CREATE TRIGGER fixture_consumption_no_update BEFORE UPDATE ON fixture_consumption BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;
 CREATE TRIGGER fixture_entitlement_no_delete BEFORE DELETE ON fixture_entitlement BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;
 CREATE TRIGGER fixture_entitlement_no_update BEFORE UPDATE ON fixture_entitlement BEGIN SELECT RAISE(ABORT,'fixture_immutable'); END;`);
 sql.prepare('INSERT INTO fixture_entitlement VALUES(?,?,?,?,?,?,0)').run(gId(1),bind(1),kind,policy.kinds[kind],issue,expiry);
 const wallet=()=>sql.prepare('SELECT * FROM fixture_wallet').all();
 const counts=()=>['fixture_receipt','fixture_consumption','fixture_order','fixture_movement'].map(t=>sql.prepare('SELECT count(*) n FROM '+t).get().n);
 const stock=()=>sql.prepare('SELECT stock FROM fixture_catalog').get().stock;
 const rec=orderId=>{const r=sql.prepare('SELECT * FROM fixture_receipt WHERE order_id=?').get(orderId);return r?{orderId:r.order_id,grantId:r.grant_id,ownerBinding:r.owner_binding,intentHash:r.intent_hash,total:r.total,applied:r.applied,state:'confirmed'}:null;};
 const g=()=>{const r=sql.prepare('SELECT * FROM fixture_entitlement').get();return {id:r.grant_id,ownerBinding:r.owner_binding,policy:policy.id,kind:r.kind,nominal:r.nominal,issuedAt:r.issued_ms,expiresAt:r.expires_ms,version:r.version,state:sql.prepare('SELECT 1 FROM fixture_consumption WHERE grant_id=?').get(r.grant_id)?'used':'unused'}};
 const c=()=>{const r=sql.prepare('SELECT * FROM fixture_meta').get();return context({nowMs:r.now_ms,releaseVerified:r.active===1,issuerEnabled:false});};
 const expected=kind==='delivery-1500'?20000:20900-policy.kinds[kind];
 const request=(n=1,qty=2,expect=expected)=>({orderId:oId(n),grantId:gId(1),expectedTotal:expect,intentHash:dig({n,qty,expect,payment:'COD',carrier:'fixture-carrier',town:'Yangon',syntheticContact:'TEST',grantId:gId(1)})});
 let lose=false,beforeWrite=null;
 function commit(r=request(),a=actor(),qty=2){
  const previous=rec(r.orderId);
  if(previous)return fixtureEntitlementPreflight({context:c(),actor:a,request:r,previousReceipt:previous});
  const v=sql.prepare('SELECT * FROM fixture_catalog').get(),legacy=unchangedQuote({price:v.price,qty,fee:v.delivery,available:v.stock});
  const q=fixtureBaseQuote({context:c(),prepared:legacy,pricing,guardVersion:v.version});
  const p=fixtureEntitlementPreflight({context:c(),actor:a,request:r,grant:g(),quote:q});if(!p.ok)return p;
  const at=c().nowMs;
  try{
   if(beforeWrite){const fn=beforeWrite;beforeWrite=null;fn();}
   sql.prepare('INSERT INTO fixture_receipt VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(r.orderId,r.grantId,a.subjectBinding,r.intentHash,p.total,p.applied,qty,q.subtotal,q.deliveryFee,p.quoteVersion,p.grantVersion,at);
   if(lose){lose=false;throw Error('lost response fixture');}
   return {...p,fixtureCommitted:true};
  }catch(e){const saved=rec(r.orderId);if(saved)return fixtureEntitlementPreflight({context:c(),actor:a,request:r,previousReceipt:saved});return {ok:false,reason:e.message,simulationOnly:true,financialEffect:false};}
 }
 return {sql,request,commit,counts,wallet,stock,lose:()=>lose=true,intercept:fn=>beforeWrite=fn,rec};
}
test('in-memory atomic fixture order/stock/consumption, lost response and exact same-ID retry; wallet never changes',async()=>{
 const f=dbFixture();try{const wallet=f.wallet();f.lose();const first=f.commit();assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.replayed,true);
 const retries=await Promise.all(Array.from({length:12},()=>f.commit()));assert.ok(retries.every(x=>x.ok&&x.replayed));assert.deepEqual(f.counts(),[1,1,1,1]);assert.equal(f.stock(),8);assert.deepEqual(f.wallet(),wallet);
 assert.equal(f.commit(f.request(1),actor(2)).status,404);assert.equal(f.commit({...f.request(),intentHash:dig('new intent')}).reason,'order_id_conflict');assert.equal(f.commit(f.request(2)).status,404);
 assert.throws(()=>f.sql.exec('DELETE FROM fixture_consumption'),/fixture_immutable/);
 const review=fixtureReviewOnly({context:context(),owner,receipt:f.rec(oId(1)),kind:'cancel'});assert.equal(review.restoreEntitlement,false);assert.equal(review.recycleBudget,false);
 assert.equal(f.commit(f.request(2)).status,404);assert.deepEqual(f.counts(),[1,1,1,1]);assert.deepEqual(f.wallet(),wallet);
 }finally{f.sql.close();}});
test('stale price/stock/version, expiry and release race abort whole fixture; failed downstream insert rolls all back',()=>{
 for(const setup of [f=>f.sql.exec('UPDATE fixture_catalog SET price=11000,version=1'),f=>f.sql.exec('UPDATE fixture_catalog SET stock=1,version=1'),f=>f.sql.exec('UPDATE fixture_meta SET active=0'),f=>f.sql.exec('UPDATE fixture_meta SET now_ms=now_ms+604800000')]){
 const f=dbFixture();try{const wallet=f.wallet();f.intercept(()=>setup(f));assert.equal(f.commit().ok,false);assert.deepEqual(f.counts(),[0,0,0,0]);assert.deepEqual(f.wallet(),wallet);
 }finally{f.sql.close();}}
 const f=dbFixture('delivery-1500');try{const wallet=f.wallet();f.sql.exec("CREATE TRIGGER fixture_force_failure BEFORE INSERT ON fixture_order BEGIN SELECT RAISE(ABORT,'fixture_downstream'); END");assert.equal(f.commit().ok,false);assert.deepEqual(f.counts(),[0,0,0,0]);assert.equal(f.stock(),10);assert.deepEqual(f.wallet(),wallet);f.sql.exec('DROP TRIGGER fixture_force_failure');assert.equal(f.commit().ok,true);assert.deepEqual(f.counts(),[1,1,1,1]);assert.equal(f.stock(),8);assert.deepEqual(f.wallet(),wallet);}finally{f.sql.close();}
});
test('production dispatch, real quote/checkout/schema, client journal and default profile have no executable fixture reference',async()=>{
 for(const path of ['../server/business/business-http.mjs','../server/business/production-entry.mjs','../server/business/bounded-checkout.mjs','../server/business/legacy-authoritative-quote.mjs','../server/business/schema.mjs','../server/business/bounded-admin.mjs','../client/checkout-client.mjs','../functions/_middleware.js','../original/profile.mjs']){
 const text=await readFile(new URL(path,import.meta.url),'utf8');assert.doesNotMatch(text,/discount-entitlement-preflight|tolimoli-entitlement-preflight-fixture-v1|fixtureEntitlementPreflight|FIXTURE-GRANT-/);
 }
});
