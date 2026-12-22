import {captureStorefrontCheckout} from './legacy-storefront-checkout.mjs';
// Only the reserved test host may use the real checkout entry-point hook.
// Never persist a new ID until the prior pending order was confirmed/recovered.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
export function createLegacyCheckoutUi({origin,storage,locks,send,newId,onReceipt}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-legacy-qa-checkout-pending-v1',fail=reason=>({ok:false,reason});
 const read=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 function done(r,p){if(!r.ok||r.orderId!==p.id||r.total!==p.expectedTotal)return fail('receipt_not_confirmed');onReceipt?.({orderId:r.orderId,total:r.total});return {ok:true,orderId:r.orderId,total:r.total};}
 async function checkout(raw){
  try{return await locks.request(key,async()=>{
   if(!raw||!Array.isArray(raw.cart)||!raw.cart.length||!Number.isSafeInteger(raw.expectedTotal))return fail('invalid_checkout');
   const intent={cart:raw.cart,gift:!!raw.gift,expectedTotal:raw.expectedTotal,...(raw.pricing===undefined?{}:{pricing:raw.pricing}),...(raw.contact===undefined?{}:{contact:raw.contact})};
   const priorIntent=p=>({cart:p.cart,gift:p.gift,expectedTotal:p.expectedTotal,...(p.pricing===undefined?{}:{pricing:p.pricing}),...(p.contact===undefined?{}:{contact:p.contact})});
   const previous=read();
   if(previous){
    const found=await send({type:'lookup',id:previous.id});
    if(found.ok){
     if(JSON.stringify(priorIntent(previous))!==JSON.stringify(intent))return fail('prior_receipt_acknowledgement_required');
     return done(found,previous);
    }
    if(found.status!==404||JSON.stringify(priorIntent(previous))!==JSON.stringify(intent))return fail('pending_order_recovery_required');
    return done(await send(previous),previous);
   }
   const quote=await send({type:'quote',cart:intent.cart,gift:intent.gift,...(intent.pricing===undefined?{}:{pricing:intent.pricing})});
   if(!quote.ok||quote.total!==intent.expectedTotal)return fail('quote_changed');
   const payload={type:'checkout',id:newId(),...intent};
   const data=JSON.stringify(payload);storage.setItem(key,data);if(storage.getItem(key)!==data)return fail('journal_not_confirmed');
   return done(await send(payload),payload);
  });}catch{return fail('order_not_confirmed');}
 }
 async function recover(){
  try{return await locks.request(key,async()=>{const p=read();return p?done(await send({type:'lookup',id:p.id}),p):fail('no_pending_order');});}catch{return fail('order_not_confirmed');}
 }
 // Explicitly acknowledge a confirmed order before beginning a distinct
 // purchase. Only the exact recovered ID can clear the persistent journal.
 async function acknowledgeReceipt(orderId){
  try{return await locks.request(key,async()=>{
   const p=read();if(!p||p.id!==orderId)return fail('receipt_not_confirmed');
   const r=await send({type:'lookup',id:p.id});
   if(!r.ok||r.orderId!==p.id||r.total!==p.expectedTotal)return fail('receipt_not_confirmed');
   storage.removeItem(key);
   return storage.getItem(key)===null?{ok:true}:fail('journal_not_confirmed');
  });}catch{return fail('receipt_not_confirmed');}
 }
 async function checkoutFromStorefront(input){const captured=captureStorefrontCheckout({...input,origin});return captured.ok?checkout(captured):captured;}
 return Object.freeze({checkout,checkoutFromStorefront,recover,acknowledgeReceipt});
}
