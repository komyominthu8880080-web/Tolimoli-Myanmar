import {boundedPrivateMedia} from './bounded-private-media.mjs';
import {boundedPrivateChat} from './bounded-private-chat.mjs';
import {couponEligibility,promoPolicy} from './promo-policy.mjs';
import {customerRecords} from './customer-records.mjs';
import {logisticsCommand} from './logistics-policy.mjs';
import {boundedRead} from './bounded-read.mjs';
import {guardedLegacyRoute} from './legacy-writer-fence.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
import {boundedCheckout,readBoundedQuote,BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {boundedAdmin} from './bounded-admin.mjs';
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Tolimoli-Stock-Scope':'bounded-test-only'}});
export async function boundedTestApi({request,env,binding,now=Date.now()}){
 const route=guardedLegacyRoute(request,env);
 if(!route.applies||route.status)return out(route.status??404,{ok:false,code:route.code});
 if(env.TLM_LEGACY_TEST_BINDING||binding?.mode!=='isolated-test'||request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('content-type')!=='application/json')return out(403,{ok:false,code:'isolated_binding_required'});
 try{
  const actor=await binding.verifyTestActor(request);if(actor?.scope!==LEGACY_TEST_SCOPE||!['shopper','owner'].includes(actor.role))return out(403,{ok:false,code:'test_identity_required'});
  const s=await binding.db.prepare('SELECT marker FROM bo_scope LIMIT 2').all();if(s.results.length!==1||s.results[0].marker!=='tolimoli-bounded-checkout-test-v1')return out(503,{ok:false,code:'wrong_scope'});
  const max=16*1024*1024+8192,reader=request.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let txt='',bytes=0;
  if(reader){for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>max){await reader.cancel();return out(413,{ok:false,code:'request_too_large'});}txt+=decoder.decode(value,{stream:true});}txt+=decoder.decode();}
  const c=JSON.parse(txt);if(!['chat_media_send','chat_media_read'].includes(c.type)&&txt.length>150000)return out(413,{ok:false,code:'request_too_large'});
  if(['chat_media_send','chat_media_read'].includes(c.type)){
   if(c.type==='chat_media_send'&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});
   const r=await boundedPrivateMedia({db:binding.db,store:binding.privateMedia,actor,command:c,now});return out(r.status,r);
  }
  if(['chat_self','chat_list','chat_read','chat_send','chat_status'].includes(c.type)){
   if(['chat_send','chat_status'].includes(c.type)&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});
   const r=await boundedPrivateChat({db:binding.db,actor,command:c,now});return out(r.status,r);
  }
  if(c.type==='coupon_eligibility'){const r=await couponEligibility({db:binding.db,command:c,now});return out(r.status,r);}
  if(['promo_policy_view','coupon_save','gift_save'].includes(c.type)){if(c.type!=='promo_policy_view'&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});const r=await promoPolicy({db:binding.db,actor,command:c,now});return out(r.status,r);}
  if(['customer_records','customer_record_view','customer_note_save','customer_points_adjust'].includes(c.type)){if(['customer_note_save','customer_points_adjust'].includes(c.type)&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});const r=await customerRecords({db:binding.db,actor,command:c,now});return out(r.status,r);}
  if(['logistics_view','logistics_save'].includes(c.type)){if(c.type==='logistics_save'&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});const r=await logisticsCommand({db:binding.db,actor,command:c,now});return out(r.status,r);}
  if(['catalog_page','admin_catalog_page','supplier_valuation','orders_page','config_view','member_self','admin_members_page'].includes(c.type)){const r=await boundedRead({db:binding.db,actor,command:c});return out(r.status,r);}
  if(c.type==='quote'&&actor.role==='shopper'){
   const q=await readBoundedQuote(binding.db,actor,{...c,id:'QA-QUOTE'},now);return out(200,{ok:true,total:q.prepared.order.total,subtotal:q.prepared.order.subtotal,discount:q.prepared.order.discount,deliveryFee:q.prepared.order.deliveryFee});
  }
  if(c.type==='lookup'&&actor.role==='shopper'){
   const r=await binding.db.prepare('SELECT order_json FROM bo_receipts WHERE id=? AND uid=?').bind(c.id,actor.uid).first();if(!r)return out(404,{ok:false,code:'not_found'});
   const o=JSON.parse(r.order_json);return out(200,{ok:true,orderId:o.id,total:o.total,replayed:true});
  }
  if(!['inventory_view','order_view','product_view','order_detail_view','return_view','legacy_view'].includes(c.type)&&request.headers.get('idempotency-key')!==c.id)return out(400,{ok:false,code:'idempotency_key_required'});
  const args={db:binding.db,origin:BOUNDED_ORIGIN,mode:'isolated-test',actor,command:c,now};
  const r=actor.role==='shopper'&&c.type==='checkout'?await boundedCheckout(args):await boundedAdmin(args);
  return out(r.status,r);
 }catch{return out(409,{ok:false,code:'test_request_unconfirmed'});}
}
