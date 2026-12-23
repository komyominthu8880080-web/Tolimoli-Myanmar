// Anonymous guest session, exclusively reachable from the synthetic release
// router. No Firebase member/owner privilege and no real payment transfers.
import {couponEligibility} from './promo-policy.mjs';
import {boundedRead} from './bounded-read.mjs';
import {boundedCheckout,readBoundedQuote,BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const COOKIE='__Host-tlm_qa_guest', TTL=24*60*60*1000;
const hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const response=(status,body,cookie)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Tolimoli-Release':'test-only','X-Content-Type-Options':'nosniff',...(cookie?{'Set-Cookie':cookie}:{})}});
const no=(status,code)=>response(status,{ok:false,code});
const exact=(c,keys)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===keys.length&&keys.every(k=>Object.hasOwn(c,k));
const id=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,115}$/.test(x);
const read=async req=>{
 const r=req.body?.getReader();if(!r)throw Error('body_required');let data='',size=0;const decoder=new TextDecoder('utf-8',{fatal:true});
 while(true){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>65536){await r.cancel();throw Error('request_too_large');}data+=decoder.decode(value,{stream:true});}data+=decoder.decode();return JSON.parse(data);
};
async function cookieIdentity(req,db,now){
 const parts=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
 if(!parts.length)return {missing:true};
 if(parts.length!==1||!/^__Host-tlm_qa_guest=[a-f0-9]{64}$/.test(parts[0]))return {invalid:true};
 const digest=await hash(parts[0].slice(COOKIE.length+1));
 const s=await db.prepare('SELECT uid,active,expires_ms,pending_id,last_ack_id FROM bo_release_guest WHERE token_hash=?').bind(digest).first();
 return s?.active===1&&s.expires_ms>now?{row:s}:{invalid:true};
}
export async function verifiedHostedGuest(request,db,now){if(request.headers.has('authorization'))return null;const v=await cookieIdentity(request,db,now);return v.row?{uid:v.row.uid,role:'shopper',guest:true}:null;}
const state=s=>({ok:true,sessionTag:s.uid,pendingId:s.pending_id??null});
export async function releaseGuestSession({request,db,now,allowOpen=false}){
 if(request.headers.has('authorization'))return no(403,'guest_only');
 let c;try{c=await read(request);}catch{return no(400,'invalid_guest_request');}
 const url=new URL(request.url),identity=await cookieIdentity(request,db,now);
 if(url.pathname==='/api/guest-session'){
  if(!exact(c,['type'])||!['open','status'].includes(c.type))return no(400,'invalid_guest_request');
  if(identity.row)return response(200,state(identity.row));
  if(identity.invalid||c.type!=='open'||!allowOpen)return no(401,'guest_session_recovery_required');
  const token=random(32),uid='QA_GUEST_'+random(16),digest=await hash(token);
  const r=await db.prepare("INSERT INTO bo_release_guest(uid,token_hash,expires_ms,active) SELECT ?,?,?,1 WHERE EXISTS(SELECT 1 FROM bo_release_write_gate)").bind(uid,digest,now+TTL).run();
  if(r.success!==true||r.meta.changes!==1)return no(503,'guest_session_unconfirmed');
  return response(200,state({uid}),`${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${TTL/1000}`);
 }
 if(!identity.row)return no(401,'guest_session_recovery_required');
 const s=identity.row,actor={uid:s.uid,role:'shopper',scope:LEGACY_TEST_SCOPE};
 if(c?.type==='coupon_eligibility'){const r=await couponEligibility({db,command:c,now});return response(r.status,r);}
 if(['catalog_page','config_view'].includes(c?.type)){const r=await boundedRead({db,actor,command:c});return response(r.status,r);}
 if(!c||!['quote','checkout','lookup','ack'].includes(c.type))return no(403,'guest_checkout_only');
 if(c.type==='lookup'||c.type==='ack'){
  if(!exact(c,['type','id'])||!id(c.id))return no(400,'invalid_guest_request');
  const r=await db.prepare('SELECT order_json FROM bo_receipts WHERE id=? AND uid=?').bind(c.id,s.uid).first();
  if(!r)return no(404,'not_found');const o=JSON.parse(r.order_json);
  // Explicit receipt acknowledgement; only that guest's currently held ID.
  if(c.type==='ack'){
   if(request.headers.get('idempotency-key')!==c.id)return no(400,'idempotency_key_required');
   const v=await db.prepare("UPDATE bo_release_guest SET pending_id=NULL,last_ack_id=? WHERE uid=? AND pending_id=? AND active=1 AND expires_ms>? AND EXISTS(SELECT 1 FROM bo_release_write_gate)").bind(c.id,s.uid,c.id,now).run();
   if(v.success!==true)return no(503,'guest_receipt_unconfirmed');
   if(v.meta.changes!==1){const check=await db.prepare('SELECT pending_id,last_ack_id FROM bo_release_guest WHERE uid=? AND active=1 AND expires_ms>? AND EXISTS(SELECT 1 FROM bo_release_write_gate)').bind(s.uid,now).first();if(!check||check.last_ack_id!==c.id)return no(409,'guest_receipt_unconfirmed');}
  }
  return response(200,{ok:true,orderId:o.id,total:o.total,replayed:true});
 }
 const allowed=c.type==='quote'?['type','cart','pricing','gift']:['type','id','cart','pricing','expectedTotal','contact','gift'];
 if(Object.keys(c).some(k=>!allowed.includes(k))||!c.pricing||c.pricing.memberCode!==null||c.pricing.useWallet!==false||c.pricing.pointsUsed!==0)return no(403,'guest_member_benefits_forbidden');
 if(c.type==='quote'){
  try{const q=await readBoundedQuote(db,actor,{...c,id:'QA-GUEST-QUOTE'},now);return response(200,{ok:true,total:q.prepared.order.total,subtotal:q.prepared.order.subtotal,discount:q.prepared.order.discount,deliveryFee:q.prepared.order.deliveryFee});}catch{return no(409,'quote_not_confirmed');}
 }
 if(!exact(c.contact,['customer','phone','address','specialNote']))return no(400,'contact_required');
 if(!id(c.id)||request.headers.get('idempotency-key')!==c.id)return no(400,'idempotency_key_required');
 if(s.pending_id&&s.pending_id!==c.id)return no(409,'prior_guest_receipt_acknowledgement_required');
 const out=await boundedCheckout({db,origin:BOUNDED_ORIGIN,mode:'isolated-test',actor,command:c,now});
 return response(out.status,out);
}
