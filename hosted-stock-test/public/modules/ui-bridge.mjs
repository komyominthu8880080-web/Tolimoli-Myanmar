// Test-only adapter. Never import this from a production script tag.
export const TEST_ORIGIN='https://tolimoli-release.test.invalid';
const idOK=v=>typeof v==='string'&&/^QA-STK-[A-Za-z0-9-]{1,65}$/.test(v);
const isTotal=t=>Number.isSafeInteger(t)&&t>=0;
function normalize(raw){
 if(!Array.isArray(raw?.items)||raw.items.length<1||raw.items.length>4)return null;
 if(raw.shippingFixture!==undefined&&!['QA-SHIP-YANGON','QA-SHIP-GATE'].includes(raw.shippingFixture))return null;
 return {catalogRevision:raw.catalogRevision,items:raw.items.map(i=>({id:i.id,qty:i.qty,color:i.color??''})),
   payment:raw.payment,deliveryServiceId:raw.deliveryServiceId,
   ...(raw.focGift?{focGift:{id:raw.focGift.id}}:{}),...(raw.useWallet?{useWallet:true}:{}),
   ...(raw.couponCode?{couponCode:raw.couponCode}:{}),...(raw.shippingFixture?{shippingFixture:raw.shippingFixture}:{})};
}
export function createReleaseTestUi({origin,storage,locks,send,newId,onQuote,onReceipt,onAdmin}){
 if(origin!==TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-release-test-pending-v1',lock='tlm-release-test-order-v1';
 const failure=reason=>({ok:false,reason});
 const read=()=>{
  const str=storage.getItem(key);if(str===null)return null;
  const p=JSON.parse(str);
  if(!idOK(p?.payload?.id)||p.payload.type!=='place'||!isTotal(p.payload.expectedTotal)||
     typeof p.intent!=='string'||p.intent.length>2048)throw Error('pending_unreadable');
  return p;
 };
 const save=p=>{
  const data=JSON.stringify(p);storage.setItem(key,data);
  if(storage.getItem(key)!==data)throw Error('pending_not_saved');
 };
 function confirm(result,p){
  if(result?.status!==200||result.success!==true||result.receipt?.orderId!==p.payload.id||
     result.total!==p.payload.expectedTotal||result.receipt.total!==p.payload.expectedTotal)return failure('receipt_not_confirmed');
  if(p.payload.shippingFixture){
   const legacy=result.receipt.legacyOrder;
   if(!legacy?.testOnly||legacy.id!==p.payload.id||legacy.total!==p.payload.expectedTotal||
      !legacy.customer||!legacy.phone||!legacy.address||!Array.isArray(legacy.items))return failure('legacy_order_not_confirmed');
  }
  onReceipt?.(result.receipt);
  return {ok:true,receipt:result.receipt};
 }
 async function checkout(raw){
  try{return await locks.request(lock,async()=>{
   const normalized=normalize(raw);
   if(!normalized)return failure('invalid_cart');
   const intent=JSON.stringify(normalized);
   const pending=read();
   if(pending){
    // Always recover the original order before attempting a write.
    const previous=await send({type:'lookup',id:pending.payload.id});
    if(previous.status===200)return confirm(previous,pending);
    if(previous.status!==404||intent!==pending.intent)return failure('pending_lookup_required');
    return confirm(await send(pending.payload),pending);
   }
   const {shippingFixture,...priceInput}=normalized;
   const quoted=await send({type:'quote',...priceInput});
   if(quoted?.status!==200||!isTotal(quoted.quote?.total))return failure('quote_not_confirmed');
   if(await onQuote?.(quoted.quote)!==true)return failure('quote_not_accepted');
   const id=newId();if(!idOK(id))return failure('invalid_test_id');
   const payload={type:'place',id,expectedTotal:quoted.quote.total,...normalized,
    ...(normalized.useWallet?{walletVersion:quoted.quote.walletVersion}:{})};
   save({payload,intent});
   return confirm(await send(payload),{payload});
  });}catch{return failure('checkout_not_confirmed');}
 }
 async function recover(){
  try{return await locks.request(lock,async()=>{
   const p=read();return p?confirm(await send({type:'lookup',id:p.payload.id}),p):failure('no_pending_order');
  });}catch{return failure('receipt_not_confirmed');}
 }
 async function bulkCancel(ids,status,batchId){
  if(!/cancelled|returned|ပယ်ဖျက်/i.test(status??'')||!Array.isArray(ids)||ids.length<1||ids.length>12||
     ids.some(i=>!idOK(i))||new Set(ids).size!==ids.length||!idOK(batchId))return failure('invalid_cancel');
  const batchKey='tlm-release-test-batch-v1:'+batchId;
  try{return await locks.request(batchKey,async()=>{
   const sorted=[...ids].sort();
   const raw=storage.getItem(batchKey);
   let payload;
   if(raw!==null){
    payload=JSON.parse(raw);
    if(payload?.id!==batchId||payload.type!=='bulk_cancel'||!Array.isArray(payload.rows)||
       JSON.stringify(payload.rows.map(r=>r.orderId))!==JSON.stringify(sorted))return failure('batch_selection_changed');
    const prior=await send({type:'batch_lookup',id:batchId});
    if(prior.status===200&&prior.batch?.kind==='bulk_cancel'&&prior.batch.rows===sorted.length){
     onAdmin?.(prior.batch);return {ok:true,batch:prior.batch};
    }
    if(prior.status!==404)return failure('batch_lookup_required');
   }else{
    const v=await send({type:'view'});
    if(v.status!==200||!Array.isArray(v.orders))return failure('orders_not_confirmed');
    const rows=sorted.map(id=>v.orders.find(r=>r.id===id));
    if(rows.some(r=>!r||!Number.isSafeInteger(r.version)))return failure('orders_not_confirmed');
    payload={type:'bulk_cancel',id:batchId,rows:rows.map(r=>({orderId:r.id,version:r.version}))};
    const data=JSON.stringify(payload);storage.setItem(batchKey,data);
    if(storage.getItem(batchKey)!==data)return failure('batch_not_saved');
   }
   const res=await send(payload);
   if(res.status!==200||res.batch?.id!==batchId||res.batch?.kind!=='bulk_cancel'||res.batch?.rows!==sorted.length)return failure('batch_not_confirmed');
   onAdmin?.(res.batch);return {ok:true,batch:res.batch};
  });}catch{return failure('batch_not_confirmed');}
 }
 return Object.freeze({checkout,recover,bulkCancel});
}
