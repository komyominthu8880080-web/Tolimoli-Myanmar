// Production-shaped legacy storage rehearsal; deliberately never mounted on
// the production domain. Atomic root CAS preserves existing data shapes.
import {legacyStockProjection} from './legacy-stock-projection.mjs';
import {reconcileOrderKeys} from './order-key-reconciliation.mjs';
import {isPrepaidOnly} from './quote-policy.mjs';
const scope='tolimoli-legacy-stock-atomic-test-v1';
const validID=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const opID=x=>validID(x)&&x.startsWith('QA-');
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const qty=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
const money=x=>Number.isSafeInteger(x)&&x>=0;
const version=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const entries=x=>Array.isArray(x)||obj(x)?Object.entries(x).filter(([,v])=>v!==null&&v!==undefined):[];
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const fail=(status,code)=>({status,ok:false,code});
const good=(data,replayed=false)=>({status:200,ok:true,...data,replayed});
const hex=s=>Array.from(new TextEncoder().encode(s),v=>v.toString(16).padStart(2,'0')).join('');
const lineKey=(productId,variantKey)=>hex(JSON.stringify([productId,variantKey]));
const exact=(v,keys)=>obj(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const skuRows=root=>legacyStockProjection(root.shop_products);
const target=(root,id)=>entries(root.shop_products).find(([,p])=>p.id===id)?.[1];
const normalizedColor=x=>typeof x==='string'?x.normalize('NFC'):null;
const err=(code)=>{throw Object.assign(Error(code),{code});};
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
function verifyMeta(root){
 const m=root.shop_stock_v2;
 if(!obj(m)||m.scope!==scope||!obj(m.inventory)||!version(m.receiptCount)||!version(m.orderCount))err('stock_v2_scope_required');
 // RTDB elides empty objects; only reconstruct absent maps when the persisted
 // counter proves they were empty. Missing historical receipts fail closed.
 if(m.receipts===undefined&&m.receiptCount===0)m.receipts={};
 if(m.orders===undefined&&m.orderCount===0)m.orders={};
 if(!obj(m.receipts)||!obj(m.orders)||Object.keys(m.receipts).length!==m.receiptCount||Object.keys(m.orders).length!==m.orderCount)err('receipt_ledger_unmatched');
 if(root.shop_orders===undefined&&m.orderCount===0)root.shop_orders={};
 if(!obj(root.shop_orders))err('order_collection_not_canonical');
 return m;
}
// Entirely in-memory baseline; original records are archived, no historical
// return quantities are added. Never seed this from production in QA.
export function prepareLegacyFixture(raw){
 const root=structuredClone(raw);
 if(root?.qa_marker!==scope||root.shop_stock_v2!==undefined)err('synthetic_fixture_required');
 const stock=skuRows(root);if(!stock.ok)err(stock.code);
 const plan=reconcileOrderKeys(root.shop_orders??null,root.order_updates??{});if(plan.decision!=='MATCHED_READ_ONLY')err(plan.code);
 root.shop_stock_v2={scope,inventory:{},receipts:{},orders:{},receiptCount:0,orderCount:0,archive:{rows:plan.archive,keys:plan.originalKeys,shape:plan.originalShape,nullKeys:plan.nullKeys,length:plan.originalLength}};
 for(const line of stock.rows){
  const k=lineKey(line.productId,line.variantKey);
  if(k.length>740)err('variant_key_too_long');
  root.shop_stock_v2.inventory[k]={productId:line.productId,variantKey:line.variantKey,opening:line.recorded,available:line.recorded,version:0};
 }
 root.shop_orders=plan.orders;
 return root;
}
function inventoryAt(root,m,productId,variantKey){
 if(!validID(productId)||typeof variantKey!=='string')err('invalid_inventory_line');
 variantKey=normalizedColor(variantKey);
 const k=lineKey(productId,variantKey),row=own(m.inventory,k);
 if(!row||!version(row.version)||!qty(row.available))err('inventory_mapping_missing');
 const p=target(root,productId);if(!p)err('inventory_mapping_missing');
 const state=skuRows({shop_products:[p]});
 if(!state.ok)err(state.code);
 const present=state.rows.find(r=>r.variantKey===variantKey);
 if(!present||present.recorded!==row.available)err('inventory_drift');
 return {k,row,p,variantKey};
}
function move(root,m,{productId,variantKey,delta,expectedVersion,reason},events){
 const {row,p,k}=inventoryAt(root,m,productId,variantKey);
 if(p.stockArchived===true)err('product_archived');
 if(expectedVersion!==undefined&&row.version!==expectedVersion)err('stock_changed');
 if(!Number.isSafeInteger(delta)||!qty(row.available+delta))err('stock_unavailable');
 if(delta===0)return;
 const before=row.available,after=before+delta,old=row.version;
 // Keep both aliases consistent when legacy stored both. Preserve metadata.
 if(row.variantKey==='')p.stock=after;
 else{
  for(const alias of ['colorVariants','variants']){
   const vs=p[alias];if(vs==null)continue;
   for(const [,v] of entries(vs))if(normalizedColor(v.color)===row.variantKey)v.qty=after;
  }
  p.stock+=delta;
 }
 row.available=after;row.version++;
 events.push({key:k,productId,variantKey:row.variantKey,before,after,delta,reason,version:old+1});
}
function cleanDemand(lines){
 if(!Array.isArray(lines)||lines.length===0||lines.length>100)err('invalid_checkout_demand');
 const found=new Map();
 for(const l of lines){
  if(!exact(l,['productId','variantKey','qty'])||!validID(l.productId)||typeof l.variantKey!=='string'||!qty(l.qty)||l.qty===0)err('invalid_checkout_demand');
  const variantKey=normalizedColor(l.variantKey),k=lineKey(l.productId,variantKey),prior=found.get(k);
  const count=(prior?.qty??0)+l.qty;if(!qty(count))err('invalid_checkout_demand');found.set(k,{productId:l.productId,variantKey,qty:count});
 }
 return [...found.values()].sort((a,b)=>lineKey(a.productId,a.variantKey).localeCompare(lineKey(b.productId,b.variantKey)));
}
const admin=a=>a?.role==='owner'&&validID(a.uid);
function stockOrder(m,id,expectedVersion){
 if(!validID(id)||!version(expectedVersion))err('invalid_order_command');
 const order=own(m.orders,id);if(!order)err('historical_order_requires_reconciliation');
 if(order.version!==expectedVersion)err('order_changed');
 return order;
}
// Finance mutations are allowed only from the trusted snapshot resolver.
// They are written in the same conditional root update as order and stock.
function debitFinance(root,actor,record,f){
 if(!exact(f,['memberCode','walletUsed','pointsUsed','couponKey','couponUsedBefore','couponCode'])||!money(f.walletUsed)||!money(f.pointsUsed)||f.walletUsed!==record.walletUsed||f.pointsUsed!==record.pointsUsed)err('invalid_financial_plan');
 if(f.memberCode!==null){
  if(!validID(f.memberCode)||actor.memberCode!==f.memberCode||actor.memberOwnershipVerified!==true)err('member_identity_required');
  const member=own(root.shop_members??{},f.memberCode);
  if(!member||!money(member.walletCredit)||!money(member.points)||member.walletCredit<f.walletUsed||member.points<f.pointsUsed)err('balance_changed');
  member.walletCredit-=f.walletUsed;member.points-=f.pointsUsed;
 }else if(f.walletUsed||f.pointsUsed)err('member_identity_required');
 if(f.couponKey!==null){
  if(!validID(f.couponKey)||!money(f.couponUsedBefore)||f.couponCode!==record.couponCode)err('invalid_financial_plan');
  const c=own(root.promo_codes??{},f.couponKey);
  if(!c||c.code!==f.couponCode||(c.used??c.usedCount??0)!==f.couponUsedBefore||!money(f.couponUsedBefore+1))err('coupon_changed');
  if(c.usedCount!==undefined)c.usedCount=f.couponUsedBefore+1;
  c.used=f.couponUsedBefore+1;
 }else if(f.couponCode!==null||f.couponUsedBefore!==null||record.couponCode)err('invalid_financial_plan');
 return {...structuredClone(f),reversed:false};
}
function reversePendingFinance(root,order,record){
 const f=order.finance;if(!f)return;
 // External prepaid transfer/refunds require separate verified settlement.
 if(record.payment!=='COD'||record.paymentState!=='collect_on_delivery'||f.reversed)err('financial_refund_required');
 if(f.memberCode!==null){
  const member=own(root.shop_members??{},f.memberCode);
  if(!member||!money(member.walletCredit)||!money(member.points)||!money(member.walletCredit+f.walletUsed)||!money(member.points+f.pointsUsed))err('financial_refund_required');
  member.walletCredit+=f.walletUsed;member.points+=f.pointsUsed;
 }
 if(f.couponKey!==null){
  const c=own(root.promo_codes??{},f.couponKey),used=c?.used??c?.usedCount;
  if(!c||c.code!==f.couponCode||!money(used)||used<1||(c.used!==undefined&&c.usedCount!==undefined&&c.used!==c.usedCount))err('financial_refund_required');
  if(c.usedCount!==undefined)c.usedCount=used-1;
  c.used=used-1;
 }
 f.reversed=true;record.paymentState='cancelled';
}
function apply(root,command,actor,m,prepared,now){
 const events=[],type=command.type;
 let result={id:command.id};
 if(type==='checkout'){
  if(actor.role!=='shopper'||!opID(command.id)||own(root.shop_orders,command.id))err('order_already_exists_or_invalid');
  // Price/benefit/gift/cart inputs come ONLY from a server resolver which must
  // be recomputed against this exact snapshot on every CAS attempt.
  if(!obj(prepared)||!obj(prepared.order)||prepared.order.id!==command.id||
    !money(prepared.order.total)||prepared.order.total!==command.expectedTotal||!Array.isArray(prepared.order.items))err('authoritative_quote_required');
  const lines=cleanDemand(prepared.demand);
  const finance=prepared.finance===undefined?null:debitFinance(root,actor,prepared.order,prepared.finance);
  for(const l of lines)if(target(root,l.productId)?.stockArchived===true)err('product_archived');
  for(const l of lines)move(root,m,{...l,delta:-l.qty,reason:'order_reservation'},events);
  root.shop_orders[command.id]={...structuredClone(prepared.order),status:'အော်ဒါလက်ခံရရှိ (Pending)',serverVerifiedAt:now};
  m.orders[command.id]={status:'pending',version:0,lines,received:{},actorUid:actor.uid,...(finance?{finance}:{})};m.orderCount++;
  result={...result,orderId:command.id,total:prepared.order.total,version:0};
 }else{
  if(!admin(actor))err('owner_required');
  if(type==='adjust'){
   if(!exact(command,['id','type','productId','variantKey','delta','expectedVersion','reason'])||!version(command.expectedVersion)||!Number.isSafeInteger(command.delta)||command.delta===0||typeof command.reason!=='string'||!command.reason.trim()||command.reason.length>220)err('invalid_adjustment');
   move(root,m,command,events);
  }else if(type==='count'){
   if(!exact(command,['id','type','rows'])||!Array.isArray(command.rows)||command.rows.length<1||command.rows.length>500)err('invalid_count');
   const seen=new Set();
   for(const r of command.rows){
    if(!exact(r,['productId','variantKey','counted','expectedVersion'])||!qty(r.counted)||!version(r.expectedVersion))err('invalid_count');
    const {k,row}=inventoryAt(root,m,r.productId,r.variantKey);
    if(seen.has(k))err('duplicate_count_row');seen.add(k);
    move(root,m,{...r,delta:r.counted-row.available,reason:'physical_sellable_count'},events);
   }
  }else if(type==='metadata'||type==='catalog_edit'){
   const keys=['id','type','productId','expectedMetadataVersion','fields',...(type==='catalog_edit'?['counts']:[])];
   if(!exact(command,keys)||!validID(command.productId)||!version(command.expectedMetadataVersion)||!obj(command.fields)||Object.keys(command.fields).some(k=>!['name','description','suppliers','image','images','category','categories','isHidden','youtube','facebook','telegram','tiktok','sku','price','originalPrice','cost'].includes(k)))err('invalid_metadata');
   for(const [k,v] of Object.entries(command.fields)){
    if(['price','originalPrice','cost'].includes(k)){if(!(k==='originalPrice'&&v==='')&&(!Number.isSafeInteger(v)||v<0))err('invalid_metadata');}
    else if(k==='isHidden'){if(typeof v!=='boolean')err('invalid_metadata');}
    else if(['suppliers','images','categories'].includes(k)){if(!Array.isArray(v)||v.length>50||v.some(x=>typeof x!=='string'||x.length>2000))err('invalid_metadata');}
    else if(typeof v!=='string'||v.length>5000||(k==='name'&&!v.trim()))err('invalid_metadata');
   }
   const p=target(root,command.productId);if(!p)err('inventory_mapping_missing');
   const v=p.stockMetadataVersion??0;if(v!==command.expectedMetadataVersion)err('catalog_changed');
   if(p.stockArchived===true)err('product_archived');
   if(type==='catalog_edit'){
    if(!Array.isArray(command.counts)||command.counts.length>100)err('invalid_count');
    const seen=new Set();
    for(const c of command.counts){
     if(!exact(c,['variantKey','counted','expectedVersion'])||!qty(c.counted)||!version(c.expectedVersion))err('invalid_count');
     const {k,row}=inventoryAt(root,m,command.productId,c.variantKey);
     if(seen.has(k))err('duplicate_count_row');seen.add(k);
     move(root,m,{productId:command.productId,...c,delta:c.counted-row.available,reason:'explicit_catalog_count'},events);
    }
   }
   Object.assign(p,structuredClone(command.fields));p.stockMetadataVersion=v+1;
   result={...result,productId:p.id,metadataVersion:p.stockMetadataVersion};
  }else if(type==='archive_product'){
   if(!exact(command,['id','type','productId','expectedMetadataVersion'])||!validID(command.productId)||!version(command.expectedMetadataVersion))err('invalid_metadata');
   const p=target(root,command.productId);if(!p)err('inventory_mapping_missing');
   if((p.stockMetadataVersion??0)!==command.expectedMetadataVersion)err('catalog_changed');
   if(p.stockArchived===true)err('product_archived');
   const state=skuRows({shop_products:[p]});if(!state.ok)err(state.code);
   for(const line of state.rows){
    const {row}=inventoryAt(root,m,p.id,line.variantKey);
    if(row.available!==0)err('stock_not_zero');
   }
   // Preserve IDs and historical links, never delete product or ledger entries.
   // An unresolved historical order blocks archive as well.
   for(const o of Object.values(m.orders)){
    if(o.status!=='cancelled'&&o.lines.some(l=>l.productId===p.id))err('order_reference_requires_retention');
   }
   if(Object.values(root.shop_orders).some(o=>Array.isArray(o?.items)&&o.items.some(i=>i.id===p.id||(p.sku&&i.sku===p.sku))))err('order_reference_requires_retention');
   p.stockArchived=true;p.isHidden=true;p.stockMetadataVersion=(p.stockMetadataVersion??0)+1;
   result={...result,productId:p.id,metadataVersion:p.stockMetadataVersion};
  }else if(type==='edit_order_contact'){
   if(!exact(command,['id','type','orderId','expectedVersion','details'])||!exact(command.details,['customer','phone','address'])||
     Object.values(command.details).some(v=>typeof v!=='string'||!v.trim()||v.length>400))err('invalid_order_details');
   const order=stockOrder(m,command.orderId,command.expectedVersion),record=root.shop_orders[command.orderId];
   if(!record||!['pending','packed'].includes(order.status))err('order_changed');
   Object.assign(record,structuredClone(command.details));order.version++;
   result={...result,orderId:command.orderId,version:order.version};
  }else if(type==='edit_plain_cod_items'){
   if(!exact(command,['id','type','orderId','expectedVersion','items','expectedTotal'])||!money(command.expectedTotal))err('invalid_order_edit');
   const order=stockOrder(m,command.orderId,command.expectedVersion),record=root.shop_orders[command.orderId];
   if(!record||order.status!=='pending')err('order_changed');
   // Only an explicitly verified ordinary COD order can use this edit.
   // Gift, combo, wallet, coupon, paid or ambiguous old orders need a distinct
   // financial adjustment workflow; do not assume missing fields mean free.
   if(record.payment!=='COD'||record.paymentState!=='collect_on_delivery'||record.plainCodVerified!==true||
     !['discount','discountAmount','walletUsed','vipDiscount','couponDiscount','vipDelivery','couponDelivery'].every(k=>record[k]===0)||
     record.focGift||record.couponCode||!money(record.deliveryFee)||record.deliveryFee!==record.deliFee)err('financial_adjustment_required');
   const next=cleanDemand(command.items),old=cleanDemand(order.lines);
   const items=[];let subtotal=0;
   for(const l of next){
    const {p}=inventoryAt(root,m,l.productId,l.variantKey);
    if(p.stockArchived||p.isHidden||isPrepaidOnly(p)||!money(p.price)||p.price===0)err('product_not_eligible_for_cod');
    const amount=p.price*l.qty;if(!money(amount)||!money(subtotal+amount))err('invalid_amount');
    subtotal+=amount;items.push({id:p.id,sku:p.sku??'',name:p.name??'',color:l.variantKey,qty:l.qty,price:p.price});
   }
   const total=subtotal+record.deliveryFee;
   if(!money(total)||total!==command.expectedTotal)err('authoritative_quote_required');
   const deltas=new Map();
   for(const l of old)deltas.set(lineKey(l.productId,l.variantKey),{...l,delta:l.qty});
   for(const l of next){const k=lineKey(l.productId,l.variantKey);deltas.set(k,{...l,delta:(deltas.get(k)?.delta??0)-l.qty});}
   for(const l of deltas.values())move(root,m,{...l,reason:'order_edit_net_reservation'},events);
   order.lines=next;order.version++;
   Object.assign(record,{items,subTotal:subtotal,subtotal,total});
   result={...result,orderId:record.id,version:order.version,total};
  }else if(type==='settle_cod'){
   if(!exact(command,['id','type','orderId','expectedVersion','receivedAmount'])||!money(command.receivedAmount))err('invalid_cod_settlement');
   const order=stockOrder(m,command.orderId,command.expectedVersion),record=root.shop_orders[command.orderId];
   if(!record||order.status!=='delivered'||record.payment!=='COD'||record.paymentState!=='collect_on_delivery'||record.total!==command.receivedAmount||record.total===0)err('cod_settlement_unverified');
   record.paymentState='cod_settled';record.status='ငွေစာရင်းရှင်းပြီး (COD Settled)';
   record.codCollected=command.receivedAmount;record.codSettledAt=now;order.status='settled';order.version++;
   result={...result,orderId:record.id,version:order.version,receivedAmount:command.receivedAmount};
  }else if(type==='bulk_status'||type==='order_status'){
   const allowed=['ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး','ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး','ပစ္စည်းငြင်းပယ်/Cancel (Returned)'];
   if(!allowed.includes(command.status))err('status_requires_separate_workflow');
   const rows=type==='bulk_status'?command.rows:[{orderId:command.orderId,expectedVersion:command.expectedVersion}];
   if(!Array.isArray(rows)||!rows.length||rows.length>100)return err('invalid_order_batch');
   const seen=new Set();
   for(const r of rows){
    if(!exact(r,['orderId','expectedVersion'])||seen.has(r.orderId))err('invalid_order_batch');seen.add(r.orderId);
    const order=stockOrder(m,r.orderId,r.expectedVersion),record=root.shop_orders[r.orderId];
    if(!record)err('order_mapping_missing');
    if(command.status===allowed[0]){
     if(!['pending','packed'].includes(order.status))err('order_changed');
     order.status='dispatched';
    }else if(command.status===allowed[1]){
     if(order.status!=='dispatched')err('order_changed');order.status='delivered';
    }else{
     if(!['pending','packed'].includes(order.status))err('physical_return_required');
     reversePendingFinance(root,order,record);
     for(const l of order.lines)move(root,m,{...l,delta:l.qty,reason:'release_reserved_stock'},events);
     order.status='cancelled';
    }
    record.status=command.status;order.version++;
    if(type==='order_status'){
     if(!obj(command.details)||Object.keys(command.details).some(k=>!['busLineName','stationPhone','stationAddress','voucherNo','cancelRemark'].includes(k))||Object.values(command.details).some(v=>typeof v!=='string'||v.length>400))err('invalid_voucher_details');
     Object.assign(record,command.details);
    }
   }
   result={...result,updated:rows.length};
  }else if(['pack','dispatch','cancel','return_intake'].includes(type)){
   const order=stockOrder(m,command.orderId,command.expectedVersion),record=root.shop_orders[command.orderId];
   if(!record)err('order_mapping_missing');
   if(type==='pack'){if(order.status!=='pending')err('order_changed');order.status='packed';record.status='ထုပ်ပိုးပြီး';}
   if(type==='dispatch'){if(order.status!=='packed')err('order_changed');order.status='dispatched';record.status='ပို့ပြီး';}
   if(type==='cancel'){
    if(['dispatched','delivered'].includes(order.status))err('physical_return_required');
    if(!['pending','packed'].includes(order.status))err('order_changed');
    reversePendingFinance(root,order,record);
     for(const l of order.lines)move(root,m,{...l,delta:l.qty,reason:'release_reserved_stock'},events);
    order.status='cancelled';record.status='Cancelled';
   }
   if(type==='return_intake'){
    if(!['dispatched','delivered','settled'].includes(order.status)||!Array.isArray(command.rows)||!command.rows.length||command.rows.length>100)err('invalid_return_intake');
    const seen=new Set();
    for(const r of command.rows){
     if(!exact(r,['productId','variantKey','sellable','damaged'])||!qty(r.sellable)||!qty(r.damaged)||r.sellable+r.damaged<1)err('invalid_return_intake');
     const {k}=inventoryAt(root,m,r.productId,r.variantKey);
     if(seen.has(k))err('duplicate_return_line');seen.add(k);
     const sold=order.lines.find(l=>lineKey(l.productId,l.variantKey)===k);
     if(!obj(order.received))order.received={};
     const before=own(order.received,k)??{sellable:0,damaged:0};
     if(!sold||before.sellable+before.damaged+r.sellable+r.damaged>sold.qty)err('return_quantity_exceeds_order');
     order.received[k]={sellable:before.sellable+r.sellable,damaged:before.damaged+r.damaged};
     move(root,m,{productId:r.productId,variantKey:r.variantKey,delta:r.sellable,reason:'inspected_sellable_return'},events);
    }
    // Do not invent financial settlement or wallet refund from a stock intake.
   }
   order.version++;result={...result,orderId:command.orderId,version:order.version,status:order.status};
  }else err('unknown_command');
 }
 if(events.length||['metadata','catalog_edit','archive_product'].includes(type)){
  root.shop_settings={...(root.shop_settings??{}),catalogVersion:Math.max(Number(root.shop_settings?.catalogVersion)||0,now)+1};
 }
 return {...result,events};
}
// Store contract: read returns {root,etag}; conditionalWrite returns
// 'committed' or 'conflict'. Throwing/unknown is not permission to resubmit
// with another ID. Only a stored exact receipt confirms an ambiguous write.
export async function executeLegacyCommand({store,command,actor,resolveCheckout,now=Date.now()}){
 if(!opID(command?.id)||!obj(actor)||!validID(actor.uid)||!['owner','shopper'].includes(actor.role)||!Number.isSafeInteger(now)||now<=0)return fail(400,'invalid_test_command');
 const intent=canonical(command);
 if(intent.length>64000)return fail(400,'command_too_large');
 const match=r=>r.actorUid===actor.uid&&r.intent===intent?good(r.result,true):fail(409,'request_id_reused');
 for(let attempt=0;attempt<5;attempt++){
  let snapshot;
  try{snapshot=await store.read();}catch{return fail(503,'read_not_confirmed');}
  if(!snapshot||typeof snapshot.etag!=='string'||!snapshot.etag||snapshot.root?.qa_marker!==scope)return fail(503,'test_scope_required');
  const root=structuredClone(snapshot.root);
  try{
   const m=verifyMeta(root),prior=own(m.receipts,command.id);
   if(prior)return match(prior);
   if(command.type==='checkout'&&(actor.role!=='shopper'||typeof resolveCheckout!=='function'))return fail(403,'authoritative_quote_required');
   const prepared=command.type==='checkout'?await resolveCheckout({snapshot:structuredClone(root),actor,command:structuredClone(command),now}):null;
   const result=apply(root,command,actor,m,prepared,now);
   m.receipts[command.id]={actorUid:actor.uid,at:now,intent,result};m.receiptCount++;
   try{
    const outcome=await store.conditionalWrite(snapshot.etag,root);
    if(outcome==='committed')return good(result);
    if(outcome==='conflict')continue;
   }catch{}
   // After a transport error never automatically allocate or substitute an ID.
   try{
    const saved=await store.read();const receipt=own(saved.root?.shop_stock_v2?.receipts??{},command.id);
    if(saved.root?.qa_marker===scope&&receipt)return match(receipt);
   }catch{}
   return fail(503,'write_not_confirmed_retry_same_key');
  }catch(e){return fail(['owner_required'].includes(e.code)?403:409,e.code??'invalid_snapshot');}
 }
 return fail(409,'concurrent_updates_retry_same_key');
}
export const LEGACY_TEST_SCOPE=scope;
