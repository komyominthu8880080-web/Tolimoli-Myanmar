import {applyStockCommand} from './stock-command.mjs';
const REVISION=1;
const CATALOG=new Map([
 ['QA-LOTION',{colors:['rose','plain'], price:12000}],
 ['QA-SOAP',{colors:[''],price:5000}],
 ['QA-PACK',{price:29000,components:[{productId:'QA-LOTION',variantId:'rose',qty:2},{productId:'QA-SOAP',variantId:'',qty:1}]}]
]);
const GIFTS=new Map([['QA-BOX',{minimum:20000,item:{productId:'QA-BOX',variantId:'',qty:1}}]]);
const qtyOK=n=>Number.isSafeInteger(n)&&n>=1&&n<=99;
const qaId=id=>typeof id==='string'&&/^QA-STK-[a-zA-Z0-9-]{1,65}$/.test(id);
const response=(status,body)=>({status,body});
const error=(status,code)=>response(status,{ok:false,code});

// Input uses the stock-relevant fields of the current storefront: id, items[].id/qty/color, focGift.id.
// Sandbox revision is supplied by the QA page. All definitions and gift eligibility are server-owned.
export function checkoutAdapter(order){
 if(order?.catalogRevision!==REVISION)return error(409,'catalog_changed');
 if(!qaId(order.id)||!Array.isArray(order.items)||order.items.length===0||order.items.length>20)return error(400,'invalid_checkout');
 const cleanCart=new Map(), demand=[];let subtotal=0;
 for(const item of order.items){
   const product=CATALOG.get(item?.id),color=item?.color??'';
   if(!product||!qtyOK(item.qty)||typeof color!=='string')return error(400,'invalid_item');
   if(product.components){
     if(color!=='')return error(400,'invalid_variant');
     for(const component of product.components)demand.push({...component,qty:component.qty*item.qty});
   }else{
     if(!product.colors.includes(color))return error(400,'invalid_variant');
     demand.push({productId:item.id,variantId:color,qty:item.qty});
   }
   subtotal+=product.price*item.qty;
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
 return response(200,{type:'checkout',orderId:order.id,items:demand,intent:JSON.stringify({revision:REVISION,items,giftId})});
}
const fixtures=new Map([
 ['bundle',[{id:'QA-PACK',qty:1}]],
 ['gift',[{id:'QA-LOTION',qty:2,color:'rose'}]],
 ['both',[{id:'QA-PACK',qty:1},{id:'QA-LOTION',qty:1,color:'rose'}]]
]);
const scoped=async db=>db&&(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results.map(x=>x.marker).join(',')==='tolimoli-stock-qa-v1';
async function view(db){
 const stock=(await db.prepare("SELECT product_id,variant_id,qty,version FROM return_stock WHERE product_id LIKE 'QA-%' ORDER BY product_id,variant_id").all()).results;
 const orders=(await db.prepare("SELECT id,status,version FROM return_orders WHERE id LIKE 'QA-STK-%' ORDER BY rowid DESC LIMIT 12").all()).results;
 return {stock,orders,catalogRevision:REVISION};
}
export async function stockPreview({db,actor,clock,action}){
 if(actor?.role!=='owner')return error(403,'owner_required');
 try{
   if(!await scoped(db))return error(503,'stock_preview_not_configured');
   if(action?.type==='view')return response(200,{ok:true,...await view(db)});
   let result;
   if(action?.type==='cart_checkout'){
     if(!Array.isArray(action.items)||action.items.length>4||
        action.items.some(it=>!it||Object.keys(it).some(k=>!['id','qty','color'].includes(k)))||
        typeof action.gift!=='boolean'||Object.keys(action).some(k=>!['type','id','revision','items','gift'].includes(k)))return error(400,'invalid_checkout');
     const adapted=checkoutAdapter({id:action.id,items:action.items,catalogRevision:action.revision,focGift:action.gift?{id:'QA-BOX'}:null});
     if(adapted.status!==200)return adapted;
     result=await applyStockCommand(db,adapted.body,{role:'shopper',uid:actor.uid},clock);
   }else if(action?.type==='checkout'){
     const items=fixtures.get(action.scenario);
     if(!items)return error(400,'invalid_scenario');
     const adapted=checkoutAdapter({id:action.id,items,catalogRevision:action.revision,focGift:action.scenario==='bundle'?null:{id:'QA-BOX'}});
     if(adapted.status!==200)return adapted;
     result=await applyStockCommand(db,adapted.body,{role:'shopper',uid:actor.uid},clock);
   }else if(action?.type==='cancel'&&qaId(action.id)){
     result=await applyStockCommand(db,{type:'cancel',orderId:action.id,expectedVersion:action.version},actor,clock);
   }else if(action?.type==='adjust'&&CATS.has(action.productId+'/'+action.variantId)&&qaId(action.id)){
     result=await applyStockCommand(db,{type:'adjust',operationId:action.id,productId:action.productId,variantId:action.variantId,delta:action.delta,expectedVersion:action.version},actor,clock);
   }else return error(400,'invalid_action');
   if(!result.ok)return error(result.status,result.code);
   return response(200,{ok:true,receiptId:result.id,replayed:result.replayed,...await view(db)});
 }catch{return error(503,'stock_preview_unavailable');}
}
const CATS=new Set(['QA-LOTION/rose','QA-LOTION/plain','QA-SOAP/','QA-BOX/']);
