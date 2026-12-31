// Full private order text only from the exact committed receipt, never a
// customer-supplied message, current catalog lookup, or payment-proof image.
import {readSecondaryPhone,hasSecondaryPhoneTag} from './order-secondary-phone.mjs';
const CANONICAL=/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/;
const DISPLAY=/^ORD-\d{8}-\d{4,9}$/;
export const validOrderDisplayId=(id,canonical)=>typeof id==='string'&&(id===canonical&&CANONICAL.test(canonical)||DISPLAY.test(id));
const LIMIT=4096;
const bad=()=>{throw Error('notification_receipt_unconfirmed');};
const money=v=>{if(!Number.isSafeInteger(v)||v<0)bad();return v;};
const whole=v=>{money(v);if(v<1||v>100000)bad();return v;};
const safeAdd=(a,b)=>money(a+b);
const fmt=n=>money(n).toLocaleString('en-US')+' Ks';
// A field remains one line. Strip newline/control and bidi overrides so an
// untrusted note/address can't fabricate headings or hide surrounding labels.
// No markup parser or link previews are enabled on the Telegram request.
function field(v,max,{required=false}={}){
 if(typeof v!=='string'||v.length>max)bad();
 const s=v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]+/gu,' ').trim();
 if(required&&!s)bad();
 return s||'—';
}
function mmTime(at){
 if(!Number.isSafeInteger(at)||at<=0)bad();
 const shifted=new Date(at+23400000);if(!Number.isFinite(+shifted)||shifted.getUTCFullYear()<2000||shifted.getUTCFullYear()>2100)bad();
 const iso=shifted.toISOString();return iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4)+' | '+iso.slice(11,19)+' MMT';
}
function ordinary(i){
 const qty=whole(i.qty),price=money(i.price),line=money(qty*price);
 const name=field(i.name,700,{required:true});
 const sku=field(i.sku??'',180),color=field(i.color??'',120);
 return {line,text:'• '+name+' ['+color+'] (SKU: '+sku+') × '+qty+' · '+fmt(price)+(qty>1?' / စု '+fmt(line):'')};
}
function combo(i){
 const qty=whole(i.qty),price=money(i.price),line=money(qty*price);
 if(!Array.isArray(i.bundleItems)||i.bundleItems.length!==2)bad();
 const components=i.bundleItems.map(b=>field(b?.id,120,{required:true})+' ['+field(b?.color??'',120)+']');
 return {line,text:'• '+field(i.name,700,{required:true})+' (Combo × '+qty+') · '+fmt(price)+(qty>1?' / စု '+fmt(line):'')+'\n  မူလ Product IDs / အရောင်: '+components.join(' + ')+' (SKU မူလစာရင်းတွင် မပါ)'};
}
const paymentKinds=new Set(['COD','KBZPay','WavePay','CB Pay','AYA Pay','UAB Pay','Banking']);
export function fullOrderNotification({canonicalId,displayId,atMs,order}){
 if(!CANONICAL.test(canonicalId??'')||!validOrderDisplayId(displayId,canonicalId)||!order||typeof order!=='object'||Array.isArray(order)||order.id!==canonicalId||order.serverVerifiedAt!==atMs||!Array.isArray(order.items)||order.items.length<1||order.items.length>50)bad();
 const secondaryPhone=readSecondaryPhone(order);
 if((hasSecondaryPhoneTag(order)&&(!secondaryPhone||secondaryPhone===order.phone))||Object.hasOwn(order,'phone2'))bad();
 if(!/^09[0-9]{7,10}$/.test(order.phone??'')||!paymentKinds.has(order.payment)||order.paymentState!==(order.payment==='COD'?'collect_on_delivery':'awaiting_verification'))bad();
 const subtotal=money(order.subtotal),delivery=money(order.deliveryFee),discount=money(order.discount),total=money(order.total);
 if(discount>subtotal||safeAdd(subtotal-discount,delivery)!==total)bad();
 let sum=0;const lines=order.items.map(i=>{if(!i||typeof i!=='object'||Array.isArray(i))bad();const v=i.isCombo===true?combo(i):ordinary(i);sum=safeAdd(sum,v.line);return v.text;});
 if(sum!==subtotal)bad();
 if(order.focGift!=null){const g=order.focGift;if(typeof g!=='object'||whole(g.qty)!==1)bad();lines.push('🎁 လက်ဆောင်: '+field(g.id,120,{required:true})+' ['+field(g.color??'',120)+'] × 1 (အခမဲ့)');}
 const text=[
  '🚨 အော်ဒါအသစ် ရောက်ရှိပြီ!',
  '🆔 Order ID: '+displayId,
  '📅 ရက်စွဲနှင့် အချိန်: '+mmTime(atMs),
  '',
  '👤 ဝယ်သူ: '+field(order.customer,400,{required:true}),
  '☎ ဖုန်း: '+order.phone,
  ...(secondaryPhone?['☎ အပိုဖုန်း: '+secondaryPhone]:[]),
  '📍 လိပ်စာ: '+field(order.address,400,{required:true}),
  '🏙 မြို့နယ်: '+field(order.township,150,{required:true}),
  '🚚 ပို့ဆောင်ရေး: '+field(order.deliveryService,400,{required:true}),
  ...(order.busGate?[ '🚌 ကားဂိတ်: '+field(order.busGate,400) ]:[]),
  ...(order.taxiFeeAtDelivery===true?['ကားခကို ရောက်ရှိချိန် သီးခြားပေးရန် (မူလအော်ဒါမှတ်တမ်း)']:[]),
  '💳 ငွေပေးချေမှု: '+order.payment+(order.payment==='COD'?'':' (ငွေလွှဲစစ်ဆေးရန်)'),
  '',
  '🛍 မှာယူထားသော ပစ္စည်းများ:',
  ...lines,
  '',
  '💰 ပစ္စည်းကျသင့်ငွေ: '+fmt(subtotal),
  ...(discount?['လျှော့ဈေး / အသုံးပြုငွေ: −'+fmt(discount)]:[]),
  '🚚 ပို့ဆောင်ခ: '+fmt(delivery),
  '🧾 စုစုပေါင်း: '+fmt(total),
  '',
  '📝 မှတ်ချက်: '+field(order.specialNote??'',400)
 ].join('\n');
 // Never truncate addresses or order lines, and never split into multiple
 // provider messages: the existing immutable outbox records exactly one ID.
 if(text.length>LIMIT)throw Error('notification_details_too_long');
 return text;
}
