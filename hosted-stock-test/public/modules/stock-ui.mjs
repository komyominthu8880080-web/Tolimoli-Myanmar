import {TEST_ORIGIN} from './ui-bridge.mjs';
// Test-only bridge for the existing Stock adjustment modal. The caller supplies
// the verified transport and stable product/variant IDs from the current view.
// Never use a free-text SKU to locate a stock record.
export function createStockTestUi({origin,storage,locks,send,newId,onConfirmed}){
 if(origin!==TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-release-test-stock-operation-v1';
 const fail=reason=>({ok:false,reason});
 const ID=/^QA-STK-[A-Za-z0-9-]{1,65}$/;
 const valid=p=>p?.type==='stock_movement'&&ID.test(p.id)&&/^QA-[A-Za-z0-9_-]{1,80}$/.test(p.productId)&&typeof p.variantId==='string'&&Number.isSafeInteger(p.delta)&&p.delta!==0&&Number.isSafeInteger(p.version)&&p.version>=0&&typeof p.reason==='string'&&p.reason.length>0;
 const pending=()=>{const raw=storage.getItem(key);if(raw===null)return null;const p=JSON.parse(raw);if(!valid(p))throw Error('pending_unreadable');return p;};
 const recover=async p=>{
  const r=await send(p);
  if(r?.status===409&&r.code==='stock_changed'){storage.removeItem(key);return fail('stock_changed_refresh_required');}
  if(r?.status!==200||r.success!==true||r.receiptId!==p.id)return fail(r?.code??'stock_not_confirmed');
  const row=r.stock?.find(s=>s.product_id===p.productId&&s.variant_id===p.variantId);
  if(!row||!Number.isSafeInteger(row.qty)||row.version<=p.version)return fail('stock_not_confirmed');
  // Lost response or failed local clearing remains recoverable with same key.
  storage.removeItem(key);
  if(storage.getItem(key)!==null)return fail('pending_clear_failed');
  onConfirmed?.(row);
  return {ok:true,stock:row,replayed:!!r.replayed};
 };
 async function confirmModal({doc,productId,variantId,displayedVersion}){
  try{return await locks.request(key,async()=>{
   // A delayed response must be recovered explicitly; do not reinterpret
   // a different visible modal or generate a second receipt.
   if(pending())return fail('pending_stock_recovery_required');
   const action=doc.getElementById('adjActionType')?.value;
   if(action==='return')return fail('use_order_return_confirmation');
   if(!['in','out','damage'].includes(action))return fail('invalid_action');
   const raw=doc.getElementById('adjActionQty')?.value;
   const n=Number(raw),reason=doc.getElementById('adjActionReason')?.value?.trim();
   if(typeof reason==='string'&&/customer\s*return|ပြန်လက်ခံ/iu.test(reason))return fail('use_order_return_confirmation');
   if(typeof raw!=='string'||!raw.trim()||!Number.isSafeInteger(n)||n<1||n>1000000||!reason||reason.length>220)return fail('invalid_adjustment');
   const p={type:'stock_movement',id:newId(),productId,variantId,delta:action==='in'?n:-n,version:displayedVersion,reason:action+': '+reason};
   if(!valid(p))return fail('invalid_adjustment');
   const serialized=JSON.stringify(p);storage.setItem(key,serialized);
   if(storage.getItem(key)!==serialized)return fail('pending_not_saved');
   return recover(p);
  });}catch{return fail('stock_not_confirmed');}
 }
 async function recoverPending(){
  try{return await locks.request(key,async()=>{const p=pending();return p?recover(p):fail('no_pending_stock_operation');});}
  catch{return fail('stock_not_confirmed');}
 }
 return Object.freeze({confirmModal,recoverPending});
}
