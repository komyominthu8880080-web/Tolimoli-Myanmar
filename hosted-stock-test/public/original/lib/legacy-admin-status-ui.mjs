// Exact existing Admin select labels; never treat a dispatched Return as
// permission to restock unseen goods. Count spreadsheets have explicit version.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
const statusAllowed=new Set(['ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး','ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး','ပစ္စည်းငြင်းပယ်/Cancel (Returned)']);
export function createLegacyAdminStatusUi({origin,storage,locks,send,newId,onConfirmed,confirmPreview}){
 if(origin!==FENCE_TEST_ORIGIN||!storage||!locks?.request||typeof send!=='function')return null;
 const key='tlm-legacy-qa-admin-status-v1',fail=reason=>({ok:false,reason});
 const pending=()=>{const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw);};
 const submit=async p=>{const r=await send(p);if(r.ok!==true||r.id!==p.id){
  // Explicit conflicts prove no commit for this key; unknown responses retain it.
  if(r.status===409&&['order_changed','stock_changed','stock_unavailable','physical_return_required','status_requires_separate_workflow','invalid_return_intake','invalid_return_reason','return_quantity_exceeds_order','physical_return_not_available','legacy_order_changed','legacy_review_required','legacy_item_mapping_required','legacy_financial_review_required','legacy_payment_review_required','legacy_enrollment_invalid','legacy_historical_resolution_unverified','legacy_physical_status_unverified','legacy_enrollment_required','cod_settlement_unverified','invalid_payment_evidence','payment_amount_unverified','payment_already_resolved','refund_review_required','payment_reference_reused','payment_evidence_schema_required','prepaid_payment_unverified'].includes(r.code))storage.removeItem(key);
  return fail(r.code??'save_unconfirmed');
 }storage.removeItem(key);if(storage.getItem(key)!==null)return fail('save_unconfirmed');onConfirmed?.(r);return {ok:true,updated:r.updated,events:r.events,replayed:r.replayed,returnStatus:r.returnStatus,returnSellable:r.returnSellable,returnDamaged:r.returnDamaged,returnFinancialReview:r.returnFinancialReview,paymentState:r.paymentState,recordedAmount:r.recordedAmount};};
 const journal=async p=>{const data=JSON.stringify(p);storage.setItem(key,data);if(storage.getItem(key)!==data)return fail('journal_unconfirmed');return submit(p);};
 const wrap=fn=>locks.request(key,async()=>{if(pending())return fail('pending_admin_recovery_required');return fn();});
 async function bulkStatus({doc}){
  try{return await wrap(async()=>{
   const ids=Array.from(doc.querySelectorAll('.admin-order-chk:checked'),cb=>String(cb.value));
   const status=doc.getElementById('adminBulkStatusSelect')?.value;
   if(!statusAllowed.has(status))return fail('status_requires_separate_workflow');
   if(!ids.length||ids.length>100||new Set(ids).size!==ids.length)return fail('invalid_order_batch');
   const view=await send({type:'order_view'});if(!view.ok)return fail('order_view_unconfirmed');
   const rows=ids.sort().map(orderId=>{const r=view.rows.find(r=>r.orderId===orderId);return r?{orderId,expectedVersion:r.version}:null;});
   if(rows.some(r=>!r))return fail('historical_order_requires_reconciliation');
   if(await confirmPreview?.({status,rows})!==true)return fail('preview_not_accepted');
   return journal({id:newId(),type:'bulk_status',rows,status});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 async function orderStatus({doc,orderId}){
  try{return await wrap(async()=>{
   const status=doc.getElementById('dtlOrderStatusSelect')?.value;
   if(!statusAllowed.has(status))return fail('status_requires_separate_workflow');
   if(doc.getElementById('dtlVoucherFile')?.files?.length)return fail('attachment_requires_verified_upload');
   const view=await send({type:'order_view'}),row=view.rows?.find(r=>r.orderId===orderId);
   if(!row)return fail('historical_order_requires_reconciliation');
   const details={busLineName:doc.getElementById('dtlBusLine')?.value?.trim()??'',stationPhone:doc.getElementById('dtlStationPhone')?.value?.trim()??'',stationAddress:doc.getElementById('dtlStationAddress')?.value?.trim()??'',voucherNo:doc.getElementById('dtlVoucherNo')?.value?.trim()??'',cancelRemark:doc.getElementById('dtlCancelRemark')?.value?.trim()??''};
   if(await confirmPreview?.({status,rows:[row],details})!==true)return fail('preview_not_accepted');
   return journal({id:newId(),type:'order_status',orderId,expectedVersion:row.version,status,details});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 const reasons=['buyer_refused','damaged_in_transit','customer_return','other'];
 async function returnIntake({orderId,expectedVersion,rows,reason}){
  try{return await wrap(async()=>{
   if(!reasons.includes(reason)||!Array.isArray(rows)||!rows.length||rows.length>20)return fail('invalid_return_intake');
   const view=await send({type:'return_view',orderId});
   if(!view.ok||view.version!==expectedVersion)return fail('order_changed');
   const seen=new Set();
   for(const r of rows){
    const l=view.lines.find(x=>x.productId===r.productId&&x.variantKey===r.variantKey),k=JSON.stringify([r.productId,r.variantKey]);
    if(!l||seen.has(k)||![r.sellable,r.damaged].every(n=>Number.isSafeInteger(n)&&n>=0)||!(r.sellable+r.damaged>0)||r.sellable+r.damaged>l.remaining)return fail('invalid_return_intake');
    seen.add(k);
   }
   if(await confirmPreview?.({status:'ပြန်ရောက်ပစ္စည်း စစ်ဆေးလက်ခံခြင်း',orderId,rows,reason})!==true)return fail('preview_not_accepted');
   return journal({type:'return_intake',id:newId(),orderId,expectedVersion,rows,reason});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 async function legacyAction({orderId,expectedVersion,type,fields}){
  try{return await wrap(async()=>{
   const allowed=['legacy_enroll','legacy_close_historical','legacy_verify_payment','legacy_confirm_uncollected_cod','legacy_dispatch','legacy_deliver','legacy_settle_cod','legacy_return_intake','legacy_close_uncollected_return'];
   if(!allowed.includes(type)||!fields||Object.keys(fields).some(k=>!['evidence','physicalStatus','paymentReview','receivedAmount','reason','rows','confirmedNoRefundDue','openingTreatment','priorReturnsConfirmedNone','resolution','confirmedPreviouslyAccounted','provider','reference','confirmedNotCollected'].includes(k)))return fail('invalid_legacy_command');
   const view=await send({type:'legacy_view',orderId});
   if(!view.ok||view.version!==expectedVersion)return fail('legacy_order_changed');
   if(await confirmPreview?.({status:'အော်ဒါဟောင်း အခြေအနေအတည်ပြုခြင်း',orderId,rows:fields.rows??[],type})!==true)return fail('preview_not_accepted');
   return journal({...fields,type,id:newId(),orderId,expectedVersion});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 async function paymentAction({orderId,expectedVersion,type,amount,reference,evidence}){
  try{return await wrap(async()=>{
   if(!['verify_prepaid_payment','record_prepaid_refund','settle_cod'].includes(type)||!Number.isSafeInteger(amount)||amount<=0)return fail('invalid_payment_evidence');
   const v=await send({type:'order_detail_view',orderId});
   if(!v.ok||v.version!==expectedVersion)return fail('order_changed');
   if(amount!==v.order.total)return fail('payment_amount_unverified');
   const cod=type==='settle_cod';
   if(cod?(v.order.payment!=='COD'||v.orderStatus!=='delivered'||v.order.returnStatus):type==='verify_prepaid_payment'?(v.order.payment==='COD'||v.order.paymentState!=='awaiting_verification'):(v.order.payment==='COD'||v.order.paymentState!=='prepaid_verified'||v.order.returnComplete!==true||v.order.returnFinancialReview!==true))return fail('invalid_payment_evidence');
   if(!cod&&(!/^[A-Za-z0-9_-]{8,100}$/.test(reference??'')||typeof evidence!=='string'||!evidence.trim()||evidence.length>400))return fail('invalid_payment_evidence');
   if(await confirmPreview?.({status:'အမှန်တကယ် အတည်ပြုထားသော ငွေမှတ်တမ်း',orderId,type,amount,provider:v.order.payment,rows:[]})!==true)return fail('preview_not_accepted');
   return journal(cod?{id:newId(),type,orderId,expectedVersion,receivedAmount:amount}:{id:newId(),type,orderId,expectedVersion,provider:v.order.payment,amount,reference,evidence});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 let activePayment=null;
 async function renderPayment({doc,orderId}){
  const anchor=doc.getElementById('statusChangeNotice');if(!anchor?.parentNode)return;
  doc.getElementById('tlmTestPaymentEvidence')?.remove();
  const panel=doc.createElement('section');panel.id='tlmTestPaymentEvidence';anchor.parentNode.insertBefore(panel,anchor.nextSibling);activePayment=panel;
  const v=await send({type:'order_detail_view',orderId});if(activePayment!==panel)return;if(!v.ok){panel.remove();return;}
  const o=v.order;
  let type=null;
  if(o.payment==='COD'&&v.orderStatus==='delivered'&&!o.returnStatus&&o.paymentState==='collect_on_delivery')type='settle_cod';
  else if(o.payment!=='COD'&&v.orderStatus==='pending'&&o.paymentState==='awaiting_verification')type='verify_prepaid_payment';
  else if(o.payment!=='COD'&&o.returnComplete===true&&o.returnFinancialReview===true&&o.paymentState==='prepaid_verified')type='record_prepaid_refund';
  if(!type){panel.remove();return;}
  const add=(tag,text,parent=panel)=>{const x=doc.createElement(tag);if(text)x.textContent=text;parent.appendChild(x);return x;};
  const label={settle_cod:'COD စာရင်းရှင်းရန်',verify_prepaid_payment:'Prepaid ငွေဝင် စစ်ဆေးအတည်ပြုရန်',record_prepaid_refund:'ပြန်အမ်းငွေ အထောက်အထား မှတ်တမ်းတင်ရန်'};
  add('h4',label[type]);add('p','စမ်းသပ်မှတ်တမ်းသာ။ ငွေလွှဲခြင်း အလိုအလျောက် မလုပ်ပါ။ စစ်ဆေးပြီးသား အမှန်တကယ်ငွေမှတ်တမ်းကိုသာ ထည့်ပါ။');
  add('p','အော်ဒါတန်ဖိုး: '+o.total.toLocaleString()+' Ks · '+o.payment);
  const amount=add('input','',add('label','စစ်ပြီး ပမာဏ (Ks)'));amount.type='number';amount.min='1';amount.step='1';
  let ref,proof;
  if(type!=='settle_cod'){ref=add('input','',add('label','Transaction reference'));proof=add('input','',add('label','စစ်ဆေးမှု မှတ်တမ်းအညွှန်း'));ref.maxLength=100;proof.maxLength=400;}
  const checked=add('input','',add('label','ငွေမှတ်တမ်း အမှန်ဖြစ်ကြောင်း စစ်ပြီးပါပြီ'));checked.type='checkbox';
  const notice=add('p',''),btn=add('button','ငွေစာရင်း အတည်ပြု သိမ်းမည်');btn.type='button';
  btn.onclick=async()=>{if(!checked.checked){notice.textContent='အမှန်တကယ် စစ်ပြီးကြောင်း အတည်ပြုပါ';return;}btn.disabled=true;
   const r=await paymentAction({orderId,expectedVersion:v.version,type,amount:Number(amount.value),reference:ref?.value??'',evidence:proof?.value??''});
   if(activePayment!==panel)return;
   if(r.ok){panel.replaceChildren();add('p','ငွေမှတ်တမ်း သိမ်းပြီးပါပြီ။');await renderReturn({doc,orderId});}
   else{notice.textContent='မသိမ်းရသေးပါ: '+r.reason;btn.disabled=false;}
  };
 }
 let activeReturn=null;
 async function renderReturn({doc,orderId}){
  const anchor=doc.getElementById('statusChangeNotice');if(!anchor?.parentNode)return;
  const old=doc.getElementById('tlmTestReturnIntake');old?.remove();
  const panel=doc.createElement('section');panel.id='tlmTestReturnIntake';anchor.parentNode.insertBefore(panel,anchor.nextSibling);activeReturn=panel;
  panel.textContent='ပြန်ရောက်ပစ္စည်း စစ်ဆေးနေပါသည်…';
  const view=await send({type:'return_view',orderId});if(activeReturn!==panel)return;
  panel.textContent='';if(!view.ok){
   if(view.code==='historical_order_requires_reconciliation'){const legacy=await send({type:'legacy_view',orderId});if(activeReturn!==panel)return;if(legacy.ok){renderLegacy({doc,panel,orderId,view:legacy});return;}}
   panel.remove();return;
  }
  const add=(tag,text,parent=panel)=>{const x=doc.createElement(tag);if(text)x.textContent=text;parent.appendChild(x);return x;};
  add('h4','Return ပြန်ရောက်ပစ္စည်း စစ်ဆေးလက်ခံခြင်း');
  add('p','အကောင်းကိုသာ ရောင်းနိုင်သော Stock ထဲ ပြန်ပေါင်းပါမည်။ ပျက်စီးကို သီးသန့်မှတ်ပါမည်။');
  const reason=add('select','');for(const [v,t] of [['','အကြောင်းရင်းရွေးပါ'],['buyer_refused','ဝယ်သူမယူ၍ ပြန်လာ'],['damaged_in_transit','ပို့ဆောင်စဉ် ပျက်စီး'],['customer_return','ဝယ်သူပြန်ပို့'],['other','အခြား']]){const opt=add('option',t,reason);opt.value=v;}
  const controls=[];
  for(const row of view.lines.filter(x=>x.remaining>0)){
   const box=add('div','');add('strong',(row.name??row.productId)+(row.variantKey?' / '+row.variantKey:'')+' · ကျန် '+row.remaining,box);
   const input=(label)=>{const el=add('label',label,box),i=add('input','',el);i.type='number';i.min='0';i.max=String(row.remaining);i.step='1';i.value='0';return i;};
   controls.push({row,good:input('အကောင်း'),bad:input('ပျက်စီး')});
  }
  const notice=add('p',''),btn=add('button','စစ်ဆေးပြီး Return လက်ခံမည်');btn.type='button';
  btn.onclick=async()=>{btn.disabled=true;
   const rows=controls.map(({row,good,bad})=>({productId:row.productId,variantKey:row.variantKey,sellable:good.value===''?NaN:Number(good.value),damaged:bad.value===''?NaN:Number(bad.value)}));
   if(rows.some(r=>!Number.isSafeInteger(r.sellable)||!Number.isSafeInteger(r.damaged))){notice.textContent='အရေအတွက် အပြည့်အစုံထည့်ပါ';btn.disabled=false;return;}
   const r=await returnIntake({orderId,expectedVersion:view.version,reason:reason.value,rows:rows.filter(x=>x.sellable||x.damaged)});
   if(activeReturn!==panel)return;
   if(r.ok){notice.textContent='Return သိမ်းပြီးပါပြီ။'+(r.returnFinancialReview?' ငွေစာရင်း သီးခြားစစ်ရန်။':'');await renderReturn({doc,orderId});await renderPayment({doc,orderId});}
   else{notice.textContent='မသိမ်းရသေးပါ: '+r.reason;btn.disabled=false;}
  };
 }
 function renderLegacy({doc,panel,orderId,view}){
  const add=(tag,text,parent=panel)=>{const x=doc.createElement(tag);if(text)x.textContent=text;parent.appendChild(x);return x;};
  add('h4','အော်ဒါဟောင်း ဆက်လက်လုပ်ဆောင်ခြင်း (TEST)');
  add('p','အရောင်းမှတ်တမ်းဟောင်း မပြောင်းပါ။ Stock အသစ်တွင် ဖယ်ထားသော ပစ္စည်းကိုသာ စစ်ဆေးလက်ခံပါ။');
  const evidence=add('input','');evidence.placeholder='အထောက်အထား (ဘောင်ချာ/မှတ်တမ်းအညွှန်း)';
  const status=add('p',''),buttons=[];
  const action=(text,type,getFields=()=>({}))=>{const b=add('button',text);b.type='button';buttons.push(b);b.onclick=async()=>{
   if(!evidence.value.trim()){status.textContent='အထောက်အထား ဖြည့်ပါ';return;}
   for(const x of buttons)x.disabled=true;
   const r=await legacyAction({orderId,expectedVersion:view.version,type,fields:{evidence:evidence.value.trim(),...getFields()}});
   if(activeReturn!==panel)return;
   if(r.ok)await renderReturn({doc,orderId});else{status.textContent='မသိမ်းရသေးပါ: '+r.reason;for(const x of buttons)x.disabled=false;}
  };};
  const pick=(options)=>{const el=add('select','');for(const [value,label] of options){const opt=add('option',label,el);opt.value=value;}return el;};
  if(!view.state){
   if(view.disposition==='deferred_pending'){
    add('p','Pending အတိုင်း ထားရှိသည်။ အောက်ပါ အချက်များကို ကိုယ်တိုင် အတည်ပြုပြီးမှ ပြောင်းပါ။');
    const closing=pick([['','ရွေးချယ်ပါ'],['settled_before_opening','စာရင်းဖွင့်မီ ရောင်းပြီး/ငွေရှင်းပြီး'],['returned_before_opening','စာရင်းဖွင့်မီ Return နှင့် ငွေစာရင်း အပြီးရှင်း']]);
    const l=add('label','အရင်က Stock/ငွေစာရင်း အပြီးမှတ်တမ်းတင်ထားကြောင်း အတည်ပြု'),cb=add('input','',l);cb.type='checkbox';
    action('အရောင်းဟောင်း အခြေအနေသာ ပြောင်းမည်','legacy_close_historical',()=>({resolution:closing.value,confirmedPreviouslyAccounted:cb.checked===true}));
    const physical=pick([['','ရွေးချယ်ပါ'],['packed','ထုပ်ပိုးပြီး'],['dispatched','ပို့ပြီး'],['delivered','ဝယ်သူ လက်ခံပြီး']]);
    const treatment=pick([['','Stock အခြေအနေ ရွေးချယ်ပါ'],['excluded_from_opening','Opening ရေတွက်မှုတွင် မပါခဲ့'],['counted_and_reserve_now','Opening တွင် ပါခဲ့၍ ယခု Stock ဖယ်ထားမည်']]);
    const payment=pick([['payment_review','ငွေစာရင်း စစ်ရန်'],...(view.source.payment==='COD'?[['uncollected_cod','COD မကောက်ရသေး']]:[])]);
    const label=add('label','အရင် Return လက်ခံထားမှု မရှိကြောင်း အတည်ပြု'),check=add('input','',label);check.type='checkbox';
    action('အော်ဒါ အခြေအနေ အတည်ပြုမည်','legacy_enroll',()=>({physicalStatus:physical.value,paymentReview:payment.value,openingTreatment:treatment.value,priorReturnsConfirmedNone:check.checked===true}));
    return;
   }
   const physical=pick(view.disposition==='segregated_not_sellable'?[['packed','ထုပ်ပိုးပြီး သီးသန့်ဖယ်ထား']]:[['dispatched','ပို့ပြီး'],['delivered','ဝယ်သူလက်ခံပြီး']]);
   const payment=pick([['payment_review','ငွေပေးချေမှု သီးခြားစစ်ရန်'],...(view.source.payment==='COD'?[['uncollected_cod','COD မကောက်ရသေးကြောင်း အတည်ပြု']]:[])]);
   action('အော်ဒါ အခြေအနေ အတည်ပြုမည်','legacy_enroll',()=>({physicalStatus:physical.value,paymentReview:payment.value}));return;
  }
  const s=view.state;
  add('p','အခြေအနေ: '+s.status);
  if(s.historicalResolution){add('p','အရင်က ပြီးဆုံးခဲ့သော အခြေအနေသာ မှတ်တမ်းတင်ထားသည်။ Stock နှင့် ငွေစာရင်း မရွှေ့ပါ။');return;}
  if(view.disposition==='deferred_pending'&&s.paymentReview==='payment_review'&&!s.received.length){
   if(view.source.payment==='COD'){const l=add('label','COD မကောက်ရသေးကြောင်း အတည်ပြု'),cb=add('input','',l);cb.type='checkbox';action('COD အခြေအနေ စစ်ပြီး','legacy_confirm_uncollected_cod',()=>({confirmedNotCollected:cb.checked===true}));}
   else{const ref=add('input','');ref.placeholder='အမှန်တကယ် ငွေပေးချေမှု အညွှန်း';const received=add('input','');received.type='number';received.placeholder='အမှန်တကယ် ရရှိငွေ';action('ငွေပေးချေမှု အထောက်အထား မှတ်တမ်းတင်မည်','legacy_verify_payment',()=>({provider:view.source.payment,receivedAmount:received.value===''?null:Number(received.value),reference:ref.value.trim()}));}
  }
  if(s.status==='packed'&&(view.disposition!=='deferred_pending'||s.paymentReview==='uncollected_cod'||s.paymentReview==='historical_prepaid_verified'))action('ပို့ပြီး သတ်မှတ်မည်','legacy_dispatch');
  if(s.status==='dispatched'&&!s.received.length)action('ဝယ်သူ လက်ခံပြီး','legacy_deliver');
  if(s.status==='delivered'&&!s.received.length&&s.paymentReview==='uncollected_cod'){
   const received=add('input','');received.type='number';received.min='0';received.placeholder='အမှန်တကယ် ကောက်ခံရငွေ';
   action('COD စာရင်းရှင်းမည်','legacy_settle_cod',()=>({receivedAmount:received.value===''?null:Number(received.value)}));
  }
  if(['packed','dispatched','delivered','settled'].includes(s.status)&&s.returnStatus!=='complete'){
   const reason=pick([['buyer_refused','ဝယ်သူမယူ၍ ပြန်လာ'],['damaged_in_transit','ပို့ဆောင်စဉ် ပျက်စီး'],['customer_return','ဝယ်သူပြန်ပို့'],['other','အခြား']]);
   const controls=[];
   for(const d of s.demand){const prev=s.received.find(r=>r.productId===d.productId&&r.variantKey===d.variantKey)??{sellable:0,damaged:0},remaining=d.qty-prev.sellable-prev.damaged;if(remaining<=0)continue;
    const box=add('div',''),name=view.source.items.find(i=>i.id===d.productId)?.name??d.productId;add('strong',name+' / '+d.variantKey+' · ကျန် '+remaining,box);
    const num=label=>{const l=add('label',label,box),x=add('input','',l);x.type='number';x.min='0';x.max=String(remaining);x.step='1';x.value='0';return x;};
    controls.push({d,good:num('အကောင်း'),bad:num('ပျက်စီး')});
   }
   action('စစ်ဆေးပြီး Return လက်ခံမည်','legacy_return_intake',()=>({reason:reason.value,rows:controls.map(({d,good,bad})=>({productId:d.productId,variantKey:d.variantKey,sellable:good.value===''?null:Number(good.value),damaged:bad.value===''?null:Number(bad.value)})).filter(x=>x.sellable!==0||x.damaged!==0)}));
  }
  if(s.status==='returned_review'&&s.paymentReview==='uncollected_cod'){
   const label=add('label','မကောက်ရသေး၊ ပြန်အမ်းငွေ/Wallet/Point မရှိကြောင်း အတည်ပြု'),check=add('input','',label);check.type='checkbox';
   action('COD Return စာရင်းပိတ်မည်','legacy_close_uncollected_return',()=>({confirmedNoRefundDue:check.checked===true}));
  }
 }
 // The actual old Excel export has mutable SKU and a current total, not a
 // versioned per-variant count. Refuse it rather than overwrite a live sale.
 async function importCountRows(rows){
  try{return await wrap(async()=>{
   if(!Array.isArray(rows)||!rows.length||rows.length>500)return fail('invalid_count_sheet');
   const mapped=rows.map(r=>{
    if(!r||Object.keys(r).some(k=>!['ProductID','Variant','StockVersion','Counted'].includes(k))||typeof r.ProductID!=='string'||typeof r.Variant!=='string'||!Number.isSafeInteger(r.StockVersion)||r.StockVersion<0||!Number.isSafeInteger(r.Counted)||r.Counted<0)return null;
    return {productId:r.ProductID,variantKey:r.Variant,counted:r.Counted,expectedVersion:r.StockVersion};
   });
   if(mapped.some(r=>!r))return fail('versioned_count_sheet_required');
   const view=await send({type:'inventory_view'});if(!view.ok)return fail('stock_view_unconfirmed');
   const preview=mapped.map(r=>{const row=(view.rows??[]).find(x=>x.productId===r.productId&&x.variantKey===r.variantKey&&x.version===r.expectedVersion);return row?{...r,before:row.available,delta:r.counted-row.available}:null;});
   if(preview.some(r=>!r))return fail('stock_changed_refresh_required');
   if(await confirmPreview?.({rows:preview})!==true)return fail('preview_not_accepted');
   return journal({id:newId(),type:'count',rows:mapped});
  });}catch{return fail('admin_save_unconfirmed');}
 }
 async function recover(){try{return await locks.request(key,async()=>{const p=pending();return p?submit(p):fail('no_pending_admin');});}catch{return fail('admin_save_unconfirmed');}}
 async function countTemplate(){
  try{const r=await send({type:'inventory_view'});if(!r.ok)return fail('stock_view_unconfirmed');
   return {ok:true,rows:r.rows.map(p=>({ProductID:p.productId,Variant:p.variantKey,StockVersion:p.version,Counted:''}))};
  }catch{return fail('stock_view_unconfirmed');}
 }
 return Object.freeze({bulkStatus,orderStatus,returnIntake,renderReturn,paymentAction,renderPayment,legacyAction,importCountRows,countTemplate,recover});
}
