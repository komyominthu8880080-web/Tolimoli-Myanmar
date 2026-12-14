import {ownsRecord} from './qa-identity.js';
// Trusted fixture catalog only. Never accept client prices or arbitrary media URLs.
export function planQaChatContent(session,identity,input,now,catalog={}){
 if(!ownsRecord(identity,session)||!session.ownerUid||!Number.isSafeInteger(now)||now<=0)throw Error('Denied');
 const key=input?.ref;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(key))throw Error('Invalid reference');
 const kind=input.kind;
 const roots={image:'media',video:'media',audio:'media',product_card:'products',coupon_card:'coupons',payment_qr:'paymentQr'};
 if(!Object.hasOwn(roots,kind))throw Error('Invalid kind');
 const records=catalog[roots[kind]]||{};
 if(!Object.hasOwn(records,key))throw Error('Missing reference');
 const r=records[key];
 const message={ownerUid:session.ownerUid,authorUid:identity.uid,sender:identity.admin===true?'admin':'user',role:identity.admin===true?'admin':'customer',timestamp:now,createdAt:now,mediaType:kind,mediaUrl:'',text:''};
 if(['image','video','audio'].includes(kind)){
 if(r.ownerUid!==identity.uid||r.kind!==kind||r.approved!==true)throw Error('Media denied');
 const u=new URL(r.url);
 if(u.protocol!=='https:'||u.username||u.password)throw Error('Invalid media');
 message.mediaUrl=u.href;message.text=typeof input.text==='string'?input.text.slice(0,4000):'';
 }else{
 if(identity.admin!==true||r.active===false)throw Error('Card denied');
 if(kind==='product_card'){
 if(typeof r.name!=='string'||!Number.isSafeInteger(r.price)||r.price<0)throw Error('Invalid product');
 message.text=r.name;message.cardData={id:key,name:r.name,price:r.price};
 }else if(kind==='coupon_card'){
 if(typeof r.code!=='string'||!Number.isSafeInteger(r.value)||r.value<=0||!['fixed','percent'].includes(r.type)||(r.type==='percent'&&r.value>100))throw Error('Invalid coupon');
 message.text=r.code;message.cardData={code:r.code,value:r.value,type:r.type};
 }else{
 // Payment QR remains blocked until verified payment-account schema is reviewed.
 throw Error('Payment QR unavailable');
 }
 }
 return message;
}
export function planQaLiveCart(session,identity,items,catalog){
 if(!ownsRecord(identity,session)||identity.admin===true||!Array.isArray(items)||items.length>100)throw Error('Denied');
 const seen=new Set();
 return items.map(i=>{
 if(typeof i?.id!=='string'||!Object.hasOwn(catalog||{},i.id)||seen.has(i.id)||!Number.isSafeInteger(i.qty)||i.qty<1||i.qty>999)throw Error('Invalid item');
 seen.add(i.id);const p=catalog[i.id];
 if(typeof p.name!=='string'||!Number.isSafeInteger(p.price)||p.price<0)throw Error('Invalid product');
 return {id:i.id,name:p.name,price:p.price,qty:i.qty};
 });
}
// No external delivery in QA. Plain text payload for a future authorized outbox.
export function planQaTelegramNotice(session,identity,message){
 if(!ownsRecord(identity,session)||message.authorUid!==identity.uid||message.ownerUid!==session.ownerUid||typeof message.text!=='string')throw Error('Denied');
 return {status:'disabled_in_qa',text:message.text.slice(0,4000)};
}
