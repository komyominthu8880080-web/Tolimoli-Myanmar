import {isAdminOrigin} from './admin-origin.mjs';
// Candidate production adapter for the original admin stock modal. Never use the old
// browser products array or derive quantities by uniformly dividing colors.
const BUSINESS_ORIGIN='https://www.tolimolimyanmar.com';
export function createProductionStockUi({origin,storage,locks,send,newId,openModal,onConfirmed,onNotice}){
 if(!isAdminOrigin(origin)||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-live-stock-pending-v1',fail=reason=>({ok:false,reason});
 let view=null,opening=0;
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 async function recover(p){
  const r=await send(p);
  if(r.ok!==true||r.id!==p.id){if(['stock_changed','invalid_adjustment','invalid_count','stock_unavailable','stock_mapping_missing','product_archived','catalog_or_finance_changed'].includes(r.code)){storage.removeItem(key);return fail(r.code==='stock_changed'?'stock_changed_refresh_required':r.code);}return fail(r.code??'save_unconfirmed');}
  storage.removeItem(key);
  if(storage.getItem(key)!==null)return fail('save_unconfirmed');
  let refreshUnconfirmed=false;try{const refreshed=await onConfirmed?.(r.events??[],p);refreshUnconfirmed=refreshed===false;}catch{refreshUnconfirmed=true;}
  return {ok:true,events:r.events??[],replayed:r.replayed,refreshUnconfirmed};
 }
 async function openStockAdjustment({productId,variantKey,doc,batch=false,suggestedCounts}){
  const request=++opening;view=null;doc.getElementById('tlmQuickCount')?.remove();
  try{
   const r=await send({type:'inventory_product_view',productId});if(request!==opening)return fail('stock_view_unconfirmed');if(!r.ok||r.productId!==productId||!Array.isArray(r.rows)||r.rows.some(x=>x.productId!==productId))return fail('stock_view_unconfirmed');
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
   view={productId,rows,targeted,variantKey};
   if(!targeted&&rows.length<=20&&rows.every(x=>x.variantKey&&[0,1].includes(x.openingCountConfirmed))&&rows.some(x=>x.openingCountConfirmed===0)){
    const panel=doc.createElement('section');panel.id='tlmQuickCount';panel.style.cssText='background:#14284a;border:1px solid #d8b77c;border-radius:12px;padding:12px;margin:12px 0';
    const heading=doc.createElement('strong');heading.textContent='အရောင်အားလုံး တစ်ခါတည်း ရေတွက်မည်';panel.append(heading);
    const note=doc.createElement('p');note.textContent='SKU: '+selected.sku+' · မရေတွက်ရသေးသော အရောင်များသာ။ ၀ ဖြစ်ပါက ၀ ကိုယ်တိုင်ထည့်ပါ။ ရေတွက်ပြီးသားများ မပြောင်းပါ။';panel.append(note);
    const uncounted=rows.filter(x=>x.openingCountConfirmed===0),inputs=[];
    const suggested=Array.isArray(suggestedCounts)&&suggestedCounts.length===rows.length&&rows.every(x=>x.openingCountConfirmed===0&&x.available===0&&suggestedCounts.filter(c=>c.productId===productId&&c.variantKey===x.variantKey&&c.expectedVersion===x.version&&Number.isSafeInteger(c.counted)&&c.counted>=0&&c.counted<=1000000).length===1)?new Map(suggestedCounts.map(c=>[c.variantKey,c.counted])):null;
    for(const row of uncounted){const label=doc.createElement('label');label.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) 110px;align-items:center;gap:8px;margin:8px 0';const name=doc.createElement('span');name.textContent=row.variantKey;const input=doc.createElement('input');input.type='text';input.inputMode='numeric';input.placeholder='အရေအတွက်';input.setAttribute('aria-label',row.variantKey+' အရေအတွက်');input.style.cssText='width:100%;min-width:0';input.value=suggested?String(suggested.get(row.variantKey)):'';label.append(name,input);panel.append(label);inputs.push({row,input});}
    const total=doc.createElement('p');total.setAttribute('role','status');panel.append(total);
    const submit=doc.createElement('button');submit.type='button';submit.className='btn-gold';submit.textContent='အရောင်အားလုံး အတည်ပြုသိမ်းမည်';panel.append(submit);
    const parse=input=>{const v=input.value.trim().replace(/[၀-၉]/g,d=>String(d.charCodeAt(0)-0x1040));return /^\d+$/.test(v)&&Number.isSafeInteger(+v)&&+v<=1000000?+v:null;};
    const read=()=>inputs.map(x=>({productId,variantKey:x.row.variantKey,counted:parse(x.input),expectedVersion:x.row.version}));
    const update=()=>{const values=read();submit.disabled=values.some(x=>x.counted===null)||view?.productId!==productId;total.textContent=submit.disabled?'အရောင်တိုင်း၏ အရေအတွက် ဖြည့်ပါ။':'စုစုပေါင်း '+values.reduce((a,x)=>a+x.counted,0)+' ခု';};for(const {input} of inputs)input.addEventListener('input',update);
    const batchView=view;
    submit.onclick=async()=>{const values=read();if(submit.disabled||view!==batchView||!panel.isConnected)return;submit.disabled=true;inputs.forEach(x=>x.input.disabled=true);let result;try{result=await locks.request(key,async()=>{if(view!==batchView)return fail('stock_view_unconfirmed');if(pending()||storage.getItem('tlm-live-workbook-count-v1')!==null)return fail('pending_stock_recovery_required');if(values.some(x=>x.counted===null))return fail('invalid_count');const command={id:newId(),type:'count',rows:values},data=JSON.stringify(command);storage.setItem(key,data);if(storage.getItem(key)!==data)return fail('journal_unconfirmed');const r=await recover(command);if(r.ok){if(view===batchView)view=null;onNotice?.(r.refreshUnconfirmed?'အရောင်အားလုံး သိမ်းပြီးပါပြီ။ စာရင်းပြရန် Refresh လုပ်ပေးပါ။':'အရောင်အားလုံး အတည်ပြု သိမ်းပြီးပါပြီ။');}return r;});}catch{result=fail('stock_not_confirmed');}if(!result?.ok){onNotice?.('Stock အတည်မပြုရသေးပါ။ ('+(result?.reason??'stock_not_confirmed')+')');if(result?.reason==='stock_changed_refresh_required'){if(view===batchView)view=null;total.textContent='Stock ပြောင်းထားပါသည်။ ပြန်ဖတ်ပြီးမှ ပြင်ပါ။';}else{inputs.forEach(x=>x.input.disabled=false);update();}}else{total.textContent=result.refreshUnconfirmed?'သိမ်းပြီးပါပြီ။ စာရင်းပြရန် Refresh လုပ်ပေးပါ။':'သိမ်းပြီးပါပြီ။';}};
    info.after(panel);if(batch)info.textContent=selected.name+' · SKU: '+selected.sku;update();
   }
   if(rows.length===1&&rows[0].variantKey===''&&rows[0].openingCountConfirmed===0){const warning=doc.createElement('p');warning.id='tlmQuickCount';warning.textContent='အရောင်အသစ်ခွဲလိုပါက ဒီအရောင်မဲ့စာရင်းကို အရင်အတည်မပြုပါနှင့်။ Stock Inventory မှ အရောင်ထည့်မည် ကို ရွေးပါ။';warning.style.cssText='color:#f0d29b;padding:8px';info.after(warning);}
   openModal?.('stockAdjustmentModal');if(batch)doc.getElementById('tlmQuickCount')?.scrollIntoView?.({block:'nearest'});onNotice?.('');return {ok:true,rows};
  }catch{return fail('stock_view_unconfirmed');}
 }
 async function confirmStockAdjustment({doc}){
  try{return await locks.request(key,async()=>{
   if(pending()||storage.getItem('tlm-live-workbook-count-v1')!==null)return fail('pending_stock_recovery_required');
   if(!view)return fail('stock_view_unconfirmed');
   const action=doc.getElementById('adjActionType').value,raw=doc.getElementById('adjActionQty').value,units=Number(raw),reason=doc.getElementById('adjActionReason').value.trim();
   if(!['in','out','damage','physical_count'].includes(action)||/customer\s*return|ပြန်လက်ခံ/iu.test(reason))return fail('use_order_return_confirmation');
   if(!raw.trim()||!Number.isSafeInteger(units)||(action==='physical_count'?units<0:units<=0)||(action!=='physical_count'&&!reason)||reason.length>200)return fail('invalid_adjustment');
   const variantSelect=doc.getElementById('adjColorSelect'),variantKey=variantSelect.value,row=variantSelect.selectedOptions[0]?.disabled?null:view.rows.find(r=>r.variantKey===variantKey);
   if(!row||(view.targeted&&variantKey!==view.variantKey))return fail('stock_view_unconfirmed');
   const command=action==='physical_count'?{id:newId(),type:'count',rows:[{productId:view.productId,variantKey,counted:units,expectedVersion:row.version}]}:{id:newId(),type:'adjust',productId:view.productId,variantKey,delta:action==='in'?units:-units,expectedVersion:row.version,reason:action+': '+reason};
   const data=JSON.stringify(command);storage.setItem(key,data);if(storage.getItem(key)!==data)return fail('journal_unconfirmed');
   const result=await recover(command);
   if(result.ok){view=null;onNotice?.(result.refreshUnconfirmed?'Stock သိမ်းပြီးပါပြီ။ စာရင်းပြရန် Refresh လုပ်ပေးပါ။':'Stock မှတ်တမ်း အတည်ပြု သိမ်းပြီးပါပြီ။');}
   return result;
  });}catch{return fail('stock_not_confirmed');}
 }
 async function recoverPending(){try{return await locks.request(key,async()=>{const p=pending();if(!p)return fail('no_pending_stock');const r=await recover(p);if(r.ok)view=null;return r;});}catch{return fail('stock_not_confirmed');}}
 return Object.freeze({openStockAdjustment,confirmStockAdjustment,recoverPending});
}

// Bind the exact existing stock modal entrypoints; legacy direct mutators are
// never invoked by these replacements. Caller installs after authenticated UI.
export function installProductionStockUi({target,doc,storage,locks,transport=fetch,getIdToken,openModal,onConfirmed,onNotice}){
 if(!isAdminOrigin(target?.location?.origin)||!doc||typeof getIdToken!=='function')return null;
 const send=async command=>{const token=await getIdToken();if(!token)return {ok:false,code:'owner_identity_required'};const r=await transport('/api/business/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(command),cache:'no-store',credentials:'same-origin',redirect:'error'});const body=await r.json();if(await getIdToken()!==token)return {ok:false,code:'owner_changed'};return body;};
 const newId=()=> 'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const bridge=createProductionStockUi({origin:target.location.origin,storage,locks,send,newId,openModal,onConfirmed,onNotice});
 if(!bridge)return null;
 const report=async f=>{const r=await f();if(!r.ok)onNotice?.(r.reason==='pending_stock_recovery_required'?'အရင် Stock သိမ်းဆည်းချက် ပြန်စစ်မည် ခလုတ်နှိပ်ပါ။':r.reason==='stock_changed_refresh_required'?'Stock ပြောင်းထားပါသည်။ ပြန်ဖတ်ပြီး အမှန်ပြင်ပါ။':r.reason==='use_order_return_confirmation'?'Return ကို အော်ဒါမှ အကောင်း/အပျက် ခွဲ၍ အတည်ပြုပါ။':r.reason==='invalid_adjustment'?'အရေအတွက် မှန်ကန်စွာထည့်ပါ။ Stock In/Out/Damage အတွက် အကြောင်းပြချက်လိုပါသည်။':r.reason==='stock_unavailable'?'လက်ကျန်ထက် ကျော်ပြီး ထုတ်၍ မရပါ။':'Stock စာရင်း အတည်မပြုရသေးပါ။ ('+r.reason+')');return r;};
 target.openStockAdjustmentModal=(productId,variantKey,options={})=>report(()=>bridge.openStockAdjustment({productId,variantKey,doc,batch:options.batch===true,suggestedCounts:options.suggestedCounts}));
 target.confirmStockAdjustment=()=>report(()=>bridge.confirmStockAdjustment({doc}));
 const modal=doc.getElementById('stockAdjustmentModal');if(modal){const recovery=doc.createElement('button');recovery.type='button';recovery.className='btn-secondary';recovery.id='recoverPendingStock';recovery.textContent='Stock သိမ်းဆည်းချက် ပြန်စစ်မည်';recovery.onclick=async()=>{const r=await report(()=>bridge.recoverPending());if(r.ok){const panel=doc.getElementById('tlmQuickCount');for(const el of panel?.querySelectorAll('input,button')??[])el.disabled=true;onNotice?.(r.refreshUnconfirmed?'Stock မှတ်တမ်း ပြန်တွေ့ပြီးပါပြီ။ စာရင်းပြရန် Refresh လုပ်ပေးပါ။':'Stock အတည်ပြု မှတ်တမ်း ပြန်တွေ့ပါပြီ။');}};(modal.querySelector('.modal-content')??modal).append(recovery);}
 return bridge;
}
