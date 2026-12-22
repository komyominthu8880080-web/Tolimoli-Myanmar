import {readBenefits} from './benefits-policy.mjs';
import {applyStockCommand} from './stock-command.mjs';
import {buildLegacyEnvelope,legacyOrderForStatus} from './legacy-order-envelope.mjs';
import {quotePolicy,isPrepaidOnly} from './quote-policy.mjs';
const REVISION=1;
const CATALOG=new Map([
 ['QA-LOTION',{colors:['rose','plain'], price:12000,variantPricing:{plain:{price:12500,prepaidOnly:true}}}],
 ['QA-SOAP',{colors:[''],price:5000}],
 ['QA-PACK-PREPAID-COMPONENT',{price:18000,components:[{productId:'QA-LOTION',variantId:'plain',qty:1},{productId:'QA-SOAP',variantId:'',qty:1}]}],
 ['QA-PACK',{price:29000,components:[{productId:'QA-LOTION',variantId:'rose',qty:2},{productId:'QA-SOAP',variantId:'',qty:1}]}]
]);
const GIFTS=new Map([['QA-BOX',{minimum:20000,item:{productId:'QA-BOX',variantId:'',qty:1}}]]);
const qtyOK=n=>Number.isSafeInteger(n)&&n>=1&&n<=99;
const qaId=id=>typeof id==='string'&&/^QA-STK-[a-zA-Z0-9-]{1,65}$/.test(id);
const response=(status,body)=>({status,body});
const error=(status,code)=>response(status,{ok:false,code});

// Input uses the stock-relevant fields of the current storefront: id, items[].id/qty/color, focGift.id.
// Sandbox revision is supplied by the QA page. All definitions and gift eligibility are server-owned.
export function checkoutAdapter(order,{receiptPayment,deliveryServiceId,expectedTotal,wallet,benefits,quoteOnly=false,shippingFixture,at}={}){
 if(order?.catalogRevision!==REVISION)return error(409,'catalog_changed');
 if((!quoteOnly&&!qaId(order.id))||!Array.isArray(order.items)||order.items.length===0||order.items.length>20)return error(400,'invalid_checkout');
 const cleanCart=new Map(), demand=[];let subtotal=0,codBlocked=false;
 for(const item of order.items){
   const product=CATALOG.get(item?.id),color=item?.color??'';
   if(!product||!qtyOK(item.qty)||typeof color!=='string')return error(400,'invalid_item');
   if(product.components){
     if(color!=='')return error(400,'invalid_variant');
     for(const component of product.components){
       const p=CATALOG.get(component.productId);
       codBlocked ||= isPrepaidOnly(p)||isPrepaidOnly(p?.variantPricing?.[component.variantId]);
       demand.push({...component,qty:component.qty*item.qty});
     }
   }else{
     if(!product.colors.includes(color))return error(400,'invalid_variant');
     demand.push({productId:item.id,variantId:color,qty:item.qty});
   }
   const variant=product.variantPricing?.[color];
   codBlocked ||= isPrepaidOnly(product)||isPrepaidOnly(variant);
   subtotal+=(variant?.price??product.price)*item.qty;
   const key=item.id+'/'+color,prior=cleanCart.get(key);
   cleanCart.set(key,{id:item.id,color,qty:(prior?.qty??0)+item.qty});
 }
 let giftId='';
 if(order.focGift!=null){
   const gift=GIFTS.get(order.focGift.id);
   if(order.focGift.isManualGift===true||!gift||subtotal<gift.minimum)return error(400,'invalid_gift');
   giftId=order.focGift.id;demand.push({...gift.item});
 }
 const items=[...cleanCart.values()].sort((a,b)=>(a.id+'/'+a.color).localeCompare(b.id+'/'+b.color));
 const intent={revision:REVISION,items,giftId};
 if(receiptPayment!==undefined||quoteOnly){
   const decision=quotePolicy({subtotal,payment:receiptPayment,deliveryServiceId,codBlocked,catalogRevision:REVISION,wallet,benefits});
   if(decision.status!==200)return error(decision.status,decision.code);
   if(quoteOnly)return response(200,{ok:true,quote:decision.quote});
   if(!Number.isSafeInteger(expectedTotal)||expectedTotal<0)return error(400,'expected_total_required');
   if(expectedTotal!==decision.quote.total)return error(409,'quote_changed');
   intent.receipt=decision.quote;
   if(benefits)intent.benefits=benefits;
   if(shippingFixture){
     const priced=items.map(i=>({...i,price:CATALOG.get(i.id).variantPricing?.[i.color]?.price??CATALOG.get(i.id).price}));
     const legacyOrder=buildLegacyEnvelope({id:order.id,fixture:shippingFixture,quote:decision.quote,items:priced,giftId,at});
     if(!legacyOrder)return error(400,'legacy_fixture_invalid');
     intent.legacyOrder=legacyOrder;
     intent.shippingFixture=shippingFixture;
   }
 }
 return response(200,{type:'checkout',orderId:order.id,items:demand,intent:JSON.stringify(intent)});
}
const fixtures=new Map([
 ['bundle',[{id:'QA-PACK',qty:1}]],
 ['gift',[{id:'QA-LOTION',qty:2,color:'rose'}]],
 ['both',[{id:'QA-PACK',qty:1},{id:'QA-LOTION',qty:1,color:'rose'}]]
]);
const scoped=async db=>db&&(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results.map(x=>x.marker).join(',')==='tolimoli-release-qa-v1';
async function view(db){
 const stock=(await db.prepare("SELECT product_id,variant_id,qty,version FROM return_stock WHERE product_id LIKE 'QA-%' ORDER BY product_id,variant_id").all()).results;
 const orders=(await db.prepare("SELECT id,status,version,EXISTS(SELECT 1 FROM release_dispatch_receipts d WHERE d.order_id=return_orders.id) AS dispatched FROM return_orders WHERE id LIKE 'QA-STK-%' ORDER BY rowid DESC LIMIT 12").all()).results;
 return {stock,orders,catalogRevision:REVISION};
}
// The receipt metadata lives inside the same immutable checkout INSERT
// whose trigger creates the order and deducts every inventory line atomically.
async function readStoredReceipt(db,id,uid){
 const row=await db.prepare('SELECT c.intent, o.status FROM checkout_receipts c JOIN return_orders o ON o.id=c.order_id WHERE c.order_id=? AND c.shopper_uid=?')
  .bind(id,uid).first();
 const intent=row?JSON.parse(row.intent||'{}'):null;
 return row?{quote:intent.receipt,benefits:intent.benefits,legacyOrder:intent.legacyOrder,shippingFixture:intent.shippingFixture,status:row.status}:null;
}
async function readReceipt(db,id,uid){
 const row=await readStoredReceipt(db,id,uid);
 const r=row?.quote;
 if(![1,2].includes(r?.version)||!['cod','prepaid'].includes(r.payment)||!Number.isSafeInteger(r.total)||r.total<0)return null;
 const legacyOrder=row.legacyOrder?legacyOrderForStatus(row.legacyOrder,row.status,r,id):undefined;
 if(row.legacyOrder&&!legacyOrder)return null;
 return {orderId:id,status:row.status,payment:r.payment,...(r.deliveryServiceId?{deliveryServiceId:r.deliveryServiceId}:{}),subtotal:r.subtotal,deliveryFee:r.deliveryFee,total:r.total,...(r.walletApplied?{walletApplied:r.walletApplied}:{}),
   ...(r.vipDiscount!==undefined?{vipDiscount:r.vipDiscount,vipDelivery:r.vipDelivery,couponItems:r.couponItems,
    couponDelivery:r.couponDelivery,...(r.couponCode?{couponCode:r.couponCode}:{})}:{}),
   paymentState:row.status==='cancelled'?'cancelled':r.payment==='cod'?'collect_on_delivery':'awaiting_verification',
   ...(legacyOrder?{legacyOrder}:{})};
}
async function readWallet(db,uid){
 return db.prepare('SELECT balance,version FROM qa_wallet_accounts WHERE uid=?').bind(uid).first();
}
export async function stockPreview({db,actor,clock,action}){
 if(actor?.role!=='owner')return error(403,'owner_required');
 try{
   if(!await scoped(db))return error(503,'stock_preview_not_configured');
   if(action?.type==='view')return response(200,{ok:true,...await view(db)});
   if(action?.type==='order_quote'){
     const wallet=action.useWallet?await readWallet(db,actor.uid):undefined;
     if(action.useWallet&&!wallet)return error(409,'wallet_unavailable');
     const b=await readBenefits(db,actor.uid,action.couponCode,clock);
     if(!b.terms)return error(b.status,b.code);
     return checkoutAdapter({items:action.items,catalogRevision:action.revision,focGift:action.gift?{id:'QA-BOX'}:null},
       {quoteOnly:true,receiptPayment:action.payment,deliveryServiceId:action.deliveryServiceId,wallet,benefits:b.terms});
   }
   if(action?.type==='receipt_lookup'){
     if(!qaId(action.id)||Object.keys(action).some(k=>!['type','id'].includes(k)))return error(400,'invalid_checkout');
     const receipt=await readReceipt(db,action.id,actor.uid);
     return receipt?response(200,{ok:true,receipt,...await view(db)}):error(404,'receipt_not_confirmed');
   }
   let result;
   if(action?.type==='cart_checkout'||action?.type==='receipt_checkout'){
     const withReceipt=action.type==='receipt_checkout';
     const preset=withReceipt&&typeof action.scenario==='string';
     const fields=['type','id','revision',...(preset?['scenario']:['items','gift']),...(withReceipt?['payment','deliveryServiceId','expectedTotal','useWallet','walletVersion','couponCode','shippingFixture']:[])];
     if(withReceipt&&!['cod','prepaid'].includes(action.payment))return error(400,'invalid_payment');
     if(Object.keys(action).some(k=>!fields.includes(k)))return error(400,'invalid_checkout');
     const cart=preset?fixtures.get(action.scenario):action.items;
     if(preset&&!cart)return error(400,'invalid_scenario');
     if(!Array.isArray(cart)||cart.length>4||
        cart.some(it=>!it||Object.keys(it).some(k=>!['id','qty','color'].includes(k)))||
        (!preset&&typeof action.gift!=='boolean'))return error(400,'invalid_checkout');
     const gift=preset?action.scenario!=='bundle':action.gift;
     let wallet,benefits;
     if(withReceipt){
       let prior=await readStoredReceipt(db,action.id,actor.uid);
       if(prior?.quote&&Boolean(prior.quote.walletApplied)!==Boolean(action.useWallet))return error(409,'request_id_reused');
       // Existing pre-benefits receipts keep their immutable original pricing.
       if(prior?.quote&&!prior.benefits){
         if(action.couponCode)return error(409,'request_id_reused');
       }else{
         let b=await readBenefits(db,actor.uid,action.couponCode,clock,prior?.benefits);
         if(!b.terms&&!prior){
           prior=await readStoredReceipt(db,action.id,actor.uid);
           if(prior?.benefits)b=await readBenefits(db,actor.uid,action.couponCode,clock,prior.benefits);
         }
         if(!b.terms)return error(b.status,b.code);
         benefits=b.terms;
       }
       if(action.useWallet){
         // A retry uses the committed quote; balance may already reflect the debit.
         wallet=prior?.quote?.walletApplied
           ? {balance:prior.quote.walletApplied,version:prior.quote.walletVersion}
           : await readWallet(db,actor.uid);
         if(!wallet||wallet.version!==action.walletVersion){
           const committed=(await readStoredReceipt(db,action.id,actor.uid))?.quote;
           if(!committed?.walletApplied||committed.walletVersion!==action.walletVersion)return error(409,'wallet_changed');
           wallet={balance:committed.walletApplied,version:committed.walletVersion};
         }
       }
     }
     const adapted=checkoutAdapter({id:action.id,items:cart,catalogRevision:action.revision,focGift:gift?{id:'QA-BOX'}:null},withReceipt?{receiptPayment:action.payment,deliveryServiceId:action.deliveryServiceId,expectedTotal:action.expectedTotal,wallet,benefits,shippingFixture:action.shippingFixture,at:1800000000000}:{});
     if(adapted.status!==200)return adapted;
     result=await applyStockCommand(db,adapted.body,{role:'shopper',uid:actor.uid},clock);
   }else if(action?.type==='checkout'){
     const items=fixtures.get(action.scenario);
     if(!items)return error(400,'invalid_scenario');
     const adapted=checkoutAdapter({id:action.id,items,catalogRevision:action.revision,focGift:action.scenario==='bundle'?null:{id:'QA-BOX'}});
     if(adapted.status!==200)return adapted;
     result=await applyStockCommand(db,adapted.body,{role:'shopper',uid:actor.uid},clock);
   }else if(['cancel','received_return'].includes(action?.type)&&qaId(action.id)){
     result=await applyStockCommand(db,{type:action.type,orderId:action.id,expectedVersion:action.version},actor,clock);
   }else if(action?.type==='adjust'&&CATS.has(action.productId+'/'+action.variantId)&&qaId(action.id)){
     result=await applyStockCommand(db,{type:'adjust',operationId:action.id,productId:action.productId,variantId:action.variantId,delta:action.delta,expectedVersion:action.version,reason:action.reason},actor,clock);
   }else return error(400,'invalid_action');
   if(!result.ok)return error(result.status,result.code);
   if(action.type==='receipt_checkout'){
     const receipt=await readReceipt(db,action.id,actor.uid);
     if(!receipt)return error(503,'receipt_not_confirmed');
     return response(200,{ok:true,receiptId:result.id,replayed:result.replayed,receipt,...await view(db)});
   }
   return response(200,{ok:true,receiptId:result.id,replayed:result.replayed,...await view(db)});
 }catch{return error(503,'stock_preview_unavailable');}
}
const CATS=new Set(['QA-LOTION/rose','QA-LOTION/plain','QA-SOAP/','QA-BOX/']);
