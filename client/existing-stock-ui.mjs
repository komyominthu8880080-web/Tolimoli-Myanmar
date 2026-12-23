// Candidate production adapter for the original admin stock modal. Never use the old
// browser products array or derive quantities by uniformly dividing colors.
const BUSINESS_ORIGIN='https://www.tolimolimyanmar.com';
export function createProductionStockUi({origin,storage,locks,send,newId,openModal,onConfirmed,onNotice}){
 if(origin!==BUSINESS_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-live-stock-pending-v1',fail=reason=>({ok:false,reason});
 let view=null,opening=0;
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 async function recover(p){
  const r=await send(p);
  if(r.ok!==true||r.id!==p.id){if(['stock_changed','invalid_adjustment','invalid_count','stock_unavailable','stock_mapping_missing','product_archived','catalog_or_finance_changed'].includes(r.code)){storage.removeItem(key);return fail(r.code==='stock_changed'?'stock_changed_refresh_required':r.code);}return fail(r.code??'save_unconfirmed');}
  storage.removeItem(key);
  if(storage.getItem(key)!==null)return fail('save_unconfirmed');
  onConfirmed?.(r.events??[]);
  return {ok:true,events:r.events??[],replayed:r.replayed};
 }
 async function openStockAdjustment({productId,variantKey,doc}){
  const request=++opening;view=null;
  try{
   const r=await send({type:'inventory_view'});if(request!==opening)return fail('stock_view_unconfirmed');if(!r.ok||!Array.isArray(r.rows))return fail('stock_view_unconfirmed');
   const rows=r.rows.filter(p=>p.productId===productId&&!p.archived);
   const targeted=variantKey!==undefined,selected=targeted?rows.find(p=>p.variantKey===variantKey):rows[0];
   if(!selected||!rows.length||rows.some(p=>!Number.isSafeInteger(p.available)||p.available<0||!Number.isSafeInteger(p.version)))return fail('stock_view_unconfirmed');
   const group=doc.getElementById('adjColorSelectGroup'),sel=doc.getElementById('adjColorSelect');
   sel.replaceChildren();
   for(const row of rows){const opt=doc.createElement('option');opt.value=row.variantKey;opt.textContent=(row.variantKey||'No variant')+' — '+row.available;sel.appendChild(opt);}
   if(!targeted&&rows.length>1){const opt=doc.createElement('option');opt.value='';opt.textContent='အရောင်ရွေးချယ်ပါ';opt.disabled=true;sel.prepend(opt);sel.selectedIndex=0;}else sel.value=selected.variantKey;
   sel.disabled=targeted;group.style.display=rows.some(x=>x.variantKey)?'block':'none';
   const info=doc.getElementById('adjProductInfo'),qty=doc.getElementById('adjActionQty');
   const save=doc.querySelector('[data-tlm-action="owner-stock-confirm"]');let saveTarget=doc.getElementById('adjSaveTarget');
   if(!saveTarget&&save){saveTarget=doc.createElement('p');saveTarget.id='adjSaveTarget';saveTarget.style.cssText='font-size:.85rem;color:#f0d29b;border:1px solid #806543;border-radius:9px;padding:8px 10px;margin:8px 0;overflow-wrap:anywhere';save.before(saveTarget);}
   const showSelected=()=>{const row=sel.selectedOptions[0]?.disabled?null:rows.find(x=>x.variantKey===sel.value);info.textContent=row?row.name+' · SKU: '+row.sku+' · အရောင်: '+(row.variantKey||'အရောင်မခွဲ')+' · လက်ကျန် '+row.available+' ခု':'အရောင်ရွေးချယ်ပါ။';if(saveTarget)saveTarget.textContent=row?'SKU: '+row.sku+' · အရောင်: '+(row.variantKey||'အရောင်မခွဲ'):'အရောင်ရွေးချယ်ပါ။';};
   sel.onchange=()=>{showSelected();qty.value='';};showSelected();
   const action=doc.getElementById('adjActionType');if(action&&!Array.from(action.options).some(o=>o.value==='physical_count')){const opt=doc.createElement('option');opt.value='physical_count';opt.textContent='အမှန်ရေတွက်ထည့်မည် (0 အပါအဝင်)';action.append(opt);}if(action){action.value=selected.openingCountConfirmed===0||selected.openingCountConfirmed===1?'physical_count':'in';const sync=()=>{qty.min=action.value==='physical_count'?'0':'1';qty.placeholder=action.value==='physical_count'?'အမှန်ရေတွက်ထားသော အရေအတွက် (0 အပါအဝင်)':'အရေအတွက်';qty.value='';};action.onchange=sync;sync();}
   doc.getElementById('adjActionReason').value='';
   doc.getElementById('adjRecentLogsBox').style.display='none';
   doc.getElementById('adjColorSummaryBadges').style.display='none';
   view={productId,rows,targeted,variantKey};openModal?.('stockAdjustmentModal');onNotice?.('');return {ok:true,rows};
  }catch{return fail('stock_view_unconfirmed');}
 }
 async function confirmStockAdjustment({doc}){
  try{return await locks.request(key,async()=>{
   if(pending())return fail('pending_stock_recovery_required');
   if(!view)return fail('stock_view_unconfirmed');
   const action=doc.getElementById('adjActionType').value,raw=doc.getElementById('adjActionQty').value,units=Number(raw),reason=doc.getElementById('adjActionReason').value.trim();
   if(!['in','out','damage','physical_count'].includes(action)||/customer\s*return|ပြန်လက်ခံ/iu.test(reason))return fail('use_order_return_confirmation');
   if(!raw.trim()||!Number.isSafeInteger(units)||(action==='physical_count'?units<0:units<=0)||(action!=='physical_count'&&!reason)||reason.length>200)return fail('invalid_adjustment');
   const variantSelect=doc.getElementById('adjColorSelect'),variantKey=variantSelect.value,row=variantSelect.selectedOptions[0]?.disabled?null:view.rows.find(r=>r.variantKey===variantKey);
   if(!row||(view.targeted&&variantKey!==view.variantKey))return fail('stock_view_unconfirmed');
   const command=action==='physical_count'?{id:newId(),type:'count',rows:[{productId:view.productId,variantKey,counted:units,expectedVersion:row.version}]}:{id:newId(),type:'adjust',productId:view.productId,variantKey,delta:action==='in'?units:-units,expectedVersion:row.version,reason:action+': '+reason};
   const data=JSON.stringify(command);storage.setItem(key,data);if(storage.getItem(key)!==data)return fail('journal_unconfirmed');
   const result=await recover(command);
   if(result.ok){view=null;onNotice?.('Stock မှတ်တမ်း အတည်ပြု သိမ်းပြီးပါပြီ။');}
   return result;
  });}catch{return fail('stock_not_confirmed');}
 }
 async function recoverPending(){try{return await locks.request(key,async()=>{const p=pending();return p?recover(p):fail('no_pending_stock');});}catch{return fail('stock_not_confirmed');}}
 return Object.freeze({openStockAdjustment,confirmStockAdjustment,recoverPending});
}

// Bind the exact existing stock modal entrypoints; legacy direct mutators are
// never invoked by these replacements. Caller installs after authenticated UI.
export function installProductionStockUi({target,doc,storage,locks,transport=fetch,getIdToken,openModal,onConfirmed,onNotice}){
 if(target?.location?.origin!==BUSINESS_ORIGIN||!doc||typeof getIdToken!=='function')return null;
 const send=async command=>{const token=await getIdToken();if(!token)return {ok:false,code:'owner_identity_required'};const r=await transport('/api/business/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(command),cache:'no-store',credentials:'same-origin',redirect:'error'});const body=await r.json();if(await getIdToken()!==token)return {ok:false,code:'owner_changed'};return body;};
 const newId=()=> 'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const bridge=createProductionStockUi({origin:BUSINESS_ORIGIN,storage,locks,send,newId,openModal,onConfirmed,onNotice});
 if(!bridge)return null;
 const report=async f=>{const r=await f();if(!r.ok)onNotice?.(r.reason==='pending_stock_recovery_required'?'အရင် Stock သိမ်းဆည်းချက် ပြန်စစ်မည် ခလုတ်နှိပ်ပါ။':r.reason==='stock_changed_refresh_required'?'Stock ပြောင်းထားပါသည်။ ပြန်ဖတ်ပြီး အမှန်ပြင်ပါ။':r.reason==='use_order_return_confirmation'?'Return ကို အော်ဒါမှ အကောင်း/အပျက် ခွဲ၍ အတည်ပြုပါ။':r.reason==='invalid_adjustment'?'အရေအတွက် မှန်ကန်စွာထည့်ပါ။ Stock In/Out/Damage အတွက် အကြောင်းပြချက်လိုပါသည်။':r.reason==='stock_unavailable'?'လက်ကျန်ထက် ကျော်ပြီး ထုတ်၍ မရပါ။':'Stock စာရင်း အတည်မပြုရသေးပါ။ ('+r.reason+')');return r;};
 target.openStockAdjustmentModal=(productId,variantKey)=>report(()=>bridge.openStockAdjustment({productId,variantKey,doc}));
 target.confirmStockAdjustment=()=>report(()=>bridge.confirmStockAdjustment({doc}));
 const modal=doc.getElementById('stockAdjustmentModal');if(modal){const recovery=doc.createElement('button');recovery.type='button';recovery.className='btn-secondary';recovery.id='recoverPendingStock';recovery.textContent='Stock သိမ်းဆည်းချက် ပြန်စစ်မည်';recovery.onclick=async()=>{const r=await report(()=>bridge.recoverPending());if(r.ok)onNotice?.('Stock အတည်ပြု မှတ်တမ်း ပြန်တွေ့ပါပြီ။');};(modal.querySelector('.modal-content')??modal).append(recovery);}
 return bridge;
}
