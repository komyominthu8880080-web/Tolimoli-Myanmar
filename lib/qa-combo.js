// QA normalized catalog prototype; never accept bundle composition or price from client.
export function expandQaCombo(combo,qty) {
 if(!combo||!Number.isSafeInteger(combo.price)||combo.price<1||!Number.isSafeInteger(qty)||qty<1||qty>999||!Array.isArray(combo.bundleItems)||!combo.bundleItems.length)throw new Error('Invalid combo');
 const counts=new Map();
 for(const item of combo.bundleItems){
   const units=item.qty??1;
   if(typeof item.id!=='string'||!item.id||!Number.isSafeInteger(units)||units<1)throw new Error('Invalid component');
   const count=(counts.get(item.id)||0)+units*qty;
   if(!Number.isSafeInteger(count)||count>999)throw new Error('Invalid component quantity');
   counts.set(item.id,count);
 }
 const subtotal=combo.price*qty;
 if(!Number.isSafeInteger(subtotal))throw new Error('Invalid combo subtotal');
 return {subtotal,items:Array.from(counts,([id,qty])=>({id,qty}))};
}
