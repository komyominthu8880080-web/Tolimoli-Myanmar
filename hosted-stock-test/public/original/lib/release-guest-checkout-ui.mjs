// Release rehearsal bridge using the existing storefront contact/cart capture
// and durable checkout journal. No production hostname or legacy writer fallback.
import {createLegacyCheckoutUi} from './legacy-checkout-ui.mjs';
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
const ORIGIN='https://tolimoli-stock-test-20261222.pages.dev';
const journal='tlm-legacy-qa-checkout-pending-v1',prefix='tlm-release-guest:',tagKey=prefix+'session',lockKey=prefix+'guard';
const fail=reason=>({ok:false,reason});
export function createReleaseGuestCheckoutUi({origin,storage,locks,transport,newId,onReceipt}){
 if(origin!==ORIGIN||!storage||!locks?.request||typeof transport!=='function'||typeof newId!=='function')return null;
 const scoped={getItem:k=>storage.getItem(prefix+k),setItem:(k,v)=>storage.setItem(prefix+k,v),removeItem:k=>storage.removeItem(prefix+k)};
 const send=c=>transport('/api/guest-checkout',c);
 const legacy=createLegacyCheckoutUi({origin:FENCE_TEST_ORIGIN,storage:scoped,locks,send,newId,onReceipt,syntheticPrepaid:false});
 const pending=()=>{const x=scoped.getItem(journal);return x===null?null:JSON.parse(x);};
 const guarded=async fn=>{try{return await locks.request(lockKey,fn);}catch{return fail('guest_checkout_unconfirmed');}};
 async function session(allowOpen){
  const local=pending(),tag=storage.getItem(tagKey);
  let s=await transport('/api/guest-session',{type:'status'});
  if(!s.ok&&s.status===401&&allowOpen&&!tag&&!local)s=await transport('/api/guest-session',{type:'open'});
  if(!s.ok||typeof s.sessionTag!=='string')return fail('guest_session_recovery_required');
  if((tag&&tag!==s.sessionTag)||(!tag&&local))return fail('guest_session_recovery_required');
  if(!tag){storage.setItem(tagKey,s.sessionTag);if(storage.getItem(tagKey)!==s.sessionTag)return fail('journal_not_confirmed');}
  if(local&&s.pendingId&&s.pendingId!==local.id)return fail('pending_order_recovery_required');
  return s;
 }
 const checkout=raw=>guarded(async()=>{const s=await session(true);if(!s.ok)return s;if(s.pendingId&&!pending())return fail('pending_order_recovery_required');return legacy.checkout(raw);});
 const checkoutFromStorefront=input=>guarded(async()=>{const s=await session(true);if(!s.ok)return s;if(s.pendingId&&!pending())return fail('pending_order_recovery_required');return legacy.checkoutFromStorefront(input);});
 const recover=()=>guarded(async()=>{
  const s=await session(false);if(!s.ok)return s;
  if(pending())return legacy.recover();
  if(!s.pendingId)return fail('no_pending_order');
  const r=await send({type:'lookup',id:s.pendingId});if(!r.ok||r.orderId!==s.pendingId||!Number.isSafeInteger(r.total))return fail('receipt_not_confirmed');
  onReceipt?.({orderId:r.orderId,total:r.total});return {ok:true,orderId:r.orderId,total:r.total};
 });
 const acknowledgeReceipt=orderId=>guarded(async()=>{
  const s=await session(false);if(!s.ok)return s;const local=pending();
  if(local?local.id!==orderId:s.pendingId!==orderId)return fail('receipt_not_confirmed');
  const receipt=await send({type:'lookup',id:orderId});if(!receipt.ok||receipt.orderId!==orderId||(local&&receipt.total!==local.expectedTotal))return fail('receipt_not_confirmed');
  const ack=await send({type:'ack',id:orderId});if(!ack.ok||ack.orderId!==orderId||ack.total!==receipt.total)return fail('receipt_not_confirmed');
  return local?legacy.acknowledgeReceipt(orderId):{ok:true};
 });
 return Object.freeze({checkout,checkoutFromStorefront,recover,acknowledgeReceipt});
}
// Browser transport: HttpOnly guest cookie is attached by the browser; no
// credential or token is read by JavaScript. Unknown routes cannot be fetched.
export function releaseGuestBrowserTransport({origin,fetcher}){
 if(origin!==ORIGIN||typeof fetcher!=='function')return null;
 return async(path,body)=>{
  if(!['/api/guest-session','/api/guest-checkout'].includes(path))return fail('test_route_required');
  const r=await fetcher(path,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',...(body.id?{'Idempotency-Key':body.id}:{})},body:JSON.stringify(body)});
  const data=await r.json();return {...data,status:r.status};
 };
}
