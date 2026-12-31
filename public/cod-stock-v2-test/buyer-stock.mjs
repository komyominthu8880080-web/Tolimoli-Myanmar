// Buyer presentation and draft-quantity controls only. Authoritative checkout
// still validates the actual requested quantity against current D1 stock.
export function stockStatus(qty,{locale='my',browseOnly=false}={}){
 const en=locale==='en';
 if(browseOnly||!Number.isSafeInteger(qty)||qty<0)return {kind:'recount',label:en?'Stock checking':'Stock စာရင်းစစ်ဆဲ'};
 if(qty===0)return {kind:'empty',label:en?'Out of stock':'ပစ္စည်းကုန်နေပါသည်'};
 if(qty<5)return {kind:'low',label:en?'Low stock · Only '+qty+' left':'Stock နည်းနေပါသည် · အရေအတွက် '+qty+' သာကျန်ပါတယ်'};
 return {kind:'available',label:en?'In stock':'Stock ရှိ'};
}
// Card chips are deliberately compact; Detail retains the complete sentence.
export function cardStockStatus(qty,options={}){
 const state=stockStatus(qty,options);
 if(state.kind==='low')return {...state,fullLabel:state.label,label:options.locale==='en'?'Only '+qty+' left':'Stock နည်း · '+qty+' ခုသာကျန်'};
 return {...state,fullLabel:state.label};
}
export function variantQty(product,color=''){
 const value=product.colorVariants.length?product.colorVariants.find(v=>v.color===color)?.qty:product.stock;
 return Number.isSafeInteger(value)&&value>=0?value:0;
}
export function availableToAdd(product,color,{cart=[],test=false}={}){
 const reserved=cart.filter(x=>x.id===product.id&&x.color===color).reduce((n,x)=>n+x.qty,0);
 if(!Number.isSafeInteger(reserved)||reserved<0)return 0;
 return Math.max(0,Math.min(variantQty(product,color),test?2:1000000)-reserved);
}
export function initialVariant(product){
 const choices=product.colorVariants.filter(v=>variantQty(product,v.color)>0);
 return choices.length===1?choices[0].color:'';
}
export function quantityControls(qty,limit,checkoutReady){
 const ok=checkoutReady===true&&Number.isSafeInteger(qty)&&qty>=1&&Number.isSafeInteger(limit)&&limit>=1;
 return {minus:ok&&qty>1,plus:ok&&qty<limit,add:ok&&qty<=limit};
}
