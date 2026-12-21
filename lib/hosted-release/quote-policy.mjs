// Synthetic server policy for the local release rehearsal. No live config.
const routes=new Map([
 ['QA-YANGON',{fee:3000,cod:true}],
 ['QA-MANDALAY',{fee:3500,cod:true}],
 ['QA-GATE',{fee:2000,cod:false}],
 ['QA-PICKUP',{fee:0,cod:true}]
]);
// Accept the existing storefront catalog's non-COD flags/categories.
export function isPrepaidOnly(product){
 if(!product||typeof product!=='object')return false;
 if(['isNonCod','nonCod','codDisabled','prepaidOnly'].some(k=>product[k]===true))return true;
 const tags=Array.isArray(product.categories)?product.categories:product.category?[product.category]:[];
 return tags.some(tag=>['cod မရ','codမရ','ငွေချေမရ','non-cod','no-cod','prepaid'].some(token=>String(tag||'').toLowerCase().includes(token)));
}
export function quotePolicy({subtotal,payment,deliveryServiceId,codBlocked,catalogRevision}){
 if(!Number.isSafeInteger(subtotal)||subtotal<0)return {status:400,code:'invalid_amount'};
 if(!['cod','prepaid'].includes(payment))return {status:400,code:'invalid_payment'};
 const route=routes.get(deliveryServiceId);
 if(!route)return {status:400,code:'invalid_delivery'};
 if(payment==='cod'&&codBlocked)return {status:409,code:'cart_prepaid_only'};
 if(payment==='cod'&&!route.cod)return {status:409,code:'delivery_prepaid_only'};
 const total=subtotal+route.fee;
 if(!Number.isSafeInteger(total))return {status:400,code:'invalid_amount'};
 return {status:200,quote:{version:2,catalogRevision,payment,deliveryServiceId,subtotal,deliveryFee:route.fee,total,
  paymentState:payment==='cod'?'collect_on_delivery':'awaiting_verification'}};
}
