import {isAdminOrigin} from './admin-origin.mjs';
// Owner-only physical count import. File contents stay local until existing
// versioned count commands are explicitly approved. No product/color creation.
const ORIGIN='https://www.tolimolimyanmar.com';
export const WORKBOOK_JOURNAL='tlm-live-workbook-count-v1';
const STOCK_JOURNAL='tlm-live-stock-pending-v1', PRODUCT_JOURNAL='tlm-live-product-pending-v1', BATCH=20;
const key=(a,b)=>JSON.stringify([a,b]);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const int=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const text=(v,n)=>typeof v==='string'&&v.length<=n&&v===v.normalize('NFC');
const id=v=>typeof v==='string'&&/^OP-[a-f0-9]{32}$/.test(v);
const require=(x,reason)=>{if(!x)throw Error(reason)};
export function buildWorkbookPlan(file,inventory){
 require(exact(file,['schema','rows'])&&file.schema==='tlm-physical-count-v1'&&Array.isArray(file.rows)&&file.rows.length>0&&file.rows.length<=500,'invalid_workbook');
 require(inventory?.ok&&Array.isArray(inventory.rows)&&inventory.rows.length>0,'inventory_unconfirmed');
 const live=new Map(),seen=new Set();
 for(const r of inventory.rows){if(r.archived)continue;const k=key(r.sku,r.variantKey);require(!live.has(k)&&typeof r.productId==='string'&&text(r.sku,120)&&text(r.variantKey,120)&&int(r.available)&&Number.isSafeInteger(r.version)&&r.version>=0&&Number.isSafeInteger(r.metadataVersion)&&r.metadataVersion>=0&&[0,1].includes(r.openingCountConfirmed),'inventory_unconfirmed_or_checkout_on');live.set(k,r);}
 const rows=[];
 for(const r of file.rows){
  require(exact(r,['sku','name','variantKey','before','confirmed','counted'])&&text(r.sku,120)&&r.sku.length>0&&typeof r.name==='string'&&r.name.length<=500&&text(r.variantKey,120)&&int(r.before)&&int(r.counted)&&[0,1].includes(r.confirmed),'invalid_workbook_row');
  const k=key(r.sku,r.variantKey);require(!seen.has(k),'duplicate_workbook_row');seen.add(k);const s=live.get(k);
  require(s&&s.name===r.name&&s.available===r.before&&s.openingCountConfirmed===r.confirmed,'workbook_baseline_changed: '+r.sku+' / '+r.variantKey);
  rows.push({...r,productId:s.productId,expectedVersion:s.version,expectedMetadataVersion:s.metadataVersion,skip:r.confirmed===1&&r.before===r.counted});
 }
 return rows;
}
export function makeWorkbookJournal(rows,newId){
 const targets=rows.filter(r=>!r.skip),batches=[];
 for(let i=0;i<targets.length;i+=BATCH){
  const chunk=targets.slice(i,i+BATCH),op=newId();require(id(op)&&!batches.some(b=>b.command.id===op),'invalid_id');
  batches.push({command:{id:op,type:'count',openingOnly:true,rows:chunk.map(r=>({productId:r.productId,variantKey:r.variantKey,counted:r.counted,expectedVersion:r.expectedVersion,expectedMetadataVersion:r.expectedMetadataVersion,expectedConfirmed:r.confirmed}))},receipt:null});
 }
 return {schema:'tlm-workbook-journal-v1',rows,batches};
}
function verifyBatch(b,targets,receipt){
 require(receipt?.ok===true&&receipt.id===b.command.id&&Array.isArray(receipt.events),'receipt_unconfirmed');
 const expected=new Map();
 for(const r of b.command.rows){const t=targets.find(x=>x.productId===r.productId&&x.variantKey===r.variantKey);require(t,'journal_invalid');if(t.before!==t.counted)expected.set(key(t.productId,t.variantKey),t);}
 require(receipt.events.length===expected.size,'receipt_event_mismatch');
 for(const e of receipt.events){const k=key(e.productId,e.variantKey),r=expected.get(k);require(r&&e.before===r.before&&e.after===r.counted&&e.version===r.expectedVersion+1&&e.reason==='physical_sellable_count','receipt_event_mismatch');expected.delete(k);}
 return {id:receipt.id,events:receipt.events};
}
export function verifyWorkbookInventory(j,inventory){
 require(inventory?.ok&&Array.isArray(inventory.rows),'inventory_unconfirmed');
 const map=new Map();
 for(const r of inventory.rows){if(r.archived)continue;const k=key(r.productId,r.variantKey);require(!map.has(k),'inventory_duplicate');map.set(k,r);}
 for(const t of j.rows){const r=map.get(key(t.productId,t.variantKey));require(r&&r.sku===t.sku&&r.name===t.name&&r.available===t.counted&&r.openingCountConfirmed===1&&r.metadataVersion===t.expectedMetadataVersion&&r.version===t.expectedVersion+(t.before===t.counted?0:1),'inventory_readback_mismatch: '+t.sku);}
 return {count:j.rows.length,units:j.rows.reduce((sum,r)=>sum+r.counted,0),confirmed:inventory.rows.filter(r=>!r.archived&&r.openingCountConfirmed===1).length,total:inventory.rows.filter(r=>!r.archived).length};
}
export async function runWorkbookJournal(j,{send,persist,onProgress=()=>{},isReady=()=>true}){
 require(j?.schema==='tlm-workbook-journal-v1'&&Array.isArray(j.rows)&&j.rows.length<=500&&j.rows.length>0&&Array.isArray(j.batches),'journal_invalid');
 const targets=j.rows.filter(r=>!r.skip),ids=j.batches.map(b=>b?.command?.id);let n=0;
 const expected=makeWorkbookJournal(j.rows,()=>ids[n++]);
 require(expected.batches.length===j.batches.length&&j.batches.every((b,i)=>JSON.stringify(b.command)===JSON.stringify(expected.batches[i].command)),'journal_invalid');
 const distinct=new Set();
 for(const r of j.rows){const k=key(r.productId,r.variantKey);require(typeof r.productId==='string'&&text(r.sku,120)&&text(r.variantKey,120)&&typeof r.name==='string'&&r.name.length<=500&&int(r.before)&&int(r.counted)&&Number.isSafeInteger(r.expectedVersion)&&r.expectedVersion>=0&&Number.isSafeInteger(r.expectedMetadataVersion)&&r.expectedMetadataVersion>=0&&[0,1].includes(r.confirmed)&&r.skip===(r.confirmed===1&&r.before===r.counted)&&!distinct.has(k),'journal_invalid');distinct.add(k);}
 for(const b of j.batches){
  require(isReady(),'owner_required');
  if(b.receipt){verifyBatch(b,targets,{ok:true,...b.receipt});continue;}
  // Same exact ID and intent even after a timeout/reload. Never rebase a stale row.
  const r=await send(b.command);b.receipt=verifyBatch(b,targets,r);
  persist(j);onProgress(j.batches.filter(x=>x.receipt).length,j.batches.length);
 }
 require(isReady(),'owner_required');
 return verifyWorkbookInventory(j,await send({type:'inventory_view'}));
}

export function mountWorkbookCountUi({target,doc,root,storage,locks,send,isReady,onStale,onVerified}){
 if(!isAdminOrigin(target?.location?.origin)||!root||!storage||!locks?.request)return null;
 const add=(p,tag,label)=>{const e=doc.createElement(tag);if(label!==undefined)e.textContent=label;p.append(e);return e;};
 const panel=add(root,'details');panel.id='tlmWorkbookCount';root.prepend(panel);panel.style.cssText='border:1px solid #d8b77c;border-radius:12px;padding:12px;margin:12px 0';
 add(panel,'summary','Stock ဖိုင် အစုလိုက်ရေတွက် သိမ်းရန်');
 add(panel,'p','စစ်ပြီးသား Stock ရေတွက်ဖိုင် JSON သာ။ အရောင်အသစ်၊ အော်ဒါ၊ ငွေစာရင်း မပြောင်းပါ။ Checkout မဖွင့်ပါ။');
 const input=add(panel,'textarea');input.setAttribute('aria-label','Stock ရေတွက်ဖိုင် JSON');input.rows=3;input.placeholder='အတည်ပြု Stock ဖိုင် JSON';input.autocomplete='off';input.spellcheck=false;
 const file=add(panel,'input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Stock ရေတွက်ဖိုင် ရွေးရန်');
 const button=(label)=>{const b=add(panel,'button',label);b.type='button';b.className='btn-secondary';return b};
 const preview=button('Stock ဖိုင် တိုက်စစ်မည်'),out=add(panel,'p');out.setAttribute('role','status');out.setAttribute('aria-live','polite');
 const list=add(panel,'div');list.style.cssText='max-height:280px;overflow:auto;white-space:pre-wrap;font-size:.82rem';
 const label=add(panel,'label'),consent=add(label,'input');consent.type='checkbox';label.append(doc.createTextNode(' အရေအတွက်အသစ်နှင့် 0 အားလုံးကို စစ်ဆေးပြီး အတည်ပြုပါသည်။'));
 const save=button('အတည်ပြု၍ Stock အစုလိုက် သိမ်းမည်'),resume=button('ကျန် Stock သိမ်းဆည်းမှု ပြန်စစ်၍ ဆက်လုပ်မည်');
 let plan=null,busy=false;
 const get=()=>{const v=storage.getItem(WORKBOOK_JOURNAL);return v===null?null:JSON.parse(v)};
 const persist=j=>{const raw=JSON.stringify(j);storage.setItem(WORKBOOK_JOURNAL,raw);require(storage.getItem(WORKBOOK_JOURNAL)===raw,'journal_unconfirmed')};
 const sync=()=>{let existing;try{existing=get()}catch{existing=true}preview.disabled=busy||!!existing;save.disabled=busy||!plan||!consent.checked||!!existing;resume.hidden=!existing;resume.disabled=busy||!consent.checked;input.disabled=file.disabled=busy||!!existing;};
 const clear=()=>{panel.querySelector('#tlmWorkbookReceiptDownload')?.remove();panel.querySelector('#tlmWorkbookReceiptClear')?.remove();plan=null;consent.checked=false;input.value='';file.value='';list.textContent='';out.textContent='';sync()};
 input.oninput=()=>{plan=null;consent.checked=false;list.textContent='';sync()};
 file.onchange=async()=>{try{const f=file.files?.[0];if(!f||f.size>500000)throw Error('invalid_workbook');input.value=await f.text();input.oninput();}catch(e){out.textContent='ဖိုင် မဖတ်နိုင်ပါ။ '+e.message}};
 consent.onchange=sync;
 preview.onclick=async()=>{if(!isReady()||busy)return;plan=null;consent.checked=false;busy=true;sync();try{require(input.value.length<=500000,'invalid_workbook');const f=JSON.parse(input.value);require(!get()&&!storage.getItem(STOCK_JOURNAL)&&!storage.getItem(PRODUCT_JOURNAL),'pending_stock_recovery_required');plan=buildWorkbookPlan(f,await send({type:'inventory_view'}));require(isReady(),'owner_required');const changed=plan.filter(x=>!x.skip);out.textContent='စစ်ပြီး: '+plan.length+' ကြောင်း · လက်ရှိ '+plan.reduce((n,x)=>n+x.before,0)+' ခု → '+plan.reduce((n,x)=>n+x.counted,0)+' ခု · သိမ်းရန် '+changed.length+' ကြောင်း · 0 '+plan.filter(x=>x.counted===0).length+' ကြောင်း';list.textContent=plan.map(x=>x.sku+' | '+(x.variantKey||'အရောင်မခွဲ')+' | '+x.before+' → '+x.counted+(x.skip?' (အတည်ပြုပြီးသား)':'')).join('\n');}catch(e){plan=null;list.textContent='';out.textContent='စစ်ဆေးမှု မအောင်မြင်ပါ: '+e.message}finally{busy=false;sync()}};
 async function execute(recovering){
  if(!isReady()||busy||!consent.checked)return;busy=true;sync();
  try{await locks.request(STOCK_JOURNAL,async()=>{
   require(isReady()&&!storage.getItem(STOCK_JOURNAL)&&!storage.getItem(PRODUCT_JOURNAL),'pending_stock_recovery_required');
   let j=get();
   if(recovering){require(j,'no_pending_workbook');}
   else{require(!j&&plan,'workbook_preview_required');const newId=()=> 'OP-'+Array.from(target.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');j=makeWorkbookJournal(plan,newId);persist(j);}
   onStale?.();out.textContent='Stock သိမ်းနေပါသည်…';
   const result=await runWorkbookJournal(j,{send,persist,isReady,onProgress:(done,n)=>{out.textContent='Stock အစု '+done+' / '+n+' သိမ်းပြီးပါပြီ။'}});
   // Save exact receipt evidence for download; confirmation remains separate from display.
   const data=JSON.stringify(j);panel.querySelector('#tlmWorkbookReceiptDownload')?.remove();panel.querySelector('#tlmWorkbookReceiptClear')?.remove();const a=add(panel,'a','အတည်ပြု Stock မှတ်တမ်း JSON ထုတ်မည်');a.id='tlmWorkbookReceiptDownload';const url=target.URL.createObjectURL(new Blob([data],{type:'application/json'}));a.href=url;a.download='Tolimoli-Stock-Count-Receipt.json';const finish=button('မှတ်တမ်း ထုတ်ပြီးပါပြီ၊ ပြီးဆုံးမည်');finish.id='tlmWorkbookReceiptClear';finish.disabled=true;a.onclick=()=>{finish.disabled=false;};finish.onclick=()=>{if(!isReady()||busy||storage.getItem(WORKBOOK_JOURNAL)!==data)return;storage.removeItem(WORKBOOK_JOURNAL);require(storage.getItem(WORKBOOK_JOURNAL)===null,'journal_unconfirmed');target.URL.revokeObjectURL(url);a.remove();finish.remove();sync();};
   plan=null;consent.checked=false;input.value='';file.value='';list.textContent='';out.textContent='Stock '+result.count+' ကြောင်း / '+result.units+' ခု အတည်ပြုပြီးပါပြီ။ စုစုပေါင်း ရေတွက်ပြီး '+result.confirmed+' / '+result.total+' · Checkout မဖွင့်ပါ။';onVerified?.(result);
  })}catch(e){out.textContent='Stock မပြီးသေးပါ။ တူညီသော မှတ်တမ်းဖြင့် ပြန်စစ်ပါ: '+e.message}finally{busy=false;sync()}
 }
 save.onclick=()=>execute(false);resume.onclick=()=>execute(true);panel.addEventListener('toggle',sync);sync();return {clear};
}
