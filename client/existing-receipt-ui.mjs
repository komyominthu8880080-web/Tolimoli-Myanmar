import {isBusReceipt,BUS_DELI_LABEL,BUS_COD_TOTAL_LABEL,BUS_FREIGHT_NOTICE} from './delivery-fallback.mjs';
import {displayOrderId,verifiedTrackingNumber} from './waybill-artwork.mjs';
import {receiptMatchesOrderId} from './checkout-client.mjs';
// Reuse the existing voucher modal from the server-confirmed order receipt.
// The journal contains only opaque order ID / hash / state; voucher PII is
// kept in memory until close or identity change, and released to the device
// only through the first approved download attempt or explicit user interaction.
const ORIGIN='https://www.tolimolimyanmar.com';
const labels={collect_on_delivery:'ပစ္စည်းရောက်မှ ငွေချေရန်',awaiting_verification:'ငွေလွှဲပြေစာ စစ်ဆေးရန် ကျန်ရှိ',prepaid_verified:'ငွေလက်ခံရရှိမှု အတည်ပြုပြီး',prepaid_refund_recorded:'ငွေပြန်အမ်းမှတ်တမ်းရှိ'};
export function paymentStateLabel(state){return labels[state]??String(state??'');}
export function installReceiptUi({target,doc,client,clipboard=target.navigator?.clipboard,onNotice}){
 if(target?.location?.origin!==ORIGIN||!doc||!client?.receipt)return null;
 let current=null,generation=0,prepared=null,objectUrl=null;
 const by=id=>doc.getElementById(id),fmt=n=>n.toLocaleString('en-US')+' Ks';
 const add=(p,tag,t,cls)=>{const e=doc.createElement(tag);e.textContent=String(t??'');if(cls)e.className=cls;p.append(e);return e;};
 const note=s=>onNotice?.(s);
 const clearFile=()=>{prepared=null;if(objectUrl){target.URL.revokeObjectURL(objectUrl);objectUrl=null;}};
 const eligible=()=>current&&by('tlmReceiptModal')?.classList.contains('open');
 const visibleId=r=>displayOrderId(r.orderId,r.displayId);
 const filename=r=>'Tolimoli-'+visibleId(r)+'.png';
 const lines=r=>['TOLIMOLI MYANMAR','Order: '+visibleId(r),verifiedTrackingNumber(r.trackingNumber)?'Tracking: '+r.trackingNumber:'',r.customer,r.phone,r.phone2?'အပိုဖုန်း: '+r.phone2:'',r.address,r.township,r.payment+' / '+paymentStateLabel(r.paymentState),r.busGate,...r.items.map(i=>i.name+' '+i.color+' × '+i.qty+' — '+fmt(i.price*i.qty)),'Subtotal: '+fmt(r.subtotal),'Discount: '+fmt(r.discount),'Wallet: '+fmt(r.walletUsed),(isBusReceipt(r)?BUS_DELI_LABEL:'Delivery')+': '+fmt(r.deliveryFee),(isBusReceipt(r)?BUS_COD_TOTAL_LABEL+' (မူလအော်ဒါ)':'Original total')+': '+fmt(r.total),...(isBusReceipt(r)?[BUS_FREIGHT_NOTICE]:[]),r.status?'Current order status: '+r.status:'',Number.isSafeInteger(r.currentTotal)&&r.currentTotal!==r.total?'Current total: '+fmt(r.currentTotal):''].filter(Boolean);
 async function fileFor(r,seq){
  await doc.fonts?.ready;if(seq!==generation||current!==r)throw Error('receipt_closed');
  const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('voucher_unavailable');
  canvas.width=800;ctx.font='24px "Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", sans-serif';const wrapped=[];
  for(const line of lines(r)){let s='';if(typeof Intl.Segmenter!=='function')throw Error('receipt_font_wrap_unavailable');for(const {segment:ch} of new Intl.Segmenter('my',{granularity:'grapheme'}).segment(String(line))){if(ctx.measureText(ch).width>740)throw Error('receipt_width_unavailable');if(ctx.measureText(s+ch).width>740&&s){wrapped.push(s);s=ch;}else s+=ch;}wrapped.push(s);}
  canvas.height=60+wrapped.length*42;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#111';ctx.font='24px "Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", sans-serif';wrapped.forEach((s,i)=>ctx.fillText(s,30,42+i*42));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob||seq!==generation||current!==r)throw Error('voucher_save_unconfirmed');
  return blob;
 }
 function download(r){
  if(current!==r||!eligible()||!objectUrl)return false;
  const a=doc.createElement('a');a.href=objectUrl;a.download=filename(r);doc.body.append(a);a.click();a.remove();
  return true; // browser may decline; never imply that disk save completed.
 }
 async function show(expectedOrderId,{autoDownload=false,tracked=false,allowNext=true}={}){
  clear();const seq=generation;const r=tracked?await client.receiptById(expectedOrderId):await client.receipt();
  if(seq!==generation)throw Error('receipt_identity_changed');
  if(!r||(tracked?!receiptMatchesOrderId(r,expectedOrderId):r.orderId!==expectedOrderId)||!Number.isSafeInteger(r.total)||!Array.isArray(r.items))throw Error('receipt_unconfirmed');
  const modal=by('tlmReceiptModal'),items=by('tlmRcptItems');if(!modal||!items)throw Error('receipt_ui_unavailable');
  items.replaceChildren();for(const t of [verifiedTrackingNumber(r.trackingNumber)?'Tracking: '+r.trackingNumber:'',r.customer,r.phone,r.phone2?'အပိုဖုန်း: '+r.phone2:'',r.address,r.township,r.payment+' / '+paymentStateLabel(r.paymentState),r.status?'လက်ရှိအော်ဒါအခြေအနေ: '+r.status:'',Number.isSafeInteger(r.currentTotal)&&r.currentTotal!==r.total?'လက်ရှိစုစုပေါင်း: '+fmt(r.currentTotal):'',r.busGate].filter(Boolean))add(items,'div',t);
  for(const item of r.items){const row=add(items,'div','','tlm-rcpt-row');add(row,'span',item.name+' '+item.color+' × '+item.qty);add(row,'b',fmt(item.price*item.qty));}
  for(const [k,v] of [['Subtotal',r.subtotal],['Discount',r.discount],['Wallet',r.walletUsed]]){const row=add(items,'div','','tlm-rcpt-row');add(row,'span',k);add(row,'b',fmt(v));}
  by('tlmRcptId').textContent=visibleId(r);by('tlmRcptDeli').textContent=fmt(r.deliveryFee);by('tlmRcptTotal').textContent=fmt(r.total);
  const bus=isBusReceipt(r);if(by('tlmRcptDeliLabel'))by('tlmRcptDeliLabel').textContent=bus?BUS_DELI_LABEL:'ပို့ဆောင်ခ';if(by('tlmRcptTotalLabel'))by('tlmRcptTotalLabel').textContent=bus?BUS_COD_TOTAL_LABEL:'စုစုပေါင်းငွေ';if(by('tlmRcptBusFreightNotice')){by('tlmRcptBusFreightNotice').hidden=!bus;by('tlmRcptBusFreightNotice').textContent=bus?BUS_FREIGHT_NOTICE:'';}
  if(by('originalNextOrder'))by('originalNextOrder').hidden=!allowNext;
  current=r;modal.classList.add('open');
  prepared=fileFor(r,seq).then(blob=>{if(seq!==generation||current!==r)return null;objectUrl=target.URL.createObjectURL(blob);if(autoDownload&&download(r))note('ဘောင်ချာ Download စတင်တောင်းဆိုထားပါသည်။ မသိမ်းဖြစ်ပါက Save Voucher ကို နှိပ်ပါ။');return blob;}).catch(()=>{if(seq===generation)note('ဘောင်ချာပုံ မပြင်ဆင်ရသေးပါ။ Print သို့မဟုတ် ပြန်ဖွင့်၍ သိမ်းနိုင်ပါသည်။');return null;});
  return r;
 }
 target.tlmCopyOrderId=async()=>{if(!eligible())return false;try{await clipboard.writeText(visibleId(current));note('Order ID ကူးယူပြီးပါပြီ။');return true;}catch{note('Order ID ကို အပေါ်မှ ကိုယ်တိုင် Copy ကူးပါ။');return false;}};
 target.tlmSaveReceiptNow=async()=>{if(!eligible())return false;const r=current;await prepared;if(download(r)){note('ဘောင်ချာ Download စတင်တောင်းဆိုထားပါသည်။');return true;}note('ဘောင်ချာ မသိမ်းနိုင်သေးပါ။ ပြန်ဖွင့်၍ သိမ်းပါ။');return false;};
 target.tlmShareReceipt=async()=>{
  if(!eligible())return false;const r=current,blob=await prepared;if(!eligible()||current!==r||!blob)return false;
  try{const files=[new target.File([blob],filename(r),{type:'image/png'})];if(!target.navigator?.share||!target.navigator.canShare?.({files}))throw Error('share_unavailable');await target.navigator.share({files});return true;}catch(e){if(e?.name!=='AbortError')note('Share မရပါက Save Voucher သိမ်းပြီး ဖုန်း၏ Share ကို အသုံးပြုပါ။');return false;}
 };
 target.tlmPrintReceipt=()=>{if(!eligible()||typeof target.print!=='function')return false;doc.body.classList.add('tlm-print-voucher');try{target.print();return true;}catch{note('Print မရသေးပါ။ Save Voucher မှတစ်ဆင့် ပြန်စမ်းပါ။');return false;}finally{doc.body.classList.remove('tlm-print-voucher');}};
 target.tlmShowOrderReceipt=()=>{note('အတည်ပြုအော်ဒါပြေစာကိုသာ ပြသနိုင်ပါသည်။');return false;};
 function clear(){++generation;current=null;clearFile();if(by('tlmRcptBusFreightNotice')){by('tlmRcptBusFreightNotice').hidden=true;by('tlmRcptBusFreightNotice').textContent='';}doc.body.classList.remove('tlm-print-voucher');by('tlmReceiptModal')?.classList.remove('open');by('tlmRcptItems')?.replaceChildren();for(const id of ['tlmRcptId','tlmRcptDeli','tlmRcptTotal'])if(by(id))by(id).textContent='';}
 return {show,clear};
}
