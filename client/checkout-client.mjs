// Production-shaped owner/storefront boundary client. Existing UI integration
// must call this rather than direct Firebase writes. No payment/contact info
// in the persistent journal: only opaque order ID, canonical hash, state.
const ORIGIN='https://www.tolimolimyanmar.com', JOURNAL='tolimoli-live-checkout-v1', LOCK=JOURNAL;
const ID=/^ORD-\d{8}-[a-f0-9]{32}$/;
const TRACK_CANONICAL=/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/;
const TRACK_ALIAS=/^ORD-\d{8}-[0-9]{4,9}$/;
export const validTrackedOrderId=id=>typeof id==='string'&&(TRACK_CANONICAL.test(id)||TRACK_ALIAS.test(id));
export const receiptMatchesOrderId=(receipt,id)=>!!receipt&&typeof receipt.orderId==='string'&&TRACK_CANONICAL.test(receipt.orderId)&&validTrackedOrderId(id)&&(TRACK_CANONICAL.test(id)?receipt.orderId===id:TRACK_ALIAS.test(receipt.displayId??'')&&receipt.displayId===id);
const HEX=/^[a-f0-9]{64}$/;
const enc=new TextEncoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const fingerprint=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(canonical(x))))));
export function createCheckoutClient({origin=location.origin,storage=localStorage,locks=navigator.locks,transport=fetch,getIdToken=async()=>null,clock=Date.now}={}){
 if(origin!==ORIGIN)throw Error('wrong_origin');
 const read=()=>{let raw;try{raw=storage.getItem(JOURNAL);}catch{throw Error('checkout_storage_unavailable');}if(!raw)return null;let v;try{v=JSON.parse(raw);}catch{throw Error('checkout_storage_corrupt');}if(!v||!ID.test(v.id)||!HEX.test(v.intent)||!['initializing','pending','confirmed'].includes(v.status)||(v.status!=='initializing'&&!HEX.test(v.binding)))throw Error('checkout_storage_corrupt');return v;};
 const write=v=>{try{const s=JSON.stringify(v);storage.setItem(JOURNAL,s);if(storage.getItem(JOURNAL)!==s)throw Error();}catch{throw Error('checkout_storage_unavailable');}};
 const lock=fn=>{if(!locks?.request)throw Error('checkout_lock_unavailable');return locks.request(LOCK,{mode:'exclusive'},fn);};
 const call=async(path,body,expectedBinding)=>{
  const idToken=await getIdToken(), h={'Content-Type':'application/json',...(idToken?{Authorization:'Bearer '+idToken}:{}),...(expectedBinding?{'x-tlm-checkout-binding':expectedBinding}:{})};
  const r=await transport('/api/business/'+path,{method:'POST',headers:h,body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error'});
  return {status:r.status,body:await r.json(),authenticated:Boolean(idToken)};
 };
 const binding=async()=>{const r=await call('identity',{});if(r.status!==200||!r.body.ok||!HEX.test(r.body.binding))throw Error('checkout_identity_unconfirmed');return r.body.binding;};
 const ensureIdentity=async()=>{if(!await getIdToken()){const r=await call('guest',{});if(r.status!==200||!r.body.ok)throw Error('guest_identity_unconfirmed');}return binding();};
 const verifyBinding=async v=>{if(await binding()!==v.binding)throw Error('previous_order_identity_required');};
 const recover=async v=>{
  await verifyBinding(v);const r=await call('recover',{id:v.id});
  if(r.status===200&&r.body.ok&&r.body.orderId===v.id){write({...v,status:'confirmed'});return r.body;}
  return null;
 };
 return {
  submit(input){return lock(async()=>{
   // Input is the precise quote/cart/contact packet. Order id is always generated
   // here, never trusted from another component or changed during recovery.
   if(!input||Object.hasOwn(input,'id'))throw Error('invalid_checkout_intent');
   const intent=await fingerprint(input);let v=read();
   if(v){
    if(v.intent!==intent)throw Error('previous_order_review_required');
    if(v.status==='initializing'){v={...v,binding:await ensureIdentity(),status:'pending'};write(v);}
    if(v.status==='confirmed'){const r=await recover(v);if(r)return r;throw Error('confirmed_order_review_required');}
    const r=await recover(v);if(r)return r;
    // Never issue a new guest cookie for a pending checkout. If identity was lost,
    // the same id cannot be rebound. User must resolve prior order first.
   }else{
    // Prove durable storage before even issuing a new guest session.
    const d=new Date(clock()+6.5*3600000).toISOString().slice(0,10).replace(/-/g,'');
    v={id:'ORD-'+d+'-'+hex(crypto.getRandomValues(new Uint8Array(16))),intent,status:'initializing'};
    // Guest setup cannot create an order. If setup fails, pending stays for review.
    write(v);v={...v,binding:await ensureIdentity(),status:'pending'};write(v);
   }
   await verifyBinding(v);let r;try{r=await call('checkout',{...input,id:v.id},v.binding);}catch{throw Error('checkout_unconfirmed_retry_same_id');}
   if(r.status===200&&r.body.ok&&r.body.orderId===v.id){write({...v,status:'confirmed'});return r.body;}
   if(r.status===401||r.status===409)throw Error('checkout_review_required');
   throw Error('checkout_unconfirmed_retry_same_id');
  });},
  receipt(){return lock(async()=>{const v=read();if(!v||v.status!=='confirmed')throw Error('previous_order_review_required');await verifyBinding(v);const r=await call('receipt',{id:v.id});if(r.status!==200||r.body.receipt?.orderId!==v.id)throw Error('receipt_unconfirmed');return r.body.receipt;});},
  receiptById(id){return lock(async()=>{if(!validTrackedOrderId(id))throw Error('invalid_order_id');const before=await binding();const r=await call('receipt',{id});if(r.status!==200||!receiptMatchesOrderId(r.body.receipt,id)||await binding()!==before)throw Error('receipt_unconfirmed');return r.body.receipt;});},
  recover(){return lock(async()=>{const v=read();return v&&v.status!=='initializing'?recover(v):null;});},
  // Only after the UI shows the confirmed receipt and the user explicitly
  // chooses new purchase. Pending cannot be cleared by cart changes/reload.
  nextOrder(confirmedOrderId){return lock(async()=>{const v=read();if(!v||v.status!=='confirmed'||v.id!==confirmedOrderId)throw Error('previous_order_review_required');try{storage.removeItem(JOURNAL);if(storage.getItem(JOURNAL)!==null)throw Error();}catch{throw Error('checkout_storage_unavailable');}return true;});}
 };
}
