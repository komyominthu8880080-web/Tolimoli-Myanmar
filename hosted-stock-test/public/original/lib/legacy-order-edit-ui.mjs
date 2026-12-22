import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
export function createLegacyOrderEditUi({origin,storage,locks,send,newId,onConfirmed}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-order-edit-pending-v1',fail=reason=>({ok:false,reason});
 let view=null;
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 async function submit(c){const r=await send(c);if(!r.ok||r.id!==c.id){if(r.status===409&&['order_changed','quote_changed','authoritative_quote_required','financial_adjustment_required','stock_changed','stock_unavailable'].includes(r.code))storage.removeItem(key);return fail(r.code??'order_save_unconfirmed');}
  storage.removeItem(key);if(storage.getItem(key)!==null)return fail('order_journal_unconfirmed');view=null;onConfirmed?.(r);return {ok:true,total:r.total,replayed:r.replayed};}
 async function open({orderId,populate}){
  try{const r=await send({type:'order_detail_view',orderId});if(!r.ok||!r.order||!Number.isSafeInteger(r.version))return fail('order_view_unconfirmed');
   view={orderId,version:r.version,items:structuredClone(r.order.items),total:r.order.total};await populate?.(structuredClone(r.order));return {ok:true};
  }catch{return fail('order_view_unconfirmed');}
 }
 async function save({doc,orderId,items,expectedTotal}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_order_edit_recovery_required');
   if(view?.orderId!==orderId||!Array.isArray(items))return fail('order_view_unconfirmed');
   const details={customer:doc.getElementById('editOrderCustName')?.value?.trim(),phone:doc.getElementById('editOrderCustPhone')?.value?.trim(),address:doc.getElementById('editOrderCustAddress')?.value?.trim()};
   if(Object.values(details).some(v=>!v))return fail('invalid_order_details');
   const changed=JSON.stringify(items)!==JSON.stringify(view.items);
   const command={id:newId(),type:changed?'edit_plain_cod_items':'edit_order_contact',orderId,expectedVersion:view.version,details};
   if(changed){
    if(items.some(x=>x.isCombo||typeof x.id!=='string'||!Number.isSafeInteger(x.qty)||x.qty<=0)||!Number.isSafeInteger(expectedTotal))return fail('financial_adjustment_required');
    command.items=items.map(x=>({productId:x.id,variantKey:x.color??'',qty:x.qty}));command.expectedTotal=expectedTotal;
   }
   const raw=JSON.stringify(command);storage.setItem(key,raw);if(storage.getItem(key)!==raw)return fail('order_journal_unconfirmed');return submit(command);
  });}catch{return fail('order_save_unconfirmed');}
 }
 async function recover(){try{return await locks.request(key,async()=>{const p=pending();return p?submit(p):fail('no_pending_order_edit');});}catch{return fail('order_save_unconfirmed');}}
 return Object.freeze({open,save,recover});
}
