// SYNTHETIC TEST FIXTURE ONLY. No production scope, transport, persistence,
// actual grant issuance, coupon/order/payment API, or financial effect.
// This file stays under test/fixtures and is not imported by runtime code.
export const FIXTURE_SCOPE='tolimoli-entitlement-preflight-fixture-v1';
export const FIXTURE_POLICY=Object.freeze({id:'deterministic-test-v1',orderMin:20000,expiryMs:7*86400000,dailyReservedCap:5000,campaignReservedCap:35000,dailyGrantCap:20,days:7,
 kinds:Object.freeze({'discount-500':500,'discount-1000':1000,'delivery-1500':1500})});
const p=FIXTURE_POLICY;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const num=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const ident=(x,prefix)=>typeof x==='string'&&new RegExp('^'+prefix+'[a-f0-9]{32}$').test(x);
const binding=x=>typeof x==='string'&&/^FIXTURE-BIND-[a-f0-9]{64}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const money=x=>num(x,0,100000000);
const fail=(reason,status=409)=>({ok:false,reason,status,simulationOnly:true,financialEffect:false});
const pass=v=>({ok:true,status:200,simulationOnly:true,financialEffect:false,...v});
function gate(c){
 return exact(c,['mode','scope','allowSimulation','releaseVerified','liveEnabled','issuerEnabled','nowMs'])&&c.mode==='synthetic-preflight-only'&&c.scope===FIXTURE_SCOPE&&c.allowSimulation===true&&c.releaseVerified===true&&c.liveEnabled===false&&typeof c.issuerEnabled==='boolean'&&num(c.nowMs,1,Number.MAX_SAFE_INTEGER-p.expiryMs);
}
function identity(a,role){return exact(a,['scope','role','identityVerified','emailVerified','authority','subjectBinding'])&&a.scope===FIXTURE_SCOPE&&a.role===role&&a.identityVerified===true&&a.emailVerified===true&&binding(a.subjectBinding)&&(role==='owner'?a.authority==='fixture-owner-password':a.authority==='fixture-password'||a.authority==='fixture-independent-google');}
export function fixtureReservationPreview({context,owner,buyer,request,stats}={}){
 if(!gate(context)||!identity(owner,'owner')||!identity(buyer,'shopper'))return fail('fixture_disabled_or_identity',403);
 if(!context.issuerEnabled)return fail('allocation_off');
 if(!exact(request,['kind','campaignDay'])||!Object.hasOwn(p.kinds,request.kind)||!num(request.campaignDay,1,7))return fail('invalid_policy',400);
 if(!exact(stats,['dayCount','dayReserved','campaignReserved','buyerAlreadyReceived'])||!num(stats.dayCount,0,p.dailyGrantCap)||!num(stats.dayReserved,0,p.dailyReservedCap)||!num(stats.campaignReserved,stats.dayReserved,p.campaignReservedCap)||stats.dayReserved>stats.dayCount*1500||typeof stats.buyerAlreadyReceived!=='boolean')return fail('invalid_stats',400);
 if(stats.buyerAlreadyReceived||stats.dayCount>=p.dailyGrantCap)return fail('daily_limit');
 const nominal=p.kinds[request.kind];
 // Deterministic fixed sample: check the selected allocation only, not random
 // outcomes or a game. Reserve full nominal, never recycle automatically.
 if(stats.dayReserved+nominal>p.dailyReservedCap||stats.campaignReserved+nominal>p.campaignReservedCap)return fail('budget_limit');
 return pass({canReserve:true,nominal});
}
// Extract a fixture-only read model from the unchanged authoritative quote.
// Call after existing pricing/stock validation with fixture input only.
export function fixtureBaseQuote({context,prepared,pricing,guardVersion}={}){
 if(!gate(context)||!prepared?.order||!prepared?.finance||!num(guardVersion,0,1000000))return null;
 const o=prepared.order,f=prepared.finance;
 if(!pricing||pricing.memberCode!==null||pricing.couponCode!==null||pricing.useWallet!==false||pricing.pointsUsed!==0||pricing.giftId!==null||
 !Array.isArray(o.items)||o.items.length<1||o.items.some(i=>i.isCombo===true)||o.focGift!==null||f.memberCode!==null||f.couponKey!==null||f.couponUsedBefore!==null||f.couponCode!==null||
 ![o.vipDiscount,o.vipDelivery,o.couponDiscount,o.couponDelivery,o.walletUsed,o.pointsUsed,o.discount,o.discountAmount,f.walletUsed,f.pointsUsed].every(x=>x===0)||
 o.subTotal!==o.subtotal||o.deliveryFee!==o.deliFee||!money(o.subtotal)||!money(o.deliveryFee)||o.total!==o.subtotal+o.deliveryFee)return null;
 return Object.freeze({source:'fixture-authoritative-base-quote-v1',subtotal:o.subtotal,deliveryFee:o.deliveryFee,baseTotal:o.total,guardVersion});
}
function readQuote(q){return exact(q,['source','subtotal','deliveryFee','baseTotal','guardVersion'])&&q.source==='fixture-authoritative-base-quote-v1'&&money(q.subtotal)&&money(q.deliveryFee)&&q.baseTotal===q.subtotal+q.deliveryFee&&num(q.guardVersion,0,1000000);}
function requestValid(r){return exact(r,['orderId','grantId','expectedTotal','intentHash'])&&ident(r.orderId,'FIXTURE-ORDER-')&&ident(r.grantId,'FIXTURE-GRANT-')&&num(r.expectedTotal,0,200000000)&&digest(r.intentHash);}
function grantValid(g){return exact(g,['id','ownerBinding','policy','kind','nominal','issuedAt','expiresAt','version','state'])&&ident(g.id,'FIXTURE-GRANT-')&&binding(g.ownerBinding)&&g.policy===p.id&&Object.hasOwn(p.kinds,g.kind)&&g.nominal===p.kinds[g.kind]&&num(g.issuedAt,1,Number.MAX_SAFE_INTEGER-p.expiryMs)&&g.expiresAt===g.issuedAt+p.expiryMs&&num(g.version,0,1000000)&&['unused','used','review'].includes(g.state);}
function receiptValid(r){return exact(r,['orderId','grantId','ownerBinding','intentHash','total','applied','state'])&&ident(r.orderId,'FIXTURE-ORDER-')&&ident(r.grantId,'FIXTURE-GRANT-')&&binding(r.ownerBinding)&&digest(r.intentHash)&&num(r.total,0,200000000)&&num(r.applied,1,1500)&&['confirmed','cancel-review','refund-review','return-review'].includes(r.state);}
export function fixtureEntitlementPreflight({context,actor,request,grant=null,quote=null,previousReceipt=null}={}){
 if(!gate(context)||!identity(actor,'shopper'))return fail('fixture_disabled_or_identity',403);
 if(!requestValid(request))return fail('invalid_request',400);
 // Receipt replay first, with same verified owner and complete canonical intent.
 // Expiry, allocation OFF and later review do not invalidate historical receipt.
 // Release verification still required; no consumption or state change here.
 if(previousReceipt!==null){
  if(!receiptValid(previousReceipt))return fail('receipt_unconfirmed',503);
  if(previousReceipt.ownerBinding!==actor.subjectBinding)return fail('receipt_unavailable',404);
  if(previousReceipt.orderId!==request.orderId||previousReceipt.grantId!==request.grantId||previousReceipt.intentHash!==request.intentHash||previousReceipt.total!==request.expectedTotal)return fail('order_id_conflict');
  return pass({replayed:true,orderId:previousReceipt.orderId,grantId:previousReceipt.grantId,total:previousReceipt.total,applied:previousReceipt.applied,state:previousReceipt.state});
 }
 if(!grantValid(grant)||grant.id!==request.grantId||grant.ownerBinding!==actor.subjectBinding)return fail('entitlement_unavailable',404);
 if(grant.issuedAt>context.nowMs||context.nowMs>=grant.expiresAt)return fail('entitlement_expired');
 if(grant.state!=='unused')return fail('entitlement_unavailable',404);
 if(!readQuote(quote))return fail('base_quote_unconfirmed',400);
 if(quote.subtotal<p.orderMin)return fail('minimum_subtotal');
 const items=grant.kind==='delivery-1500'?0:Math.min(quote.subtotal,grant.nominal);
 const deli=grant.kind==='delivery-1500'?Math.min(quote.deliveryFee,grant.nominal):0;
 if(items+deli<=0)return fail('zero_application');
 const total=quote.baseTotal-items-deli;
 if(total!==request.expectedTotal)return fail('quote_changed');
 // For TEST fixture comparison only. Never authoritative production finance.
 return pass({replayed:false,orderId:request.orderId,grantId:grant.id,grantVersion:grant.version,quoteVersion:quote.guardVersion,items,deli,applied:items+deli,total,nominalReserved:grant.nominal});
}
export function fixtureReviewOnly({context,owner,receipt,kind}={}){
 if(!gate(context)||!identity(owner,'owner'))return fail('fixture_disabled_or_identity',403);
 if(!receiptValid(receipt)||!['cancel','refund','return'].includes(kind))return fail('review_unconfirmed',400);
 // No automatic restoration of coupon, budget, stock, wallet, or money.
 return pass({reviewRequired:true,kind,orderId:receipt.orderId,restoreEntitlement:false,recycleBudget:false,refundConfirmed:false,stockAdjusted:false});
}
