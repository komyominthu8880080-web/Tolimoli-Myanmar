// TEST-only private attachment receipt. The uploaded image never proves money
// was collected. Only the separate owner-confirmed financial evidence path can
// mark an order paid; no bank, Telegram, SMS or real payment calls occur here.
import {decode64,digestBytes,encode64} from './bounded-private-media.mjs';
const no=(status,code)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store','X-Tolimoli-Release':'test-only'}});
const ok=x=>Response.json({ok:true,...x},{headers:{'Cache-Control':'no-store','X-Tolimoli-Release':'test-only','X-Content-Type-Options':'nosniff'}});
const exact=(c,keys)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===keys.length&&keys.every(k=>Object.hasOwn(c,k));
const orderKey=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,115}$/u.test(x);
const slipKey=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{8,100}$/u.test(x);
const mimes=['image/png','image/jpeg','image/webp'];
export async function releasePaymentSlip({request,actor,db,store,now}){
 if(!actor||!['owner','shopper'].includes(actor.role)||!store?.get||!store?.put)return no(403,'private_payment_identity_required');
 try{
  const reader=request.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,txt='';
  if(reader){for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>2796500){await reader.cancel();return no(413,'private_payment_file_limit');}txt+=decoder.decode(part.value,{stream:true});}txt+=decoder.decode();}
  const c=JSON.parse(txt);if(!c||!orderKey(c.orderId)||(c.type!=='slip_list'&&!slipKey(c.id)))return no(400,'invalid_payment_slip');
  const order=await db.prepare('SELECT r.uid,o.body,s.status FROM bo_receipts r JOIN bo_orders o ON o.id=r.id AND o.historical=0 JOIN bo_order_state s ON s.id=o.id WHERE r.id=?').bind(c.orderId).first();
  if(!order||(actor.role!=='owner'&&order.uid!==actor.uid))return no(404,'payment_slip_not_available');
  const active=async()=>{const gate=await db.prepare('SELECT ready FROM bo_release_write_gate').first();if(!gate)return false;
   const a=actor.guest?await db.prepare('SELECT active FROM bo_release_guest WHERE uid=? AND expires_ms>?').bind(actor.uid,now).first():({active:1});return a?.active===1;};
  if(c.type==='slip_list'){
   if(!exact(c,['type','orderId'])||!await active())return no(403,'private_payment_identity_required');
   const r=await db.prepare('SELECT id,mime,size_bytes AS size FROM bo_payment_slips WHERE order_id=? ORDER BY at_ms,id LIMIT 3').bind(c.orderId).all();
   if(!await active())return no(403,'private_payment_identity_required');return ok({rows:r.results});
  }
  if(!await active())return no(403,'private_payment_identity_required');
  const prior=await db.prepare('SELECT * FROM bo_payment_slips WHERE id=?').bind(c.id).first();
  if(c.type==='slip_read'){
   if(!exact(c,['type','orderId','id'])||!prior||prior.order_id!==c.orderId)return no(404,'payment_slip_not_available');
   const b=await store.get(prior.object_key);if(!(b instanceof Uint8Array)||b.length!==prior.size_bytes||await digestBytes(b)!==prior.digest)return no(503,'payment_slip_unconfirmed');
   if(!await active())return no(403,'private_payment_identity_required');return ok({id:prior.id,mime:prior.mime,data:encode64(b)});
  }
  if(actor.role!=='shopper'||c.type!=='slip_send'||!exact(c,['type','orderId','id','mime','data'])||request.headers.get('idempotency-key')!==c.id||!mimes.includes(c.mime)||typeof c.data!=='string'||c.data.length>2796204)return no(400,'invalid_payment_slip');
  let b;try{b=decode64(c.data,c.mime);}catch{return no(400,'invalid_payment_slip');}
  if(b.length>2*1024*1024)return no(413,'private_payment_file_limit');
  const digest=await digestBytes(b),key='private-payment/'+c.orderId+'/'+c.id+'/'+digest;
  const replay=r=>r?.order_id===c.orderId&&r.uid===actor.uid&&r.mime===c.mime&&r.digest===digest;
  if(prior)return replay(prior)?ok({id:c.id,replayed:true,paymentConfirmedByUpload:false}):no(409,'request_id_reused');
  const data=JSON.parse(order.body);if(order.status!=='pending'||data.payment==='COD'||data.paymentState!=='awaiting_verification')return no(409,'payment_slip_not_available');
  const count=await db.prepare('SELECT count(*) AS n FROM bo_payment_slips WHERE order_id=?').bind(c.orderId).first();if(count.n>=3)return no(409,'payment_slip_limit');
  await store.put(key,b);
  let success=false;try{const r=await db.prepare('INSERT INTO bo_payment_slips VALUES(?,?,?,?,?,?,?,?)').bind(c.id,c.orderId,actor.uid,digest,c.mime,b.length,key,now).run();success=r.success===true;}catch{}
  const saved=await db.prepare('SELECT * FROM bo_payment_slips WHERE id=?').bind(c.id).first();if(!replay(saved))return no(503,'payment_slip_unconfirmed');
  return ok({id:c.id,replayed:!success,paymentConfirmedByUpload:false});
 }catch(e){return no(503,e?.message==='free_media_capacity'?'free_media_capacity':'payment_slip_unconfirmed');}
}
