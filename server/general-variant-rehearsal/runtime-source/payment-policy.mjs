export function isPrepaidOnly(product){
 if(!product||typeof product!=='object')return false;
 if(['isNonCod','nonCod','codDisabled','prepaidOnly'].some(k=>product[k]===true))return true;
 const tags=Array.isArray(product.categories)?product.categories:product.category?[product.category]:[];
 return tags.some(tag=>['cod မရ','codမရ','ငွေချေမရ','non-cod','no-cod','prepaid'].some(token=>String(tag||'').toLowerCase().includes(token)));
}
