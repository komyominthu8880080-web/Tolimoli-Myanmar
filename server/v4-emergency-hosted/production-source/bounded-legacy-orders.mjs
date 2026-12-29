import {reallocationNamespace,verifyReallocationReceipt} from './variant-stock-reallocation.mjs';
import {historyTopologyNamespace,verifyHistoryTopologyReceipt} from './variant-topology-history.mjs';
// Owner-only test adapter for old pending orders. Never rewrites old receipts,
// charges payment, infers wallet debits, or deducts previously segregated stock.
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x);
const qty=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
const amount=x=>Number.isSafeInteger(x)&&x>=0;
const norm=x=>typeof x==='string'&&x.length<=120?x.normalize('NFC'):null;
const key=x=>JSON.stringify([x.productId,x.variantKey]);
const require=(b,c)=>{if(!b)throw Error(c);};
const evidence=x=>typeof x==='string'&&x.trim().length>0&&x.length<=400;
const pending=x=>typeof x==='string'&&/pending|အော်ဒါလက်ခံရရှိ/iu.test(x);
export async function legacyOrderView(db,orderId){
 require(sid(orderId),'invalid_order');
 const o=await db.prepare('SELECT body FROM bo_orders WHERE id=? AND historical=1').bind(orderId).first();
 require(o,'legacy_order_missing');
 const source=JSON.parse(o.body);
 const r=await db.prepare("SELECT json_extract(x.value,'$.disposition') disposition FROM bo_opening_receipt r,json_each(r.reviews) x WHERE json_extract(x.value,'$.orderId')=?").bind(orderId).first();
 require(r&&pending(source.status)&&['shipped_or_removed','segregated_not_sellable','deferred_pending'].includes(r.disposition),'legacy_review_required');
 const state=await db.prepare('SELECT version,state FROM bo_legacy_state WHERE id=?').bind(orderId).first();
 return {source,disposition:r.disposition,version:state?.version??-1,state:state?JSON.parse(state.state):null};
}
// Preview candidate: a retired uncolored historical line can be mapped only
// by the Owner with explicit per-variant quantities. Never guess the color,
// change original order JSON, or touch an old blank stock row. No mapping if
// the line already has a color or never underwent the separate v3 conversion.
async function demand(db,source,mappings=null){
 require(Array.isArray(source.items)&&source.items.length>0&&source.items.length<=100,'legacy_item_mapping_required');
 require(mappings===null||Array.isArray(mappings)&&mappings.length>0&&mappings.length<=100,'legacy_item_mapping_required');
 const unresolved=new Map(),result=new Map(),seen=new Set();
 const add=(productId,variantKey,n)=>{const k=key({productId,variantKey}),prev=result.get(k)??{productId,variantKey,qty:0};prev.qty+=n;require(qty(prev.qty),'legacy_item_mapping_required');result.set(k,prev);};
 for(const l of source.items){
  require(sid(l.id)&&qty(l.qty)&&l.qty>0&&norm(l.color??'')!==null,'legacy_item_mapping_required');
  const productId=l.id,variantKey=norm(l.color??'');
  const p=await db.prepare("SELECT body FROM bo_documents WHERE kind='product' AND key=?").bind(productId).first();
  require(p&&(!l.sku||JSON.parse(p.body).sku===l.sku),'legacy_item_mapping_required');
  const s=await db.prepare('SELECT qty FROM bo_stock WHERE product_id=? AND variant_key=?').bind(productId,variantKey).first();
  if(s){add(productId,variantKey,l.qty);continue;}
  // Only explicit v3 retirement evidence qualifies, not any missing row.
  require(mappings!==null&&variantKey===''&&!l.isCombo&&typeof l.sku==='string'&&l.sku===JSON.parse(p.body).sku,'legacy_item_mapping_required');
  const historyReady=await historyTopologyNamespace(db)==='installed',allocationReady=await reallocationNamespace(db)==='installed';
  const old=historyReady?await db.prepare("SELECT op,old_body,old_qty,old_version,variant_key,colors FROM bo_variant_history_retired WHERE product_id=?").bind(productId).first():null;
  const split=allocationReady?await db.prepare("SELECT op,old_body,old_qty,old_version,variant_key,colors FROM bo_variant_reallocation_retired WHERE product_id=?").bind(productId).first():null;
  require(!!old!==!!split,'legacy_item_mapping_required');
  const retired=old??split;
  require(retired&&retired.variant_key===''&&(old?retired.old_qty===0&&retired.old_version===1:retired.old_qty>0&&retired.old_version>=1)&&JSON.parse(retired.old_body).id===productId&&JSON.parse(retired.old_body).sku===l.sku,'legacy_item_mapping_required');
  const receipt=await db.prepare("SELECT intent,result FROM bo_admin_receipts WHERE id=?").bind(retired.op).first();
  require(receipt&&(old?JSON.parse(receipt.intent).type==='variant_topology_history_convert'&&await verifyHistoryTopologyReceipt(db,JSON.parse(receipt.intent),JSON.parse(receipt.result)):JSON.parse(receipt.intent).type==='variant_topology_reallocate'&&await verifyReallocationReceipt(db,JSON.parse(receipt.intent),JSON.parse(receipt.result))),'legacy_item_mapping_required');
  const prev=unresolved.get(productId)??{qty:0,mapped:0,colors:JSON.parse(retired.colors).map(x=>x.name)};prev.qty+=l.qty;require(qty(prev.qty),'legacy_item_mapping_required');unresolved.set(productId,prev);
 }
 for(const m of mappings??[]){
  require(exact(m,['productId','variantKey','qty'])&&sid(m.productId)&&typeof m.variantKey==='string'&&m.variantKey.length>0&&norm(m.variantKey)===m.variantKey&&qty(m.qty)&&m.qty>0,'legacy_item_mapping_required');
  const entry=unresolved.get(m.productId),k=key(m);require(entry&&!seen.has(k)&&entry.colors.includes(m.variantKey),'legacy_item_mapping_required');seen.add(k);
  require(await db.prepare('SELECT qty FROM bo_stock WHERE product_id=? AND variant_key=?').bind(m.productId,m.variantKey).first(),'legacy_item_mapping_required');
  entry.mapped+=m.qty;require(entry.mapped<=entry.qty,'legacy_item_mapping_required');add(m.productId,m.variantKey,m.qty);
 }
 for(const u of unresolved.values())require(u.mapped===u.qty,'legacy_item_mapping_required');
 require(mappings===null||unresolved.size>0,'legacy_item_mapping_required');
 return [...result.values()];
}
export async function buildLegacyAction(db,c,now,movement){
 const v=await legacyOrderView(db,c.orderId);
 require(c.expectedVersion===v.version,'legacy_order_changed');
 let state=v.state,paymentEvidence;
 if(c.type==='legacy_close_historical'){
  require(v.disposition==='deferred_pending'&&v.version===-1&&exact(c,['id','type','orderId','expectedVersion','resolution','confirmedPreviouslyAccounted','evidence'])&&c.confirmedPreviouslyAccounted===true&&evidence(c.evidence)&&['settled_before_opening','returned_before_opening'].includes(c.resolution),'legacy_historical_resolution_unverified');
  // Explicit owner review of history only; no inferred cash, credited stock,
  // refund, wallet or points. A historical return's amounts remain unknown.
  state={status:c.resolution==='settled_before_opening'?'settled':'returned_closed',paymentReview:'historical_owner_confirmed',demand:[],received:[],returnStatus:c.resolution==='returned_before_opening'?'historical_closed':null,returnFinancialReview:false,settledAmount:null,historicalResolution:true,at:now,evidence:c.evidence};
 }else if(c.type==='legacy_enroll'){
  const deferred=v.disposition==='deferred_pending';
  const hasMapping=Object.hasOwn(c,'colorMappings')||Object.hasOwn(c,'confirmLegacyColorMapping');
  const fields=['id','type','orderId','expectedVersion','physicalStatus','paymentReview','evidence',...(deferred?['openingTreatment','priorReturnsConfirmedNone']:[]),...(hasMapping?['colorMappings','confirmLegacyColorMapping']:[])];
  require(exact(c,fields)&&v.version===-1&&evidence(c.evidence),'legacy_enrollment_invalid');
  require(['uncollected_cod','payment_review'].includes(c.paymentReview)&&(c.paymentReview!=='uncollected_cod'||v.source.payment==='COD'&&amount(v.source.total)&&v.source.total>0),'legacy_payment_review_required');
  require(!hasMapping||c.confirmLegacyColorMapping===true&&Array.isArray(c.colorMappings),'legacy_item_mapping_required');
  const lines=await demand(db,v.source,hasMapping?c.colorMappings:null);
  if(deferred){
   require(c.priorReturnsConfirmedNone===true&&['packed','dispatched','delivered'].includes(c.physicalStatus)&&['excluded_from_opening','counted_and_reserve_now'].includes(c.openingTreatment),'legacy_physical_status_unverified');
   // Already segregated/dispatched implies no count movement. If still
   // sellable at opening, reserve the exact demand once on owner approval.
   if(c.openingTreatment==='counted_and_reserve_now'){
    require(c.physicalStatus==='packed','legacy_physical_status_unverified');
    for(const line of lines)await movement(line.productId,line.variantKey,-line.qty,null,'legacy_owner_confirmed_counted_reservation');
   }
  }else require((v.disposition==='segregated_not_sellable'&&c.physicalStatus==='packed')||(v.disposition==='shipped_or_removed'&&['dispatched','delivered'].includes(c.physicalStatus)),'legacy_physical_status_unverified');
  state={status:c.physicalStatus,paymentReview:c.paymentReview,demand:lines,received:[],returnStatus:null,returnFinancialReview:false,settledAmount:null,openingTreatment:deferred?c.openingTreatment:'excluded_from_opening',at:now,evidence:c.evidence};
 }else{
  require(state&&v.version>=0&&evidence(c.evidence)&&!state.historicalResolution,'legacy_enrollment_required');
  const type=c.type;
  if(type==='legacy_dispatch'||type==='legacy_deliver'){
   require(exact(c,['id','type','orderId','expectedVersion','evidence'])&&!state.received.length,'legacy_order_changed');
   require(type==='legacy_dispatch'?state.status==='packed':state.status==='dispatched','legacy_order_changed');
   if(type==='legacy_dispatch'&&v.disposition==='deferred_pending')require((v.source.payment==='COD'&&state.paymentReview==='uncollected_cod')||(v.source.payment!=='COD'&&state.paymentReview==='historical_prepaid_verified'),'legacy_payment_review_required');
   state.status=type==='legacy_dispatch'?'dispatched':'delivered';
  }else if(type==='legacy_verify_payment'){
   require(v.disposition==='deferred_pending'&&exact(c,['id','type','orderId','expectedVersion','provider','receivedAmount','reference','evidence'])&&v.source.payment!=='COD'&&c.provider===v.source.payment&&amount(c.receivedAmount)&&c.receivedAmount>0&&c.receivedAmount===v.source.total&&typeof c.reference==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(c.reference)&&state.paymentReview==='payment_review'&&!state.received.length&&['packed','dispatched','delivered'].includes(state.status),'legacy_payment_review_required');
   require(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_payment_evidence'").first(),'payment_evidence_schema_required');
   paymentEvidence={reference:c.reference,orderId:c.orderId,direction:'payment',amount:c.receivedAmount,provider:c.provider};
   state.paymentReview='historical_prepaid_verified';
  }else if(type==='legacy_confirm_uncollected_cod'){
   require(v.disposition==='deferred_pending'&&exact(c,['id','type','orderId','expectedVersion','evidence','confirmedNotCollected'])&&c.confirmedNotCollected===true&&v.source.payment==='COD'&&state.paymentReview==='payment_review'&&!state.received.length&&['packed','dispatched','delivered'].includes(state.status),'legacy_payment_review_required');
   state.paymentReview='uncollected_cod';
  }else if(type==='legacy_settle_cod'){
   require(exact(c,['id','type','orderId','expectedVersion','evidence','receivedAmount'])&&state.status==='delivered'&&!state.received.length&&state.paymentReview==='uncollected_cod'&&v.source.payment==='COD'&&amount(c.receivedAmount)&&c.receivedAmount>0&&c.receivedAmount===v.source.total,'cod_settlement_unverified');
   state.status='settled';state.settledAmount=c.receivedAmount;state.paymentReview='cod_settled';
  }else if(type==='legacy_close_uncollected_return'){
   require(exact(c,['id','type','orderId','expectedVersion','evidence','confirmedNoRefundDue'])&&state.status==='returned_review'&&state.returnStatus==='complete'&&state.paymentReview==='uncollected_cod'&&state.settledAmount===null&&v.source.payment==='COD'&&c.confirmedNoRefundDue===true,'legacy_financial_review_required');
   state.status='returned_closed';state.paymentReview='not_collected_returned';state.returnFinancialReview=false;
  }else if(type==='legacy_return_intake'){
   require(exact(c,['id','type','orderId','expectedVersion','evidence','reason','rows'])&&['packed','dispatched','delivered','settled'].includes(state.status)&&state.returnStatus!=='complete'&&['buyer_refused','damaged_in_transit','customer_return','other'].includes(c.reason)&&Array.isArray(c.rows)&&c.rows.length>0&&c.rows.length<=100,'invalid_return_intake');
   const seen=new Set();
   for(const r of c.rows){
    require(exact(r,['productId','variantKey','sellable','damaged'])&&qty(r.sellable)&&qty(r.damaged)&&r.sellable+r.damaged>0,'invalid_return_intake');
    const k=key(r),d=state.demand.find(l=>key(l)===k);require(d&&!seen.has(k),'legacy_item_mapping_required');seen.add(k);
    let prev=state.received.find(l=>key(l)===k);if(!prev){prev={productId:r.productId,variantKey:r.variantKey,sellable:0,damaged:0};state.received.push(prev);}
    require(prev.sellable+prev.damaged+r.sellable+r.damaged<=d.qty,'return_quantity_exceeds_order');prev.sellable+=r.sellable;prev.damaged+=r.damaged;
    if(r.sellable)await movement(r.productId,r.variantKey,r.sellable,null,'legacy_post_cutoff_inspected_return');
   }
   state.returnStatus=state.received.reduce((n,x)=>n+x.sellable+x.damaged,0)===state.demand.reduce((n,x)=>n+x.qty,0)?'complete':'partial';
   state.lastReturnReason=c.reason;
   // Old orders may have had benefits/fees not in the imported record. Owner
   // must reconcile finances separately; never infer an old refund/reversal.
   state.returnFinancialReview=true;
   if(state.returnStatus==='complete')state.status='returned_review';
  }else throw Error('unknown_legacy_command');
  state.at=now;state.evidence=c.evidence;
 }
 const returnSellable=state.received.reduce((n,r)=>n+r.sellable,0),returnDamaged=state.received.reduce((n,r)=>n+r.damaged,0);
 return {update:{id:c.orderId,version:v.version,state},...(paymentEvidence?{paymentEvidence}:{}),result:{orderId:c.orderId,version:v.version+1,orderStatus:state.status,returnStatus:state.returnStatus,returnSellable,returnDamaged,returnFinancialReview:state.returnFinancialReview}};
}
export function projectLegacyOrder(source,state){
 if(!state)return source;
 const labels={packed:'ထုပ်ပိုးပြီး',dispatched:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',delivered:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',settled:'ငွေစာရင်းရှင်းပြီး (COD Settled)',returned_review:'Return စစ်ဆေးလက်ခံပြီး (ငွေစာရင်းစစ်ရန်)',returned_closed:'ပစ္စည်းငြင်းပယ်/Cancel (Returned)'};
 return {...source,status:labels[state.status]??source.status,legacyOrder:true,legacyOriginalStatus:source.status,paymentState:state.paymentReview,
  ...(state.settledAmount!==null?{codCollected:state.settledAmount}:{}),returnStatus:state.returnStatus,...(state.historicalResolution?{historicalResolution:true,historicalReturnUnquantified:state.returnStatus==='historical_closed'}:{returnSellable:state.received.reduce((n,r)=>n+r.sellable,0),returnDamaged:state.received.reduce((n,r)=>n+r.damaged,0)}),returnFinancialReview:state.returnFinancialReview};
}
