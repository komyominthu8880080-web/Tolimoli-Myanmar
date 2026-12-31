import {isAdminOrigin} from './admin-origin.mjs';
import {mountM810AdminLink} from './m810-admin-link.mjs';
import {isBusReceipt,BUS_DELI_LABEL,BUS_COD_TOTAL_LABEL,BUS_FREIGHT_NOTICE} from './delivery-fallback.mjs';
import {waybillData,renderWaybillSheet,renderWaybillPages,waybillFilename,waybillCss as printableWaybillCss,displayOrderId,verifiedTrackingNumber} from './waybill-artwork.mjs';
// Existing admin order modal bridge. No legacy direct mutation, upload, or
// automatic restock. Durable journal contains only an opaque op id & digest.
const ORIGIN='https://www.tolimolimyanmar.com',KEY='tlm-admin-order-pending-v1';
const ID=/^OP-[a-f0-9]{32}$/,hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const digest=async v=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(v))))));
const CANCEL='ပစ္စည်းငြင်းပယ်/Cancel (Returned)',SETTLE='ငွေစာရင်းရှင်းပြီး (COD Settled)',DISPATCH='ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',DELIVER='ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး';

// Render only values returned by the owner-authorized detail endpoint. The
// archived source is not a current order, payment receipt, or collection order.
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const money=v=>Number.isSafeInteger(v)&&v>=0;
const exactAlias=(o,a,b)=>{const x=o[a],y=o[b];if(x!==undefined&&y!==undefined&&x!==y)return null;const v=x??y;return money(v)?v:null;};
export function recordedOrderVoucher(response,{historical=false}={}){
 const o=response?.order;if(response?.ok!==true||!o||![o.id,o.customer,o.phone,o.address,o.payment,o.status].every(nonempty)||!Array.isArray(o.items)||!o.items.length||o.items.length>100)return null;
 const date=historical?(nonempty(o.date)?o.date:o.createdAtFormatted):(Number.isSafeInteger(o.serverVerifiedAt)&&o.serverVerifiedAt>0&&o.serverVerifiedAt<=8640000000000000?new Date(o.serverVerifiedAt).toISOString():null);
 // Never invent an archive voucher number or claim an old payment was verified.
 if(!nonempty(date)||(historical&&!nonempty(o.voucherNo))||(!historical&&!nonempty(o.paymentState)))return null;
 const items=[];let sum=0;
 for(const i of o.items){if(!i||(!nonempty(i.name)&&!nonempty(i.sku))||!money(i.qty)||i.qty<1||!money(i.price)||!Number.isSafeInteger(i.qty*i.price))return null;
  const total=i.qty*i.price;sum+=total;if(!money(sum))return null;
  items.push({name:nonempty(i.name)?i.name:'',sku:nonempty(i.sku)?i.sku:'',color:typeof i.color==='string'?i.color:'',qty:i.qty,price:i.price,total});
 }
 const subtotal=exactAlias(o,'subtotal','subTotal'),discount=exactAlias(o,'discount','discountAmount'),deliveryFee=exactAlias(o,'deliveryFee','deliFee');
 if(subtotal===null||discount===null||deliveryFee===null||!money(o.total)||sum!==subtotal||!money(subtotal-discount+deliveryFee)||subtotal-discount+deliveryFee!==o.total)return null;
 let gift=null;if(!historical&&o.focGift!==undefined&&o.focGift!==null){const g=o.focGift;if(!nonempty(g.id)||!money(g.qty)||g.qty<1||typeof g.color!=='string')return null;gift={id:g.id,color:g.color,qty:g.qty};}
 return {historical,id:o.id,displayId:historical?o.id:displayOrderId(o.id,o.displayId??response.displayId),date,customer:o.customer,phone:o.phone,...(!historical&&typeof o.phone2==='string'&&/^09[0-9]{7,10}$/.test(o.phone2)?{phone2:o.phone2}:{}),address:o.address,township:typeof o.township==='string'?o.township:'',payment:o.payment,paymentState:historical?'မူလငွေဝင် အတည်မပြုရသေး':o.paymentState,status:o.status,reviewedStatus:historical&&nonempty(response.reviewedStatus)?response.reviewedStatus:'',voucherNo:nonempty(o.voucherNo)?o.voucherNo:'',trackingNumber:historical?'':verifiedTrackingNumber(o.trackingNumber??response.trackingNumber),trackingVersion:historical?null:Number.isSafeInteger(o.trackingVersion??response.trackingVersion)?(o.trackingVersion??response.trackingVersion):null,deliveryService:nonempty(o.deliveryService)?o.deliveryService:nonempty(o.deliveryType)?o.deliveryType:'',items,gift,subtotal,discount,deliveryFee,total:o.total,...(!historical&&isBusReceipt(o)?{busFreightAtGate:true}:{})};
}
export function orderStatusActions(r){
 const o=r?.order;if(!o)return [];
 const status=r.orderStatus,unpaidCOD=o.payment==='COD'&&o.paymentState==='collect_on_delivery',prepaid=o.payment!=='COD'&&o.paymentState==='prepaid_verified',hasReturn=!!o.returnStatus||!!o.returnSellable||!!o.returnDamaged||o.returnFinancialReview===true;
 const result=[];
 if(['pending','packed'].includes(status)){if(unpaidCOD||prepaid)result.push([DISPATCH,'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး']);if(unpaidCOD)result.push([CANCEL,'မပို့ရသေးဘဲ Cancel (reserved stock ပြန်ဝင်မည်)']);}
 if(status==='dispatched'&&!hasReturn)result.push([DELIVER,'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး']);
 if(status==='delivered'&&!hasReturn&&unpaidCOD&&money(o.total)&&o.total>0)result.push([SETTLE,'COD ငွေရရှိပြီး အတည်ပြုရန်']);
 if(['dispatched','delivered','settled'].includes(status)&&o.returnComplete!==true)result.push([CANCEL,'ပြန်ရောက်ပစ္စည်း အကောင်း/အပျက် စစ်ဆေးရန်']);
 return result;
}
export function renderRecordedOrder(doc,parent,value){
 const add=(root,tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);root.append(e);return e;};
 parent.className='tlm-recorded-order-sheet';
 add(parent,'h3',value.historical?'ARCHIVE · မူလအော်ဒါ မှတ်တမ်း':'TOLIMOLI · အော်ဒါမှတ်တမ်း');
 add(parent,'p',value.historical?'သမိုင်းမှတ်တမ်းသာ · ငွေလက်ခံပြေစာ / ကောက်ခံရန် Waybill မဟုတ်ပါ။':'အော်ဒါမှတ်တမ်းသာ · ငွေလက်ခံပြေစာ / Waybill မဟုတ်ပါ။');
 for(const [k,v] of [['Order ID',value.displayId??value.id],['ရက်စွဲ',value.date],['ဝယ်သူ',value.customer],['ဖုန်း',value.phone],...(value.phone2?[['အပိုဖုန်း',value.phone2]]:[]),['လိပ်စာ',[value.address,value.township].filter(Boolean).join(' · ')],['ပို့ဆောင်ရေး',value.deliveryService||'—'],['မူလဘောင်ချာ',value.voucherNo||'—'],...(value.trackingNumber?[['Tracking Number',value.trackingNumber]]:[]),['ငွေချေမှု',value.payment],['ငွေအခြေအနေ',value.paymentState],['အော်ဒါအခြေအနေ',value.status],...(value.reviewedStatus?[['ပြန်စစ်အခြေအနေ',value.reviewedStatus]]:[])])add(parent,'p',k+': '+v);
 const table=add(parent,'table'),head=add(table,'tr');for(const t of ['ပစ္စည်း / အရောင် / SKU','Qty','တစ်ခုဈေး','သင့်ငွေ'])add(head,'th',t);
 for(const i of value.items){const row=add(table,'tr');for(const t of [[i.name,i.color,i.sku].filter(Boolean).join(' · '),i.qty,i.price.toLocaleString('en-US'),i.total.toLocaleString('en-US')])add(row,'td',t);}
 if(value.gift)add(parent,'p','Free Gift (မှတ်တမ်း) · '+[value.gift.id,value.gift.color].filter(Boolean).join(' · ')+' × '+value.gift.qty);
 for(const [k,n] of [['ပစ္စည်းခ',value.subtotal],['လျှော့ဈေး / အသုံးပြုခဲ့သော အကျိုးခံစားခွင့်',value.discount],[value.busFreightAtGate?BUS_DELI_LABEL:'ပို့ခ',value.deliveryFee],[value.busFreightAtGate?BUS_COD_TOTAL_LABEL:'မှတ်တမ်းတန်ဖိုး စုစုပေါင်း',value.total]])add(parent,'p',k+': '+n.toLocaleString('en-US')+' Ks');
 if(value.busFreightAtGate&&!value.historical)add(parent,'p',BUS_FREIGHT_NOTICE);
}
export function clearPrintedOrderRecord(doc){doc.getElementById('tlmOrderRecordPrintSheet')?.remove();doc.getElementById('tlmOrderRecordPrintCss')?.remove();doc.body.classList.remove('tlm-print-record-only');}
export function printRecordedOrder(doc,target,value){
 clearPrintedOrderRecord(doc);if(typeof target.print!=='function')throw Error('print_unavailable');
 const style=doc.createElement('style');style.id='tlmOrderRecordPrintCss';style.textContent='@media screen{#tlmOrderRecordPrintSheet{display:none!important}} @media print{body.tlm-print-record-only> :not(#tlmOrderRecordPrintSheet){display:none!important}body.tlm-print-record-only{height:auto!important;overflow:visible!important;background:white!important}#tlmOrderRecordPrintSheet{display:block!important;width:72mm;margin:auto;color:black;background:white;font:10pt sans-serif;overflow-wrap:anywhere}#tlmOrderRecordPrintSheet h3,#tlmOrderRecordPrintSheet p{margin:4px 0;color:black}#tlmOrderRecordPrintSheet table{width:100%;border-collapse:collapse}#tlmOrderRecordPrintSheet th,#tlmOrderRecordPrintSheet td{padding:3px;border:1px solid black;color:black;vertical-align:top}}';
 const sheet=doc.createElement('section');sheet.id='tlmOrderRecordPrintSheet';renderRecordedOrder(doc,sheet,value);doc.head.append(style);doc.body.append(sheet);doc.body.classList.add('tlm-print-record-only');
 let timer;const cleanup=()=>{clearTimeout(timer);if(doc.getElementById('tlmOrderRecordPrintSheet')===sheet)clearPrintedOrderRecord(doc);};
 target.addEventListener('afterprint',cleanup,{once:true});timer=setTimeout(cleanup,120000);try{target.print();}catch(e){cleanup();throw e;}
}

export function installAdminOrderUi({target,doc,storage,locks,getIdToken,transport=fetch,openModal,onNotice,onConfirmed,confirm=()=>false}){
 if(!isAdminOrigin(target?.location?.origin)||!doc||!storage||!locks?.request||typeof getIdToken!=='function')return null;
 const by=id=>doc.getElementById(id),val=id=>String(by(id)?.value??'').trim();
 const txt=(id,x)=>{if(by(id))by(id).textContent=String(x??'');};
 const value=(id,x)=>{if(by(id))by(id).value=String(x??'');};
 const notice=x=>{txt('statusChangeNotice',x);onNotice?.(x);};
 const send=async(c,path='admin')=>{const t=await getIdToken();if(!t)throw Error('owner_identity_required');const r=await transport('/api/business/'+path,{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify(c),cache:'no-store',credentials:'same-origin',redirect:'error'});const body=await r.json();if(await getIdToken()!==t)throw Error('owner_changed');return body;};
 let detail=null,returnView=null,editing=null,renderSeq=0;
 const read=()=>{const raw=storage.getItem(KEY);if(!raw)return null;const p=JSON.parse(raw);if(!ID.test(p.id)||!/^[a-f0-9]{64}$/.test(p.intent))throw Error('operation_journal_corrupt');return p;};
 const write=p=>{const raw=JSON.stringify(p);storage.setItem(KEY,raw);if(storage.getItem(KEY)!==raw)throw Error('operation_journal_unconfirmed');};
 const finish=(p,r)=>{if(!r.ok||r.id!==p.id)throw Error(r.code||'operation_unconfirmed');storage.removeItem(KEY);if(storage.getItem(KEY)!==null)throw Error('operation_journal_unconfirmed');onConfirmed?.(r);return r;};
 async function run(c){return locks.request(KEY,async()=>{const intent=await digest(c);let p=read();if(p){if(p.intent!==intent)throw Error('pending_operation_review_required');const prior=await send({type:'operation_recover',id:p.id});if(prior.ok)return finish(p,prior);if(prior.code!=='operation_not_found')throw Error('operation_recover_unconfirmed');}else{p={id:'OP-'+hex(crypto.getRandomValues(new Uint8Array(16))),intent};write(p);}const result=await send({...c,id:p.id});
 if(c.type==='edit_order_contact'&&!result.ok&&['order_changed','invalid_order_details','secondary_phone_note_conflict','historical_order_requires_reconciliation'].includes(result.code)){
  // Definitive rejected contact command: check its exact receipt first.
  // Unknown/lost responses keep the original journal for same-ID recovery.
  const prior=await send({type:'operation_recover',id:p.id});if(prior.ok)return finish(p,prior);
  if(prior.code==='operation_not_found'){storage.removeItem(KEY);if(storage.getItem(KEY)!==null)throw Error('operation_journal_unconfirmed');}
 }
 return finish(p,result);});}
 async function recover(){return locks.request(KEY,async()=>{const p=read();if(!p)return null;const r=await send({type:'operation_recover',id:p.id});return r.ok?finish(p,r):null;});}
 const protectedAction=fn=>async(...args)=>{try{return await fn(...args);}catch(e){notice('အတည်ပြုချက် မရသေးပါ။ စာရင်းထပ်မဝင်စေရန် ပြန်စစ်ပါ။ ('+String(e.message??'unconfirmed')+')');return {ok:false,code:e.message};}};
 const ready=()=>{if(!detail)throw Error('order_view_unconfirmed');return {orderId:detail.order.id,expectedVersion:detail.version};};
 const append=(parent,tag,content)=>{const e=doc.createElement(tag);if(content!==undefined)e.textContent=content;parent.append(e);return e;};
 const field=(parent,label,id,type='text')=>{append(parent,'label',label);const el=append(parent,'input');el.id=id;el.type=type;if(type==='number'){el.min='0';el.step='1';}return el;};
 const statusBox=()=>{let b=by('tlmSafeOrderFields');if(!b){b=doc.createElement('div');b.id='tlmSafeOrderFields';by('statusChangeNotice').after(b);}b.replaceChildren();return b;};
 const actionBox=()=>{let b=by('tlmOrderRecordActions');if(!b){b=doc.createElement('div');b.id='tlmOrderRecordActions';by('statusChangeNotice').before(b);}b.replaceChildren();return b;};
 const clearRecordPreview=()=>{by('tlmRecordedOrderPreview')?.remove();clearPrintedOrderRecord(doc);};
 let waybillPrint=null;
 const clearWaybill=()=>{by('tlmWaybillPreview')?.remove();waybillPrint?.remove();waybillPrint=null;doc.body.classList.remove('tlm-print-waybill-only');};
 const waybillCss=doc.createElement('style');waybillCss.textContent=`
 #tlmRecordedOrderPreview{margin:12px 0;padding:12px;border:1px solid #806543;border-radius:12px;background:#20182c}#tlmRecordedOrderPreview .tlm-recorded-order-sheet{margin:10px 0;padding:8px;background:white;color:black;overflow-wrap:anywhere}#tlmRecordedOrderPreview .tlm-recorded-order-sheet p,#tlmRecordedOrderPreview .tlm-recorded-order-sheet h3{color:black;margin:4px 0}#tlmRecordedOrderPreview .tlm-recorded-order-sheet table{width:100%;border-collapse:collapse}#tlmRecordedOrderPreview .tlm-recorded-order-sheet th,#tlmRecordedOrderPreview .tlm-recorded-order-sheet td{color:black;border:1px solid #222;padding:4px;vertical-align:top}
 #tlmWaybillPreview{margin:12px 0;padding:12px;border:1px solid #806543;border-radius:12px;background:#20182c} #tlmWaybillPreview button{margin:4px} #tlmWaybillPreview .tlm-waybill-note{display:flex;align-items:center;gap:7px;font-size:12px} #tlmWaybillPreview .tlm-waybill-note input{width:auto}
 `+printableWaybillCss;doc.head.append(waybillCss);
 const showWaybillPreview=protectedAction(async()=>{
  const r=detail,d=waybillData(r);if(!d)throw Error('waybill_payment_or_delivery_unconfirmed');clearRecordPreview();clearWaybill();
  const panel=append(by('adminOrderDetailModal').querySelector('.modal-content'),'section');panel.id='tlmWaybillPreview';append(panel,'h4','Waybill အရင်စစ်မည် · 80mm');append(panel,'p','ငွေကောက်ခံရန် အချက်အလက်ကို ပြန်စစ်ပါ။ ပစ္စည်းအမည်၊ SKU နှင့် ငွေလွှဲပုံ မပါပါ။');
  let includeRemark=false,prepared=null;const sheet=append(panel,'div'),render=()=>renderWaybillSheet(doc,sheet,d,{includeRemark});render();
  if(d.remark){const label=append(panel,'label');label.className='tlm-waybill-note';const check=append(label,'input');check.type='checkbox';append(label,'span','ပို့ဆောင်ရေးအတွက် သင့်တော်သော Remark ဖြစ်ကြောင်း စစ်ပြီး Label တွင် ထည့်မည်');check.onchange=()=>{includeRemark=check.checked===true;prepared=null;pngOutputs.replaceChildren();render();};append(panel,'p','Remark: '+d.remark);}
  const close=append(panel,'button','Waybill ပိတ်မည်');close.type='button';close.onclick=clearWaybill;
  const freshWaybill=async()=>{
   if(detail!==r||!panel.isConnected)throw Error('order_changed');const token=await getIdToken();if(!token)throw Error('owner_identity_required');
   const fresh=await send({type:'order_detail_view',orderId:d.id}),fd=waybillData(fresh);
   if(detail!==r||!panel.isConnected||await getIdToken()!==token||!fresh.ok||fresh.version!==r.version||!fd||JSON.stringify(fd)!==JSON.stringify(d))throw Error('waybill_changed_refresh_required');
   return {fd,token};
  };
  // V8 opens the separate Owner-only queue; only the short public order alias
  // is carried in a URL fragment, never customer details or authentication.
  if(/^ORD-\d{8}-\d{4,9}$/.test(d.displayId||'')){
   const v8=append(panel,'a','M810 V8 LIVE · Waybill Queue ဖွင့်မည်');v8.href='https://tolimoli-m810-v8-live.pages.dev/m810-v8-admin/#order='+d.displayId;v8.target='_blank';v8.rel='noopener noreferrer';v8.referrerPolicy='no-referrer';v8.style.display='inline-block';v8.style.padding='12px';v8.style.margin='4px';v8.style.background='#d4b572';v8.style.color='#121a2a';v8.style.borderRadius='8px';v8.style.fontWeight='bold';
   append(panel,'p','V8: Owner ဝင်ပြီး အော်ဒါစစ်ရန်၊ Queue ထည့်ရန်၊ App မှာ Waybill စစ်ပြီးမှ ထုတ်ရန်။');
  }
  mountM810AdminLink({target,doc,panel,orderId:d.id,freshWaybill,getIdToken,isCurrent:()=>detail===r,confirm});
  const print=append(panel,'button','Print / PDF');print.type='button';print.onclick=protectedAction(async()=>{
   const {fd,token}=await freshWaybill(),remark=includeRemark;
   if(!await confirm('Waybill အချက်အလက် မှန်ကန်ကြောင်း အတည်ပြုပြီး Print / PDF ဖွင့်မည်လား?'))return {ok:false};
   if(detail!==r||!panel.isConnected||await getIdToken()!==token||remark!==includeRemark)throw Error('order_changed');
   waybillPrint?.remove();waybillPrint=append(doc.body,'section');waybillPrint.id='tlmWaybillPrintSheet';renderWaybillSheet(doc,waybillPrint,fd,{includeRemark:remark});doc.body.classList.add('tlm-print-waybill-only');
   const sheet=waybillPrint;let timer;const cleanup=()=>{clearTimeout(timer);sheet.remove();if(waybillPrint===sheet){waybillPrint=null;doc.body.classList.remove('tlm-print-waybill-only');}};target.addEventListener('afterprint',cleanup,{once:true});timer=setTimeout(cleanup,120000);try{target.print();}catch(e){cleanup();throw e;}return {ok:true};
  });
  const png=append(panel,'button','Waybill PNG / Share ပြင်ဆင်မည်');png.type='button';
  const pngOutputs=append(panel,'div');pngOutputs.id='tlmWaybillPngOutputs';
  // Generate only from freshly verified order + explicit owner confirmation.
  // Per-page download and Share re-check current order before any device export.
  png.onclick=protectedAction(async()=>{
   if(png.disabled)return {ok:false};png.disabled=true;prepared=null;pngOutputs.replaceChildren();
   try{
    const {fd,token}=await freshWaybill(),remark=includeRemark;
    if(!await confirm('Waybill PNG ဖိုင်တွင် လက်ခံသူ ဖုန်းနှင့် လိပ်စာ ပါပါမည်။ တိကျကြောင်း စစ်ပြီး ကိုယ်ပိုင်စက်သို့ သိမ်းရန် ပြင်ဆင်မည်လား?'))return {ok:false};
    if(detail!==r||!panel.isConnected||await getIdToken()!==token||remark!==includeRemark)throw Error('order_changed');
    const pages=await renderWaybillPages(doc,fd,{includeRemark:remark});
    if(detail!==r||!panel.isConnected||await getIdToken()!==token||remark!==includeRemark)throw Error('order_changed');
    const entry={pages,remark,token};prepared=entry;
    append(pngOutputs,'p',pages.length===1?'Waybill PNG အဆင်သင့်။ 80mm roll / 72mm printable width.':'စာမျက်နှာ '+pages.length+' ခု · တစ်ထုပ်တည်း ဖြစ်ပြီး နောက်ဆက်တွဲတွင် COD ထပ်မကောက်ရပါ။');
    for(const [index,page] of pages.entries()){
     const name=waybillFilename(fd,index,pages.length),part=pages.length>1?' · '+(index+1)+'/'+pages.length:'';
     const checked=async()=>{if(prepared!==entry||entry.remark!==includeRemark)throw Error('waybill_changed_refresh_required');const current=await freshWaybill();if(current.token!==entry.token||prepared!==entry||entry.remark!==includeRemark)throw Error('waybill_changed_refresh_required');};
     const save=append(pngOutputs,'button','Save PNG'+part);save.type='button';save.onclick=protectedAction(async()=>{await checked();const url=target.URL.createObjectURL(page.blob);try{const a=append(doc.body,'a');a.href=url;a.download=name;a.click();a.remove();}finally{setTimeout(()=>target.URL.revokeObjectURL(url),1000);}notice('Waybill PNG Download တောင်းဆိုထားပါသည်။');return {ok:true};});
     const share=append(pngOutputs,'button','Share PNG'+part);share.type='button';share.onclick=protectedAction(async()=>{await checked();try{const files=[new target.File([page.blob],name,{type:'image/png'})];if(!target.navigator?.share||!target.navigator.canShare?.({files}))throw Error('share_unavailable');await target.navigator.share({files});return {ok:true};}catch(e){if(e?.name!=='AbortError')notice('Share မရပါက Save PNG ပြီး OpenLabel မှ ရွေးပါ။');return {ok:false};}});
    }
    return {ok:true};
   }finally{png.disabled=false;}
  });
  panel.scrollIntoView({block:'start'});return {ok:true};
 });
 const showRecordedVoucher=protectedAction(async()=>{
  const r=detail,record=recordedOrderVoucher(r);if(!record)throw Error('recorded_voucher_unconfirmed');clearRecordPreview();clearWaybill();
  const panel=append(by('adminOrderDetailModal').querySelector('.modal-content'),'section');panel.id='tlmRecordedOrderPreview';append(panel,'h4','ဘောင်ချာ အရင်စစ်မည်');renderRecordedOrder(doc,append(panel,'div'),record);
  const close=append(panel,'button','ပိတ်မည်');close.type='button';close.onclick=clearRecordPreview;
  const print=append(panel,'button','Print / PDF');print.type='button';print.onclick=protectedAction(async()=>{
   if(detail!==r||!panel.isConnected)throw Error('order_changed');const token=await getIdToken();if(!token)throw Error('owner_identity_required');
   const fresh=await send({type:'order_detail_view',orderId:record.id});const current=recordedOrderVoucher(fresh);
   if(detail!==r||!panel.isConnected||fresh.version!==r.version||JSON.stringify(current)!==JSON.stringify(record))throw Error('recorded_voucher_changed_refresh_required');
   if(!await confirm('အော်ဒါမှတ်တမ်း အတည်ပြုပြီး Print / PDF ဖွင့်မည်လား?'))return {ok:false};
   if(detail!==r||!panel.isConnected||await getIdToken()!==token)throw Error('order_changed');printRecordedOrder(doc,target,current);return {ok:true};
  });panel.scrollIntoView({block:'start'});return {ok:true};
 });
 const configureStatus=r=>{
  const select=by('dtlOrderStatusSelect');select.replaceChildren();
  const current=append(select,'option','လက်ရှိ: '+String(r.order.status??'—')+' · ပြောင်းလဲရန် ရွေးပါ');current.value='';current.selected=true;
  for(const [k,label] of orderStatusActions(r)){const opt=append(select,'option',label);opt.value=k;}
  select.value='';select.disabled=orderStatusActions(r).length===0;
  const save=by('btnSaveDetailVoucher');if(save)save.disabled=true;
  const remark=by('cancelRemarkBox');if(remark)remark.style.display='none';
 };
 const showDetail=protectedAction(async orderId=>{
  const seq=++renderSeq;clearWaybill();clearRecordPreview();detail=null;returnView=null;const r=await send({type:'order_detail_view',orderId});
  if(seq!==renderSeq)return {ok:false};if(!r.ok||r.order?.id!==orderId)throw Error(r.code||'order_view_unconfirmed');detail=r;const o=r.order;
  for(const [id,x] of Object.entries({invOrderId:displayOrderId(o.id,o.displayId??r.displayId),invDateTime:o.serverVerifiedAt?new Date(o.serverVerifiedAt).toLocaleString():'',invCustName:o.customer,invCustPhone:[o.phone,o.phone2].filter(nonempty).join(' / '),invCustAddress:o.address,invSpecialNoteRow:o.specialNote,invPaymentMethod:o.payment+' — '+o.paymentState,invSubTotal:o.subtotal,invDiscount:o.discount,invDeliName:o.deliveryService,invDeliFee:o.deliveryFee,invGrandTotal:o.total}))txt(id,x);
  const tbody=by('invItemsBody');tbody.replaceChildren();for(const i of o.items??[]){const row=append(tbody,'tr');append(row,'td',[i.name,i.color,i.sku].filter(nonempty).join(' · ')+' / တစ်ခု '+(money(i.price)?i.price.toLocaleString('en-US')+' Ks':'—'));append(row,'td',money(i.qty)?String(i.qty):'—');append(row,'td',money(i.qty)&&money(i.price)&&money(i.qty*i.price)?(i.qty*i.price).toLocaleString('en-US'):'—');}
  for(const [id,x] of Object.entries({dtlOrderStatusSelect:o.status,dtlBusLine:o.busLineName,dtlStationPhone:o.stationPhone,dtlStationAddress:o.stationAddress,dtlVoucherNo:o.voucherNo,dtlCancelRemark:'',dtlVoucherFile:''}))value(id,x);
  configureStatus(r);
  const file=by('dtlVoucherFile');if(file){file.disabled=true;file.title='ပို့ဆောင်ရေးဘောင်ချာပုံ တင်ခြင်းကို သီးခြား လုံခြုံစွာ ချိတ်ဆက်ရမည်';}
  statusBox();notice('အော်ဒါအခြေအနေ: '+o.status);
  for(const btn of by('adminOrderDetailModal').querySelectorAll('[onclick^="openOrderEditModal("]')){btn.removeAttribute('onclick');btn.onclick=()=>edit(orderId);}
  openModal?.('adminOrderDetailModal');
  const b=actionBox();
  if(r.orderStatus==='pending'&&orderStatusActions(r).some(([k])=>k===DISPATCH)){const pack=append(b,'button','ထုပ်ပိုးပြီး အတည်ပြုမည်');pack.type='button';pack.onclick=protectedAction(async()=>{if(detail!==r||!await confirm('အော်ဒါ ထုပ်ပိုးပြီးကြောင်း အတည်ပြုပါသလား?'))return {ok:false};const res=await run({...ready(),type:'pack'});await showDetail(orderId);return res;});}
  const bindPrint=(id,eligible,label,fn)=>{let button=by(id);if(!button){if(!eligible)return;button=append(b,'button',label);button.type='button';}button.disabled=!eligible;button.setAttribute('aria-disabled',String(!eligible));button.onclick=eligible?fn:null;};
  bindPrint('tlmOrderWaybillButton',!!waybillData(r),'Waybill အရင်စစ်မည်',showWaybillPreview);
  if(by('tlmOrderWaybillPngButton'))bindPrint('tlmOrderWaybillPngButton',!!waybillData(r),'Waybill PNG',showWaybillPreview);
  const voucher=recordedOrderVoucher(r);bindPrint('tlmOrderVoucherButton',!!voucher,'ဘောင်ချာ အရင်စစ်မည်',showRecordedVoucher);
  if(!voucher)append(b,'p','ဘောင်ချာ ထုတ်ရန် မူလအော်ဒါ အချက်အလက် မပြည့်စုံပါ။');
  append(b,'p','အတည်ပြုထားသည့် ဘောင်ချာကို Print / PDF ဖြင့် ပြန်ထုတ်နိုင်သည်။ Waybill PNG သို့မဟုတ် Share ကို အရင်စစ်ပြီး သုံးပါ။ ပို့ဆောင်ရေးပြေစာ Upload သီးခြား ချိတ်ဆက်ရန် လိုအပ်ပါသည်။');
  if(o.payment!=='COD'&&o.paymentState==='awaiting_verification'){
   append(b,'p','ငွေလွှဲပြေစာ ≠ ငွေဝင်ပြီး။ ငွေဝင်အမှန်ကို စစ်ဆေးပါ။');
   const proofBtn=append(b,'button','သီးသန့်ပြေစာ ကြည့်မည်');proofBtn.type='button';proofBtn.onclick=protectedAction(async()=>{const proof=await send({id:orderId},'payment-proof');if(detail!==r||!proof.ok||!['image/png','image/jpeg','image/webp'].includes(proof.proof?.mime))throw Error('payment_proof_unconfirmed');const im=append(b,'img');im.alt='Private payment proof';im.style.maxWidth='100%';im.src='data:'+proof.proof.mime+';base64,'+proof.proof.data;proofBtn.disabled=true;});
   field(b,'ငွေဝင်အမှန် (Ks)','tlmPrepaidAmount','number');field(b,'Transaction reference','tlmPrepaidRef');field(b,'ငွေစာရင်းစစ်ဆေးမှတ်ချက်','tlmPrepaidEvidence');
   const verify=append(b,'button','ငွေဝင်အတည်ပြုမည်');verify.type='button';verify.onclick=protectedAction(async()=>{if(detail!==r)throw Error('order_changed');const amount=Number(val('tlmPrepaidAmount')),reference=val('tlmPrepaidRef'),evidence=val('tlmPrepaidEvidence');if(amount!==o.total||!reference||!evidence||!await confirm('ငွေဝင်အမှန်ကို စစ်ပြီးပါသလား?'))throw Error('payment_not_confirmed');const res=await run({...ready(),type:'verify_prepaid_payment',provider:o.payment,amount,reference,evidence});await showDetail(orderId);return res;});
  }
  return r;
 });
 const preview=protectedAction(async status=>{
  const base=ready(),r=detail,box=statusBox();returnView=null;const save=by('btnSaveDetailVoucher');if(save)save.disabled=true;const choices=orderStatusActions(r),remark=by('cancelRemarkBox');if(remark)remark.style.display=status===CANCEL&&choices.some(([k])=>k===status)?'block':'none';if(!choices.some(([k])=>k===status)){notice('လုပ်ဆောင်နိုင်သော အခြေအနေကို ရွေးချယ်ပါ။');return {ok:false};}
  if(status===CANCEL&&['dispatched','delivered','settled'].includes(r.orderStatus)){
   const v=await send({type:'return_view',orderId:base.orderId});if(detail!==r||val('dtlOrderStatusSelect')!==status||!v.ok||v.version!==base.expectedVersion)throw Error('return_view_unconfirmed');returnView=v;
   append(box,'p','လက်တွေ့ရောက်ရှိသော ပစ္စည်းအကောင်း/အပျက်ကို ခွဲဖြည့်ပါ။');
   const reason=append(box,'select');reason.id='tlmReturnReason';for(const [key,label] of [['','အကြောင်းရင်းရွေးပါ'],['buyer_refused','ဝယ်သူမယူပါ'],['damaged_in_transit','ပို့ဆောင်စဉ်ပျက်စီး'],['customer_return','ဝယ်သူပြန်ပို့'],['other','အခြား']]){const opt=append(reason,'option',label);opt.value=key;}
   v.lines.forEach((l,i)=>{append(box,'p',l.name+' '+l.variantKey+' — ကျန် '+l.remaining);const a=field(box,'အကောင်း','tlmGood'+i,'number'),b=field(box,'အပျက်','tlmBad'+i,'number');a.value=b.value='0';a.max=b.max=String(l.remaining);});
   notice('ပြန်ရောက်ပြီး စစ်ဆေးထားသော ပစ္စည်းအကောင်းသာ Stock ပြန်ဝင်မည်။');
  }else if(status===SETTLE){field(box,'လက်ခံရရှိသော COD အမှန် (Ks)','tlmActualCod','number');notice('ရရှိသောငွေကို အမှန်စစ်ပြီး ထည့်ပါ။');}
  else notice(status===CANCEL?'မပို့ရသေးမှသာ reserved stock ပြန်ဝင်မည်။':status);
  if(detail===r&&val('dtlOrderStatusSelect')===status&&save)save.disabled=false;
 });
 const submit=protectedAction(async()=>{
  const r=detail,base=ready(),status=val('dtlOrderStatusSelect');if(!orderStatusActions(r).some(([k])=>k===status))throw Error('status_requires_separate_workflow');if(by('dtlVoucherFile')?.files?.length)throw Error('private_delivery_voucher_not_connected');
  let c;if(status===SETTLE){const amount=Number(val('tlmActualCod'));if(!val('tlmActualCod')||amount!==r.order.total||r.order.payment!=='COD')throw Error('cod_amount_unconfirmed');c={...base,type:'settle_cod',receivedAmount:amount};}
  else if(status===CANCEL&&['dispatched','delivered','settled'].includes(r.orderStatus)){
   if(!returnView||returnView.version!==base.expectedVersion)throw Error('physical_return_required');
   const rows=returnView.lines.map((l,i)=>{const sellable=Number(val('tlmGood'+i)),damaged=Number(val('tlmBad'+i));if(!Number.isSafeInteger(sellable)||!Number.isSafeInteger(damaged)||sellable<0||damaged<0||sellable+damaged>l.remaining)throw Error('invalid_return_quantity');return {productId:l.productId,variantKey:l.variantKey,sellable,damaged};}).filter(l=>l.sellable+l.damaged>0);
   if(!rows.length||!val('tlmReturnReason'))throw Error('physical_return_required');c={...base,type:'return_intake',reason:val('tlmReturnReason'),rows};
  }else if([DISPATCH,DELIVER,CANCEL].includes(status)){c={...base,type:'order_status',status,details:{busLineName:val('dtlBusLine'),stationPhone:val('dtlStationPhone'),stationAddress:val('dtlStationAddress'),voucherNo:val('dtlVoucherNo'),cancelRemark:val('dtlCancelRemark')}};}
  else throw Error('status_requires_separate_workflow');
  if(!await confirm('အော်ဒါ '+base.orderId+' ပြောင်းလဲရန် အတည်ပြုပါသလား?'))return {ok:false};const res=await run(c);await showDetail(base.orderId);return res;
 });
 let editedItems=[],editableItems=false,itemsDirty=false,contactOnly=false;
 const renderEdit=()=>{const list=by('editOrderItemsList');list.replaceChildren();let total=editing.order.deliveryFee;
  for(const [i,item] of editedItems.entries()){
   const row=append(list,'div');append(row,'span',item.name+' × '+item.qty);
   if(editableItems){
    for(const [label,delta] of [['−',-1],['+',1]]){const b=append(row,'button',label);b.type='button';b.onclick=()=>{editedItems[i].qty+=delta;if(editedItems[i].qty<=0)editedItems.splice(i,1);itemsDirty=true;renderEdit();};}
   }
   total+=item.qty*item.price;
  }
  txt('editOrderTotalDisp',(itemsDirty?total:editing.order.total)+' Ks');return total;
 };
 const edit=protectedAction(async (id,onlyContact=false)=>{
  editing=null;contactOnly=onlyContact===true;const seq=++renderSeq;clearWaybill();const r=await send({type:'order_detail_view',orderId:id});if(seq!==renderSeq)return {ok:false};if(!r.ok||r.order?.id!==id||!['pending','packed'].includes(r.orderStatus))throw Error('order_edit_unavailable');
  editing=r;const o=r.order;txt('editOrderSubHeader',o.id);value('editOrderCustName',o.customer);value('editOrderCustPhone',o.phone);value('editOrderCustPhone2',o.phone2);value('editOrderCustAddress',o.address);
  txt('editOrderModeHeading',contactOnly?'ဝယ်သူအချက်အလက် ပြင်ဆင်ရန်':'အော်ဒါ အချက်အလက် ပြင်ဆင်ရန်');
  const context=by('editOrderContactContext');if(context){context.hidden=!contactOnly;context.textContent=contactOnly?'အမည်၊ ဖုန်း၊ လိပ်စာသာ ပြင်နိုင်သည်။ မူလမြို့နယ်: '+String(o.township??'—')+' · Deli: '+String(o.deliveryService??'—')+' · ပို့ဆောင်ရေး/ငွေပမာဏ မပြောင်းပါ။ လိပ်စာသည် မူလမြို့နယ်အတွင်းသာ ဖြစ်ရမည်။':'';}
  if(by('editOrderItemSection'))by('editOrderItemSection').hidden=contactOnly;
  editedItems=(o.items??[]).map(i=>({...i}));itemsDirty=false;
  editableItems=!contactOnly&&r.orderStatus==='pending'&&o.payment==='COD'&&o.plainCodVerified===true&&o.paymentState==='collect_on_delivery'&&editedItems.every(i=>!i.isCombo&&typeof i.id==='string');
  if(editableItems){
   // Quantity changes are authorized against the current catalog, not old
   // cart prices. Reject partial/ambiguous catalogs rather than guess.
   for(const i of editedItems){const p=await send({type:'product_view',productId:i.id});if(seq!==renderSeq)return {ok:false};if(!p.ok||!Number.isSafeInteger(p.product?.price)||p.product.price!==i.price||p.product.isHidden||p.product.stockArchived){editableItems=false;break;}}
  }
  if(seq!==renderSeq)return {ok:false};renderEdit();openModal?.('orderEditModal');return r;
 });
 const saveEdit=protectedAction(async()=>{
  if(!editing)throw Error('order_view_unconfirmed');const r=editing,details={customer:val('editOrderCustName'),phone:val('editOrderCustPhone'),address:val('editOrderCustAddress')},phone2=val('editOrderCustPhone2');if(!details.customer||details.customer.length>400||!details.address||details.address.length>400||!/^09[0-9]{7,10}$/.test(details.phone)||(phone2&&(!/^09[0-9]{7,10}$/.test(phone2)||phone2===details.phone)))throw Error('invalid_order_details');
  if(phone2||nonempty(r.order.phone2))details.phone2=phone2;
  if(!itemsDirty&&Object.keys(details).every(k=>details[k]===r.order[k])){notice('ပြင်ဆင်ချက် မရှိပါ။');return {ok:false};}
  if(contactOnly&&itemsDirty)throw Error('invalid_order_details');
  let cmd={type:'edit_order_contact',orderId:r.order.id,expectedVersion:r.version,details};
  if(itemsDirty){if(!editableItems||!editedItems.length)throw Error('financial_adjustment_required');const expectedTotal=renderEdit();if(!Number.isSafeInteger(expectedTotal)||expectedTotal<0)throw Error('invalid_order_total');cmd={...cmd,type:'edit_plain_cod_items',items:editedItems.map(i=>({productId:i.id,variantKey:i.color??'',qty:i.qty})),expectedTotal};}
  if(!await confirm(itemsDirty?'ပြင်ဆင်ထားသော ပစ္စည်းနှင့် ငွေစာရင်းကို အတည်ပြုပါသလား?':'ဝယ်သူ အမည်၊ ဖုန်း၊ လိပ်စာသာ ပြင်မည်။ မူလမြို့နယ်နှင့် Deli မပြောင်းကြောင်း အတည်ပြုပါသလား?')||editing!==r)return {ok:false};
  const res=await run(cmd);if(editing===r){editing=null;await showDetail(r.order.id);}return res;
 });
 const bulk=protectedAction(async()=>{
  const ids=Array.from(doc.querySelectorAll('.admin-order-chk:checked'),e=>e.value),status=val('adminBulkStatusSelect');
  if(!ids.length||ids.length>20||new Set(ids).size!==ids.length||![DISPATCH,DELIVER,CANCEL].includes(status))throw Error('bulk_status_requires_separate_review');
  const rows=[];for(const orderId of ids){const r=await send({type:'order_detail_view',orderId});if(!r.ok||r.order?.id!==orderId||(status===CANCEL&&!['pending','packed'].includes(r.orderStatus)))throw Error('bulk_status_requires_separate_review');rows.push({orderId,expectedVersion:r.version});}
  if(!await confirm(ids.length+' ခုကို '+status+' အဖြစ် ပြောင်းမည်လား?'))return {ok:false};return run({type:'bulk_status',status,rows});
 });
 target.openOrderDetailModal=showDetail;target.handleOrderStatusChangePreview=preview;target.submitDetailVoucher=submit;target.openOrderEditModal=edit;target.saveOrderEdits=saveEdit;target.executeAdminBulkStatusUpdate=bulk;
 // No bulk auto restock, unsafe legacy item edits or legacy printer data fallback.
 for(const name of ['changeOrderEditQty','removeOrderEditItem','printOrderWaybill','printThermalInvoice','downloadInvoiceAsPNG','printThermalLabel','downloadOpenLabelPng','exportOpenLabelCsv'])target[name]=()=>{notice('စနစ်သစ်တွင် ဤလုပ်ဆောင်ချက်ကို သီးခြားအတည်ပြုရန် လိုပါသည်။');return {ok:false};};
 const clear=()=>{renderSeq++;clearWaybill();clearRecordPreview();detail=null;returnView=null;editing=null;contactOnly=false;for(const id of ['invOrderId','invDateTime','invCustName','invCustPhone','invCustAddress','invSpecialNoteRow','invPaymentMethod','invSubTotal','invDiscount','invDeliName','invDeliFee','invGrandTotal','invItemsBody','tlmSafeOrderFields','tlmOrderRecordActions','statusChangeNotice','editOrderItemsList']){const el=by(id);if(el)el.replaceChildren();}for(const id of ['dtlBusLine','dtlStationPhone','dtlStationAddress','dtlVoucherNo','dtlCancelRemark','editOrderCustName','editOrderCustPhone','editOrderCustPhone2','editOrderCustAddress'])value(id,'');};
 return {showDetail,editContact:id=>edit(id,true),showWaybill:protectedAction(async id=>{const r=await showDetail(id);if(!r.ok)return r;return showWaybillPreview();}),showRecordedVoucher:protectedAction(async id=>{const r=await showDetail(id);if(!r.ok)return r;return showRecordedVoucher();}),preview,submit,recover:protectedAction(recover),clear};
}
