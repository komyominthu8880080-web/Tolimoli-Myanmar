import {dashboardSummary} from './dashboard-summary.mjs';
import {buildLegacyAction,legacyOrderView} from './bounded-legacy-orders.mjs';
import {isPrepaidOnly} from './payment-policy.mjs';
// Row-scoped Admin writer for the isolated bounded D1 candidate. Only the
// server constructs the guarded plan; clients never submit plan/SQL fields.
import {BUSINESS_ORIGIN,assertActor,releaseActive} from './release-gate.mjs';
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const money=x=>Number.isSafeInteger(x)&&x>=0;
const qty=x=>money(x)&&x<=1000000;
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(o,k)=>obj(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const norm=x=>typeof x==='string'&&x.length<=120?x.normalize('NFC'):null;
const require=(t,c)=>{if(!t)throw Error(c);};
const no=(status,code)=>({ok:false,status,code});
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const fields=['sku','name','name_en','description','desc','price','cost','originalPrice','category','categories','suppliers','images','image','youtube','facebook','telegram','tiktok','isHidden','isNonCod','isPromo','discountReason','weight','expiryDate','length','width','girth','video','videos'];
function validateFields(x){
 require(obj(x)&&Object.keys(x).length>0&&Object.keys(x).every(k=>fields.includes(k)),'invalid_metadata');
 for(const [k,v] of Object.entries(x)){
  if(['price','cost','originalPrice'].includes(k))require(money(v)||(k==='originalPrice'&&v===''),'invalid_metadata');
  else if(['isHidden','isNonCod','isPromo'].includes(k))require(typeof v==='boolean','invalid_metadata');
  else if(['categories','suppliers','images','videos'].includes(k))require(Array.isArray(v)&&v.length<=50&&v.every(s=>typeof s==='string'&&s.length<=2000),'invalid_metadata');
  else require(typeof v==='string'&&v.length<=5000&&(k!=='name'||v.trim()),'invalid_metadata');
 }
}
async function build(db,c,now){
 const plan={stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[]},result={id:c.id};
 const rows=new Map(),docMap=new Map();
 async function doc(kind,key){
  require(sid(key),'invalid_key');const idx=kind+'/'+key;if(docMap.has(idx))return docMap.get(idx);
  const d=await db.prepare('SELECT version,body FROM bo_documents WHERE kind=? AND key=?').bind(kind,key).first();
  require(d,'mapping_missing');const r={kind,key,version:d.version,body:JSON.parse(d.body)};docMap.set(idx,r);return r;
 }
 function saveDoc(d){if(!plan.docs.includes(d))plan.docs.push(d);}
 async function movement(productId,variantKey,delta,expectedVersion,reason,counted){
  require(sid(productId)&&norm(variantKey)!==null&&typeof reason==='string'&&reason.trim()&&reason.length<=240,'invalid_stock_movement');
  variantKey=norm(variantKey);const k=JSON.stringify([productId,variantKey]);
  require(!rows.has(k),'duplicate_count_row');rows.set(k,true);
  const p=await doc('product',productId);require(p.body.stockArchived!==true,'product_archived');
  const s=await db.prepare('SELECT qty,version FROM bo_stock WHERE product_id=? AND variant_key=?').bind(productId,variantKey).first();
  require(s,'stock_mapping_missing');
  if(expectedVersion!==null)require(money(expectedVersion)&&s.version===expectedVersion,'stock_changed');
  if(counted!==undefined){require(qty(counted),'invalid_count');delta=counted-s.qty;}
  require(Number.isSafeInteger(delta)&&qty(s.qty+delta),'stock_unavailable');
  plan.stock.push({productId,variantKey,delta,expectedVersion,reason});
 }
 async function order(id,version){
  require(sid(id)&&money(version),'invalid_order');
  const r=await db.prepare('SELECT o.body,s.status,s.version,s.received,COALESCE(x.demand,c.demand) demand,c.finance FROM bo_orders o JOIN bo_order_state s ON s.id=o.id JOIN bo_receipts c ON c.id=o.id LEFT JOIN bo_order_demand_override x ON x.id=o.id WHERE o.id=? AND o.historical=0').bind(id).first();
  require(r,'historical_order_requires_reconciliation');require(r.version===version,'order_changed');
  return {id,version,beforeStatus:r.status,status:r.status,body:JSON.parse(r.body),received:JSON.parse(r.received),demand:JSON.parse(r.demand),finance:JSON.parse(r.finance)};
 }
 async function reverseFinance(o){
  const f=o.finance;
  require(o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery','financial_refund_required');
  if(f.memberCode!==null&&(f.walletUsed||f.pointsUsed)){
   const d=await doc('member',f.memberCode);
   require(money(d.body.walletCredit)&&money(d.body.points)&&money(d.body.walletCredit+f.walletUsed)&&money(d.body.points+f.pointsUsed),'financial_refund_required');
   d.body.walletCredit+=f.walletUsed;d.body.points+=f.pointsUsed;saveDoc(d);
  }
  if(f.couponKey!==null){
   const d=await doc('coupon',f.couponKey),used=d.body.used??d.body.usedCount;
   require(d.body.code===f.couponCode&&money(used)&&used>=1&&(d.body.used===undefined||d.body.usedCount===undefined||d.body.used===d.body.usedCount),'financial_refund_required');
   if(d.body.usedCount!==undefined)d.body.usedCount=used-1;d.body.used=used-1;saveDoc(d);
  }
 }
 const type=c.type;
 if(['legacy_enroll','legacy_close_historical','legacy_verify_payment','legacy_confirm_uncollected_cod','legacy_dispatch','legacy_deliver','legacy_settle_cod','legacy_return_intake','legacy_close_uncollected_return'].includes(type)){
  const legacy=await buildLegacyAction(db,c,now,movement);plan.legacy=legacy.update;if(legacy.paymentEvidence)plan.paymentEvidence=legacy.paymentEvidence;Object.assign(result,legacy.result);
 }else if(type==='adjust'){
  require(exact(c,['id','type','productId','variantKey','delta','expectedVersion','reason'])&&Number.isSafeInteger(c.delta)&&c.delta!==0&&money(c.expectedVersion),'invalid_adjustment');
  await movement(c.productId,c.variantKey,c.delta,c.expectedVersion,c.reason);
 }else if(type==='count'){
  require(exact(c,['id','type','rows'])&&Array.isArray(c.rows)&&c.rows.length>0&&c.rows.length<=500,'invalid_count');
  // Batched query avoids hundreds of D1 round trips during physical count.
  const seen=new Set(),keys=c.rows.map(r=>{require(exact(r,['productId','variantKey','counted','expectedVersion'])&&sid(r.productId)&&norm(r.variantKey)!==null&&qty(r.counted)&&money(r.expectedVersion),'invalid_count');const k=JSON.stringify([r.productId,norm(r.variantKey)]);require(!seen.has(k),'duplicate_count_row');seen.add(k);return {...r,variantKey:norm(r.variantKey)};});
  const read=await db.prepare("SELECT s.product_id,s.variant_key,s.qty,s.version,json_extract(d.body,'$.stockArchived') archived FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id WHERE (s.product_id,s.variant_key) IN(SELECT json_extract(value,'$.productId'),json_extract(value,'$.variantKey') FROM json_each(?))").bind(JSON.stringify(keys)).all();
  const byKey=new Map(read.results.map(r=>[JSON.stringify([r.product_id,r.variant_key]),r]));
  for(const r of keys){const s=byKey.get(JSON.stringify([r.productId,r.variantKey]));require(s&&!s.archived&&s.version===r.expectedVersion,'stock_changed');plan.stock.push({productId:r.productId,variantKey:r.variantKey,delta:r.counted-s.qty,expectedVersion:r.expectedVersion,reason:'physical_sellable_count'});}
 }else if(type==='metadata'||type==='catalog_edit'){
  require(exact(c,['id','type','productId','expectedMetadataVersion','fields',...(type==='catalog_edit'?['counts',...(Object.hasOwn(c,'addColors')?['addColors']:[])]:[])])&&money(c.expectedMetadataVersion),'invalid_metadata');
  validateFields(c.fields);const p=await doc('product',c.productId);require(p.version===c.expectedMetadataVersion&&p.body.stockArchived!==true,'catalog_changed');
  if(type==='catalog_edit'){
   require(Array.isArray(c.counts)&&c.counts.length<=20,'invalid_count');
   for(const r of c.counts){require(exact(r,['variantKey','counted','expectedVersion'])&&money(r.expectedVersion),'invalid_count');await movement(c.productId,r.variantKey,0,r.expectedVersion,'explicit_catalog_count',r.counted);}
  }
  if(c.addColors!==undefined){
   require(type==='catalog_edit'&&Array.isArray(c.addColors)&&c.addColors.length>0&&c.addColors.length<=20&&Array.isArray(p.body.colors)&&p.body.colors.length>0,'variant_topology_requires_separate_review');
   const existing=p.body.colors.map(norm),added=c.addColors.map(norm);
   require(added.every(x=>x!==null&&x.trim()===x&&x.length>0&&!existing.includes(x))&&new Set(added).size===added.length&&existing.length+added.length<=20,'invalid_variant');
   for(const variantKey of added)plan.variantAdd.push({productId:c.productId,variantKey});
   p.body.colors=[...existing,...added];
  }
  Object.assign(p.body,c.fields);saveDoc(p);Object.assign(result,{productId:p.key,metadataVersion:p.version+1});
 }else if(type==='create_product'){
  require(exact(c,['id','type','productId','fields','colors'])&&sid(c.productId)&&Array.isArray(c.colors)&&c.colors.length<=20&&c.colors.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0&&norm(x)!==null),'invalid_create');
  validateFields(c.fields);require(typeof c.fields.name==='string'&&money(c.fields.price)&&money(c.fields.cost),'invalid_create');
  const variants=c.colors.length?c.colors.map(norm):[''];require(new Set(variants).size===variants.length,'duplicate_variant');
  plan.create.push({id:c.productId,body:{...c.fields,id:c.productId,colors:c.colors.length?variants:[],isHidden:true},variants});result.productId=c.productId;result.metadataVersion=0;
 }else if(type==='edit_order_contact'||type==='edit_plain_cod_items'){
  require(exact(c,['id','type','orderId','expectedVersion','details',...(type==='edit_plain_cod_items'?['items','expectedTotal']:[])])&&exact(c.details,['customer','phone','address'])&&Object.values(c.details).every(v=>typeof v==='string'&&v.trim()&&v.length<=400),'invalid_order_details');
  const o=await order(c.orderId,c.expectedVersion);
  require(['pending','packed'].includes(o.status),'order_changed');
  if(type==='edit_plain_cod_items'){
   require(o.status==='pending'&&o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&o.body.plainCodVerified===true&&['discount','discountAmount','walletUsed','vipDiscount','couponDiscount','vipDelivery','couponDelivery','pointsUsed'].every(k=>o.body[k]===0)&&!o.body.focGift&&!o.body.couponCode&&money(o.body.deliveryFee)&&o.body.deliveryFee===o.body.deliFee,'financial_adjustment_required');
   require(Array.isArray(c.items)&&c.items.length>0&&c.items.length<=20&&money(c.expectedTotal),'invalid_order_edit');
   const next=[],items=[],deltaMap=new Map();let sub=0;
   for(const l of o.demand)deltaMap.set(JSON.stringify([l.productId,l.variantKey]),{...l,delta:l.qty});
   const seen=new Set();
   for(const l of c.items){
    require(exact(l,['productId','variantKey','qty'])&&sid(l.productId)&&norm(l.variantKey)!==null&&qty(l.qty)&&l.qty>0,'invalid_order_edit');
    const variantKey=norm(l.variantKey),key=JSON.stringify([l.productId,variantKey]);require(!seen.has(key),'duplicate_order_line');seen.add(key);
    const p=await doc('product',l.productId);require(!p.body.stockArchived&&!p.body.isHidden&&!isPrepaidOnly(p.body)&&money(p.body.price)&&p.body.price>0,'product_not_eligible_for_cod');
    const line=await db.prepare('SELECT qty FROM bo_stock WHERE product_id=? AND variant_key=?').bind(l.productId,variantKey).first();require(line,'stock_mapping_missing');
    if(!plan.guards.some(g=>g.key===p.key&&g.kind===p.kind))plan.guards.push({kind:p.kind,key:p.key,version:p.version});
    sub+=p.body.price*l.qty;require(money(sub),'invalid_amount');
    next.push({productId:l.productId,variantKey,qty:l.qty});items.push({id:l.productId,color:variantKey,qty:l.qty,price:p.body.price,name:p.body.name??'',sku:p.body.sku??''});
    deltaMap.set(key,{productId:l.productId,variantKey,delta:(deltaMap.get(key)?.delta??0)-l.qty});
   }
   const total=sub+o.body.deliveryFee;require(money(total)&&total===c.expectedTotal,'authoritative_quote_required');
   for(const l of deltaMap.values())if(l.delta!==0)await movement(l.productId,l.variantKey,l.delta,null,'order_edit_net_reservation');
   o.newDemand=next;Object.assign(o.body,{items,subTotal:sub,subtotal:sub,total});
   result.total=total;
  }
  Object.assign(o.body,c.details);delete o.demand;delete o.finance;plan.orders.push(o);Object.assign(result,{orderId:o.id,version:o.version+1,orderStatus:o.status});
 }else if(['verify_prepaid_payment','record_prepaid_refund'].includes(type)){
  require(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_payment_evidence'").first(),'payment_evidence_schema_required');
  require(exact(c,['id','type','orderId','expectedVersion','provider','amount','reference','evidence'])&&money(c.amount)&&c.amount>0&&typeof c.reference==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(c.reference)&&typeof c.evidence==='string'&&c.evidence.trim()&&c.evidence.length<=400,'invalid_payment_evidence');
  const o=await order(c.orderId,c.expectedVersion);
  require(o.body.payment!=='COD'&&o.body.payment===c.provider&&c.amount===o.body.total,'payment_amount_unverified');
  const direction=type==='verify_prepaid_payment'?'payment':'refund';
  // Evidence is an owner-confirmed external transaction observation; the
  // server never initiates a transfer or treats a customer's screenshot as proof.
  if(direction==='payment'){
   require(o.status==='pending'&&o.body.paymentState==='awaiting_verification'&&!o.body.prepaidReceived,'payment_already_resolved');
   Object.assign(o.body,{paymentState:'prepaid_verified',prepaidReceived:c.amount,prepaidVerifiedAt:now});
  }else{
   require(o.body.paymentState==='prepaid_verified'&&o.body.prepaidReceived===c.amount&&o.body.returnComplete===true&&o.body.returnFinancialReview===true&&!o.finance.walletUsed&&!o.finance.pointsUsed&&!o.finance.couponKey,'refund_review_required');
   o.status='cancelled';
   Object.assign(o.body,{status:'ပစ္စည်းငြင်းပယ်/Cancel (Returned)',paymentState:'prepaid_refund_recorded',prepaidRefunded:c.amount,prepaidRefundAt:now,returnFinancialReview:false});
  }
  plan.paymentEvidence={orderId:o.id,direction,amount:c.amount,provider:c.provider,reference:c.reference};
  delete o.finance;delete o.demand;plan.orders.push(o);Object.assign(result,{orderId:o.id,version:o.version+1,paymentState:o.body.paymentState,recordedAmount:c.amount});
 }else if(['pack','dispatch','cancel','return_intake','settle_cod','order_status','bulk_status'].includes(type)){
  const keys=type==='bulk_status'?['id','type','rows','status']:['id','type','orderId','expectedVersion',...(type==='return_intake'?['rows',...(Object.hasOwn(c,'reason')?['reason']:[]) ]:type==='settle_cod'?['receivedAmount']:type==='order_status'?['status','details']:[])];
  require(exact(c,keys),'invalid_order_command');
  const orderRows=type==='bulk_status'?c.rows:[{orderId:c.orderId,expectedVersion:c.expectedVersion}];
  require(Array.isArray(orderRows)&&orderRows.length>0&&orderRows.length<=20,'invalid_order_batch');
  const seen=new Set();
  for(const r of orderRows){
   require(exact(r,['orderId','expectedVersion'])&&!seen.has(r.orderId),'invalid_order_batch');seen.add(r.orderId);
   const o=await order(r.orderId,r.expectedVersion);
   let action=type;
   if(['order_status','bulk_status'].includes(type)){
    action=({'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး':'dispatch','ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး':'deliver','ပစ္စည်းငြင်းပယ်/Cancel (Returned)':'cancel'})[c.status];require(action,'status_requires_separate_workflow');
   }
   if(action==='pack'){require(o.status==='pending','order_changed');require(o.body.payment==='COD'||o.body.paymentState==='prepaid_verified','prepaid_payment_unverified');o.status='packed';o.body.status='ထုပ်ပိုးပြီး';}
   else if(action==='dispatch'){require(['pending','packed'].includes(o.status),'order_changed');require(o.body.payment==='COD'||o.body.paymentState==='prepaid_verified','prepaid_payment_unverified');o.status='dispatched';o.body.status='ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး';}
   else if(action==='deliver'){require(o.status==='dispatched'&&!o.received.length,'order_changed');o.status='delivered';o.body.status='ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး';}
   else if(action==='cancel'){
    require(['pending','packed'].includes(o.status),'physical_return_required');await reverseFinance(o);
    for(const l of o.demand){
     // Merge same SKU across a bulk cancel, but never overwrite a current stock count.
     const existing=plan.stock.find(x=>x.productId===l.productId&&x.variantKey===l.variantKey);
     if(existing){existing.delta+=l.qty;require(qty(existing.delta),'stock_unavailable');}
     else await movement(l.productId,l.variantKey,l.qty,null,'release_reserved_stock');
    }
    o.status='cancelled';o.body.status='ပစ္စည်းငြင်းပယ်/Cancel (Returned)';o.body.paymentState='cancelled';
   }else if(action==='return_intake'){
    if(o.body.returnComplete)throw Error('return_quantity_exceeds_order');
    require(['dispatched','delivered','settled'].includes(o.status)&&Array.isArray(c.rows)&&c.rows.length&&c.rows.length<=20,'invalid_return_intake');
    const reason=c.reason;
    require(['buyer_refused','damaged_in_transit','customer_return','other'].includes(reason),'invalid_return_reason');
    const seenLines=new Set();
    for(const l of c.rows){
     require(exact(l,['productId','variantKey','sellable','damaged'])&&qty(l.sellable)&&qty(l.damaged)&&l.sellable+l.damaged>0,'invalid_return_intake');
     const k=JSON.stringify([l.productId,norm(l.variantKey)]);require(!seenLines.has(k),'duplicate_return_line');seenLines.add(k);
     const sold=o.demand.find(x=>JSON.stringify([x.productId,x.variantKey])===k);
     let prev=o.received.find(x=>JSON.stringify([x.productId,x.variantKey])===k);
     if(!prev){prev={productId:l.productId,variantKey:norm(l.variantKey),sellable:0,damaged:0};o.received.push(prev);}
     require(sold&&prev.sellable+prev.damaged+l.sellable+l.damaged<=sold.qty,'return_quantity_exceeds_order');
     prev.sellable+=l.sellable;prev.damaged+=l.damaged;
     if(l.sellable)await movement(l.productId,l.variantKey,l.sellable,null,'inspected_sellable_return');
    }
    const expected=o.demand.reduce((n,l)=>n+l.qty,0),received=o.received.reduce((n,l)=>n+l.sellable+l.damaged,0);
    o.body.returnComplete=received===expected;
    o.body.returnStatus=o.body.returnComplete?'complete':'partial';
    o.body.returnSellable=o.received.reduce((n,l)=>n+l.sellable,0);
    o.body.returnDamaged=o.received.reduce((n,l)=>n+l.damaged,0);
    o.body.lastReturnReason=reason;
    // Full refused unpaid plain COD: nothing has been collected. Do not
    // treat a paid, settled or benefit-bearing return as a refund.
    const f=o.finance,plainUnpaid=o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&o.status==='dispatched'&&!o.body.codCollected&&!f.walletUsed&&!f.pointsUsed&&!f.couponKey;
    o.body.returnFinancialReview=!(plainUnpaid&&o.body.returnComplete);
    if(plainUnpaid&&o.body.returnComplete){o.status='cancelled';o.body.status='ပစ္စည်းငြင်းပယ်/Cancel (Returned)';o.body.paymentState='not_collected_returned';}
    Object.assign(result,{returnStatus:o.body.returnStatus,returnSellable:o.body.returnSellable,returnDamaged:o.body.returnDamaged,returnFinancialReview:o.body.returnFinancialReview});
   }else if(action==='settle_cod'){
    require(o.status==='delivered'&&!o.received.length&&o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&money(c.receivedAmount)&&c.receivedAmount===o.body.total&&c.receivedAmount>0,'cod_settlement_unverified');
    o.status='settled';Object.assign(o.body,{status:'ငွေစာရင်းရှင်းပြီး (COD Settled)',paymentState:'cod_settled',codCollected:c.receivedAmount,codSettledAt:now});
   }
   if(type==='order_status'){
    require(obj(c.details)&&Object.keys(c.details).every(k=>['busLineName','stationPhone','stationAddress','voucherNo','cancelRemark'].includes(k))&&Object.values(c.details).every(v=>typeof v==='string'&&v.length<=400),'invalid_voucher_details');Object.assign(o.body,c.details);
   }
   delete o.finance;delete o.demand;plan.orders.push(o);
   Object.assign(result,{orderId:o.id,version:o.version+1,orderStatus:o.status});
  }
  result.updated=orderRows.length;
 }else require(false,'unknown_command');
 return {plan,result};
}
export async function boundedAdmin({db,origin,mode,actor,command:c,now=Date.now()}){
 if(origin!==BUSINESS_ORIGIN||mode!=='rehearsal-candidate'||!assertActor(actor,'owner')||!sid(actor.uid)||!obj(c))return no(403,'owner_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(c.type==='operation_recover'){
   if(!exact(c,['type','id'])||!/^OP-[a-f0-9]{32}$/.test(c.id))return no(400,'invalid_command');
   const row=await db.prepare('SELECT uid,result FROM bo_admin_receipts WHERE id=?').bind(c.id).first();
   if(!row||row.uid!==actor.uid)return no(404,'operation_not_found');
   const movements=await db.prepare('SELECT product_id productId,variant_key variantKey,before_qty before,after_qty after,version,reason FROM bo_admin_movements WHERE receipt_id=?').bind(c.id).all();
   return {ok:true,status:200,...JSON.parse(row.result),events:movements.results.map(x=>({...x,delta:x.after-x.before})),replayed:true};
  }
  if(c.type==='product_view'){
   if(!exact(c,['type','productId'])||!sid(c.productId))return no(400,'invalid_product');
   const r=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
   if(!r)return no(404,'product_not_found');
   const lines=(await db.prepare('SELECT variant_key variantKey,qty available,version FROM bo_stock WHERE product_id=? ORDER BY variant_key').bind(c.productId).all()).results;
   if(!lines.length)return no(409,'stock_mapping_missing');
   const p=JSON.parse(r.body),variants=lines[0].variantKey!==''?lines.map(x=>({color:x.variantKey,qty:x.available})):[];
   return {ok:true,status:200,product:{...p,stock:lines.reduce((n,x)=>n+x.available,0),colorVariants:variants,colors:variants.map(x=>x.color)},metadataVersion:r.version,rows:lines.map(x=>({...x,productId:c.productId,metadataVersion:r.version}))};
  }
  // Owner-only paginated history; archived copies are never counted as sales.
  if(c.type==='history_orders'||c.type==='history_members'){
   if(!exact(c,['type','after'])||!(c.after===''||sid(c.after)))return no(400,'invalid_cursor');
   const isOrders=c.type==='history_orders';
   const query=isOrders?"SELECT o.id AS key,o.body,s.state FROM bo_orders o LEFT JOIN bo_legacy_state s ON o.id=s.id WHERE o.historical=1 AND o.id>? ORDER BY o.id LIMIT 51":"SELECT key,body FROM bo_documents WHERE kind='member' AND key>? ORDER BY key LIMIT 51";
   const found=(await db.prepare(query).bind(c.after).all()).results, rows=found.slice(0,50).map(r=>{
    const v=JSON.parse(r.body);
    if(isOrders)return {orderId:r.key,customer:v.customer??'',phone:v.phone??'',date:v.date??v.createdAtFormatted??'',total:v.total??null,payment:v.payment??'',historicalStatus:v.status??'',reviewedStatus:r.state?JSON.parse(r.state).status:null};
    return {memberCode:r.key,name:v.name??'',phone:v.phone??'',walletCredit:v.walletCredit??null,points:v.points??null,orderCount:v.orderCount??null,totalSpent:v.totalSpent??null,manualTier:v.manualTier??null};
   });
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,rows,next:found.length>50?found[49].key:null};
  }
  if(c.type==='history_order_detail'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare("SELECT o.body,s.state,s.version FROM bo_orders o LEFT JOIN bo_legacy_state s ON o.id=s.id WHERE o.historical=1 AND o.id=?").bind(c.orderId).first();
   if(!r)return no(404,'historical_order_missing');
   const v=JSON.parse(r.body),fields=['id','customer','phone','address','date','createdAtFormatted','township','total','subTotal','subtotal','deliFee','deliveryFee','discount','discountAmount','payment','status','deliveryService','deliveryType','busGate','busLineName','stationAddress','stationPhone','specialNote','cancelRemark','voucherNo'];
   const order=Object.fromEntries(fields.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
   order.items=Array.isArray(v.items)?v.items.map(x=>Object.fromEntries(['id','sku','name','qty','color','price','cost'].filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]))):[];
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,order,reviewedStatus:r.state?JSON.parse(r.state).status:null,version:r.version??-1};
  }
  if(c.type==='legacy_view'){
   if(!exact(c,['type','orderId']))return no(400,'invalid_order');const v=await legacyOrderView(db,c.orderId);return {ok:true,status:200,...v};
  }
  if(c.type==='return_view'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare('SELECT o.body,s.status,s.version,s.received,COALESCE(x.demand,c.demand) demand FROM bo_orders o JOIN bo_order_state s ON s.id=o.id JOIN bo_receipts c ON c.id=o.id LEFT JOIN bo_order_demand_override x ON x.id=o.id WHERE o.id=? AND o.historical=0').bind(c.orderId).first();
   if(!r)return no(404,'historical_order_requires_reconciliation');
   const body=JSON.parse(r.body),received=JSON.parse(r.received);
   if(!['dispatched','delivered','settled'].includes(r.status)||body.returnComplete)return no(409,'physical_return_not_available');
   const lines=JSON.parse(r.demand).map(l=>{const prev=received.find(p=>p.productId===l.productId&&p.variantKey===l.variantKey)??{sellable:0,damaged:0};return {...l,name:body.items?.find(i=>i.id===l.productId&&norm(i.color??'')===l.variantKey)?.name??l.productId,remaining:l.qty-prev.sellable-prev.damaged,receivedSellable:prev.sellable,receivedDamaged:prev.damaged};});
   return {ok:true,status:200,orderId:c.orderId,version:r.version,orderStatus:r.status,lines};
  }
  if(c.type==='order_detail_view'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare('SELECT o.body,s.version,s.status FROM bo_orders o JOIN bo_order_state s ON o.id=s.id WHERE o.id=? AND o.historical=0').bind(c.orderId).first();
   if(!r)return no(404,'historical_order_requires_reconciliation');
   return {ok:true,status:200,order:JSON.parse(r.body),version:r.version,orderStatus:r.status};
  }
  if(c.type==='dashboard_summary'){
   if(!exact(c,['type']))return no(400,'invalid_command');const summary=await dashboardSummary(db);if(!await releaseActive(db))return no(503,'release_not_active');return {ok:true,status:200,summary};
  }
  if(c.type==='inventory_view'){
   const r=await db.prepare("SELECT s.product_id productId,s.variant_key variantKey,s.qty available,s.version,d.version metadataVersion,d.body FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id ORDER BY s.product_id,s.variant_key").all();
   return {status:200,ok:true,rows:r.results.map(({body,...x})=>{const p=JSON.parse(body);return {...x,name:p.name??'',sku:p.sku??'',price:p.price??0,cost:p.cost??0,originalPrice:p.originalPrice??'',isHidden:p.isHidden===true,archived:p.stockArchived===true};})};
  }
  if(c.type==='order_view'){
   const r=await db.prepare('SELECT id orderId,status,version FROM bo_order_state ORDER BY id').all();return {ok:true,status:200,rows:r.results};
  }
  if(!sid(c.id)||!/^OP-[a-f0-9]{32}$/.test(c.id)||canonical(c).length>150000)return no(400,'invalid_command');
  const intent=canonical(c),prior=async()=>db.prepare('SELECT uid,intent,result FROM bo_admin_receipts WHERE id=?').bind(c.id).first();
  const recover=async row=>{
   if(row.uid!==actor.uid||row.intent!==intent)return no(409,'request_id_reused');
   const movements=await db.prepare('SELECT product_id productId,variant_key variantKey,before_qty before,after_qty after,version,reason FROM bo_admin_movements WHERE receipt_id=?').bind(c.id).all();
   return {ok:true,status:200,...JSON.parse(row.result),events:movements.results.map(x=>({...x,delta:x.after-x.before})),replayed:true};
  };
  const old=await prior();if(old)return recover(old);
  const {plan,result}=await build(db,c,now);
  try{
   const r=await db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(c.id,actor.uid,intent,JSON.stringify(plan),JSON.stringify(result),now).run();
   if(r.success!==true)throw Error('write_unconfirmed');
   const stored=await prior();if(!stored)return no(503,'write_not_confirmed_retry_same_key');const saved=await recover(stored);return {...saved,replayed:false};
  }catch(e){const saved=await prior();if(saved)return recover(saved);const m=String(e.message??'').match(/\b(stock_changed|catalog_or_finance_changed|order_changed|legacy_order_changed|legacy_review_required|payment_reference_reused|request_id_reused|quote_changed)\b/);return m?no(409,m[1]):no(503,'write_not_confirmed_retry_same_key');}
 }catch(e){const code=String(e?.message??'');return /^[a-z_]{3,70}$/.test(code)?no(409,code):no(503,'admin_not_confirmed');}
}
