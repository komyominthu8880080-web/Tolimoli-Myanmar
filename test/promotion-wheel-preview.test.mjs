import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {PROMOTION_WHEEL_PREVIEW as p,hypotheticalAdmission,hypotheticalRedemption} from '../client/promotion-wheel-preview.mjs';
import {resolveLegacyCatalogQuote} from '../server/business/legacy-authoritative-quote.mjs';
import {boundedCheckout} from '../server/business/bounded-checkout.mjs';
import {boundedAdmin} from '../server/business/bounded-admin.mjs';
import {emergencySchema,emergencyInitialInsert,emergencyCheckoutControl} from '../server/business/checkout-emergency.mjs';
import {checkoutEnabled} from '../server/business/zero-stock-opening.mjs';
import schema from '../server/business/schema.mjs';
import {boundarySchema} from '../server/business/business-http.mjs';
import {BUSINESS_SCOPE,BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
const admission={hypotheticalOn:true,campaignDay:1,verifiedShopper:true,alreadyDrew:false,todayDraws:0,todayReserved:0,campaignReserved:0};
const redemption={kind:'discount-1000',owned:true,alreadyUsed:false,ageHours:0,subtotal:20000,deliveryFee:1500,vip:false,otherCoupon:false};
const scope=BUSINESS_SCOPE,now=1797984000000;
const shopper={scope,identityVerified:true,role:'shopper',uid:'fixture-buyer'};
const config={shop_delivery_config:{companies:[{id:'carrier1',name:'Fixture delivery',townDetails:[{name:'Yangon',fee:900,cod:true}]}]},shop_stock_config:{minOrderAmount:0},shop_vip_config:{enabled:true},shop_member_config:{silverPct:2,goldPct:3,platinumPct:5,silverFreeDeli:false,goldFreeDeli:false,platinumFreeDeli:false,goldTarget:250000,goldOrders:5,platinumTarget:500000,platinumOrders:10,pointRedeemKs:10},foc_campaign_settings:{enabled:false,mode:'choice',minSpend:50000,tier2MinSpend:0}};
const coupon={code:'FIXTURE-ONLY',category:'discount',type:'fixed',val:1000,used:0,limit:1,ownerUid:'fixture-buyer',minimumSubtotal:20000,expiresAt:now-1};
const member={code:'M1',walletCredit:2000,points:300,totalSpent:250000,orderCount:5,manualTier:'Gold'};
const prod={id:'P1',sku:'S1',name:'Synthetic',price:15000,cost:8000,stock:10};
function snap(c=coupon){return {business_scope:scope,...config,shop_products:[prod],combo_deals:{},promo_codes:{[c.code]:c},shop_members:{M1:member}};}
const command={id:'ORD-20261223-1234567890abcdef',cart:[{id:'P1',color:'',qty:2}],pricing:{shipping:{carrierId:'carrier1',township:'Yangon'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:'FIXTURE-ONLY',giftId:null},contact:{customer:'TEST receiver',phone:'09200000000',address:'TEST only',specialNote:''},expectedTotal:29900};
function quote(snapshot,actor=shopper,cmd=command){return resolveLegacyCatalogQuote({snapshot,actor,command:cmd,now});}
test('strict fixed dormant preview policy and admission boundaries',()=>{
 assert.equal(p.liveEnabled,false);assert.equal(p.odds.reduce((s,a)=>s+a.percent,0),100);assert.equal(p.campaignCap,35000);
 assert.equal(hypotheticalAdmission(admission).financialEffect,false);assert.equal(hypotheticalAdmission(admission).ok,true);
 for(const [override,reason] of [[{hypotheticalOn:false},'off'],[{campaignDay:8},'period'],[{verifiedShopper:false},'verification'],[{alreadyDrew:true},'once'],[{todayDraws:20},'count'],[{todayDraws:3,todayReserved:3501,campaignReserved:3501},'budget'],[{campaignReserved:33501},'budget'],[{todayDraws:0,todayReserved:1,campaignReserved:1},'invalid'],[{campaignDay:1.1},'invalid']])assert.equal(hypotheticalAdmission({...admission,...override}).reason,reason);
 assert.equal(hypotheticalAdmission({...admission,todayDraws:3,todayReserved:3500,campaignReserved:33500,campaignDay:7}).ok,true);
});
test('strict hypothetical eligibility, no-value calculation and delivery cap while scenario OFF is independent',()=>{
 assert.deepEqual(hypotheticalRedemption(redemption),{ok:true,reason:'eligible',items:1000,delivery:0,nominalReserved:1000,simulatedTotal:20500,simulationOnly:true,financialEffect:false});
 assert.equal(hypotheticalRedemption({...redemption,kind:'discount-500'}).items,500);
 const deli=hypotheticalRedemption({...redemption,kind:'delivery-1500',deliveryFee:900});assert.equal(deli.delivery,900);assert.equal(deli.nominalReserved,1500);
 assert.equal(hypotheticalRedemption({...redemption,kind:'delivery-1500',deliveryFee:9000}).delivery,1500);
 for(const [override,reason] of [[{owned:false},'ownership'],[{alreadyUsed:true},'used'],[{ageHours:168},'expired'],[{subtotal:19999},'subtotal'],[{vip:true},'stack'],[{otherCoupon:true},'stack'],[{kind:'none'},'noValue'],[{kind:'delivery-1500',deliveryFee:0},'noValue'],[{kind:'REAL-COUPON'},'invalid']])assert.equal(hypotheticalRedemption({...redemption,...override}).reason,reason);
 assert.equal(hypotheticalRedemption({...redemption,ageHours:167}).ok,true);
});
test('existing fixed discount/delivery quote math matches isolated preview but old coupon cannot represent ownership/eligibility',()=>{
 const existing=quote(snap());assert.equal(existing.order.couponDiscount,1000);assert.equal(existing.order.total,hypotheticalRedemption({...redemption,subtotal:30000,deliveryFee:900}).simulatedTotal);
 const fee=quote(snap({...coupon,category:'deli',val:1500}));assert.equal(fee.order.couponDelivery,900);assert.equal(fee.order.total,30000);
 // Existing coupon engine ignores additional owner/minimum/exact-age fields and stacks VIP:
 // This deliberately proves the production activation blocker, not a feature to deploy.
 assert.equal(quote(snap(),{...shopper,uid:'other'}).order.couponDiscount,1000);
 assert.equal(quote(snap(),shopper,{...command,cart:[{id:'P1',color:'',qty:1}]}).order.couponDiscount,1000);
 const vip=quote(snap(),{...shopper,memberCode:'M1',memberOwnershipVerified:true},{...command,pricing:{...command.pricing,memberCode:'M1'}});
 assert.equal(vip.order.vipDiscount,900);assert.equal(vip.order.couponDiscount,1000);
 assert.throws(()=>quote(snap({...coupon,used:1})),/coupon_not_available/);
 assert.throws(()=>quote(snap(),shopper,{...command,pricing:{...command.pricing,promotionGrantId:'fake'}}),/invalid_pricing_request/);
});
test('existing atomic coupon usage and order retry proven in local in-memory synthetic database only',async()=>{
 const sql=new DatabaseSync(':memory:');try{sql.exec('PRAGMA foreign_keys=ON');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const sha='c'.repeat(64);
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(scope);
 const docs=[['product','P1',prod],...Object.entries(config).map(([k,v])=>['config',k,v]),['member','M1',member],['coupon',coupon.code,coupon]];
 for(const [k,key,body] of docs)sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(k,key,JSON.stringify(body));
 sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run('P1','');
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',sha,1,1);
 sql.prepare("INSERT INTO bo_stock_opening_mode VALUES(1,'zero_pending',0,?,?)").run('fixture-owner',now-1);
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,'fixture-owner',now,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 for(const q of [...emergencySchema,emergencyInitialInsert])sql.exec(q);
 let lost=true;
 const statement=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{sql.prepare(q).run(...a);if(lost&&q.startsWith('INSERT INTO bo_receipts')){lost=false;throw Error('fixture lost');}return {success:true};},bind(...args){return statement(q,args)}});
 const db={prepare:statement,batch:async xs=>Promise.all(xs.map(x=>x.all()))};
 const buy=(actor,c)=>boundedCheckout({db,actor,origin:BUSINESS_ORIGIN,mode:'production-candidate',command:c,now});
 assert.equal(await checkoutEnabled(db),false);
 assert.equal((await buy(shopper,command)).code,'physical_recount_required');
 const actor={scope,identityVerified:true,role:'owner',uid:'fixture-owner'};
 const admin=c=>boundedAdmin({db,actor,origin:BUSINESS_ORIGIN,mode:'production-candidate',command:c,now});
 const counted=await admin({type:'count',id:'OP-'+ '1'.repeat(32),rows:[{productId:'P1',variantKey:'',counted:10,expectedVersion:1}]});assert.ok(counted.ok,JSON.stringify(counted));
 const activated=await admin({type:'stock_recount_activate',confirmAllCounts:true});assert.ok(activated.ok,JSON.stringify(activated));assert.equal(await checkoutEnabled(db),false);
 const resume=await emergencyCheckoutControl({db,actor,command:{type:'checkout_emergency_set',id:'OP-'+ '2'.repeat(32),expectedVersion:0,paused:false,confirm:true},now});assert.ok(resume.ok,JSON.stringify(resume));assert.equal(await checkoutEnabled(db),true);
 const first=await buy(shopper,command);assert.ok(first.ok,JSON.stringify(first));assert.equal((await buy(shopper,command)).replayed,true);assert.equal((await buy({...shopper,uid:'other'},command)).ok,false);
 const used=()=>JSON.parse(sql.prepare("SELECT body FROM bo_documents WHERE kind='coupon' AND key=?").get(coupon.code).body).used;
 assert.equal(used(),1);assert.equal(sql.prepare('SELECT COUNT(*) n FROM bo_orders').get().n,1);assert.equal(sql.prepare("SELECT qty FROM bo_stock WHERE product_id='P1'").get().qty,8);
 assert.equal((await buy(shopper,{...command,id:'ORD-20261223-1234567890abcdef2'})).ok,false);assert.equal(used(),1);
 }finally{sql.close();}
});
test('Preview panel gated behind verified owner and existing auth lifecycle; no transport/storage/coupon issue paths',async()=>{
 const client=await readFile(new URL('../client/promotion-wheel-preview.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(client,/\b(?:fetch|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|randomUUID|getRandomValues)\b|\/api\//);
 const admin=await readFile(new URL('../original/admin-runtime.mjs',import.meta.url),'utf8');
 assert.match(admin,/if\(!test&&profile\.promotionPreview===true&&adminReady&&verifiedOwner\)mountPromotionPreview\(discountsRoot/);assert.match(admin,/isCurrent:\(\)=>!test&&profile\.promotionPreview===true&&adminReady&&verifiedOwner&&e===epoch&&t===token&&load===discountsLoading/);
 assert.match(admin,/function logout\(\)\{[^\n]*discountsRoot\.replaceChildren\(\)/);
 const profile=await readFile(new URL('../original/profile.mjs',import.meta.url),'utf8');assert.doesNotMatch(profile,/promotionPreview\s*:\s*true|"promotionPreview"\s*:\s*true/);
 const dispatch=await readFile(new URL('../server/business/production-entry.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(dispatch,/promotion-wheel|lucky-wheel|campaign-wheel/);
});
