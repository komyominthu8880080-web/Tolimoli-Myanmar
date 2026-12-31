// Release candidate only. This is not a route, and does not authenticate
// requests. Call only from a server-side, device- and session-verified handler.
// No Firebase fallback, no network access, no DB writes, no test DB marker.
import {projectPrintable} from './m810-printable-projection.mjs';
import {exposeSecondaryPhone} from '../../business/order-secondary-phone.mjs';
import {readOrderPresentation,defaultOrderPresentation} from '../../business/order-presentation.mjs';
export const LIVE_BUSINESS_SCOPE='tolimoli-business-live-v1';
const ID=/^ORD-\d{8}-[0-9A-Za-z_-]{1,32}$/u;
const labels={pending:'အော်ဒါလက်ခံရရှိ (Pending)',packed:'ထုပ်ပိုးပြီး',
 dispatched:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',delivered:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',
 settled:'ငွေစာရင်းရှင်းပြီး (COD Settled)'};
const denied=(status,code)=>({ok:false,status,code});
const isMap=x=>x&&typeof x==='object'&&!Array.isArray(x);
const auth=a=>isMap(a)&&a.scope===LIVE_BUSINESS_SCOPE&&a.role==='owner'&&a.sessionVerified===true&&a.deviceVerified===true&&typeof a.uid==='string'&&a.uid.length>0;
const exactAmount=x=>Number.isSafeInteger(x)&&x>=0;
const nonCod=/^(?:prepaid|kbzpay|kpay|wavepay|cbpay|ayapay|uabpay|banking)$/iu;
export async function readM810Candidate({db,actor,orderId}){
 if(!auth(actor)||typeof orderId!=='string'||!ID.test(orderId))return denied(404,'unavailable');
 try{
  // Single consistent D1 statement: release marker, authoritative order and
  // status/payment overlay. Require exactly one marker; test scope cannot pass.
  const row=await db.prepare(`
SELECT o.id,o.body,o.historical,s.status AS current_status,s.received AS current_received,l.state AS legacy_state
FROM bo_orders o
LEFT JOIN bo_order_state s ON s.id=o.id
LEFT JOIN bo_legacy_state l ON l.id=o.id
WHERE o.id=? AND (SELECT COUNT(*) FROM bo_scope)=1
AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?)
`).bind(orderId,LIVE_BUSINESS_SCOPE).first();
  if(!row||row.id!==orderId)return denied(404,'unavailable');
  const body=JSON.parse(row.body);
  if(!isMap(body)||body.id!==orderId||!exactAmount(body.total)||typeof body.payment!=='string')return denied(422,'order_review_required');
  if(body.paymentMethod&&body.paymentMethod!==body.payment)return denied(422,'payment_review_required');
  const cod=body.payment==='COD';
  if(!cod&&!nonCod.test(body.payment.replace(/\s+/gu,'')))return denied(422,'payment_review_required');
  let state,received,paymentState;
  if(row.historical===1){
   if(!row.legacy_state||row.current_status!==null)return denied(422,'historical_review_required');
   const legacy=JSON.parse(row.legacy_state);
   if(!isMap(legacy)||legacy.historicalResolution===true)return denied(422,'historical_review_required');
   state=legacy.status;received=legacy.received;paymentState=legacy.paymentReview;
   if(legacy.returnStatus||legacy.returnFinancialReview||!Array.isArray(received)||received.length)return denied(422,'return_review_required');
   if(cod?(state==='settled'?paymentState!=='cod_settled'||legacy.settledAmount!==body.total:paymentState!=='uncollected_cod'):paymentState!=='historical_prepaid_verified')return denied(422,'payment_review_required');
  }else if(row.historical===0){
   if(row.legacy_state!==null)return denied(422,'order_review_required');
   state=row.current_status;received=JSON.parse(row.current_received);paymentState=body.paymentState;
   if(!Array.isArray(received)||received.length||body.returnStatus||body.returnFinancialReview)return denied(422,'return_review_required');
   if(cod?(state==='settled'?paymentState!=='cod_settled'||body.codCollected!==body.total:paymentState!=='collect_on_delivery'):paymentState!=='prepaid_verified'||body.prepaidReceived!==body.total)return denied(422,'payment_review_required');
  }else return denied(422,'order_review_required');
  if(!Object.hasOwn(labels,state))return denied(422,'order_not_printable');
  if(body.customer&&body.customerName&&body.customer!==body.customerName)return denied(422,'order_review_required');
  // Presentation is read only for this already authorized canonical order.
  // Missing or altered optional schema falls back to the canonical ID.
  const current=row.historical===0?await readOrderPresentation(db,orderId):defaultOrderPresentation(orderId);
  const order=projectPrintable({...(row.historical===0?exposeSecondaryPhone(body):body),displayId:current.displayId,trackingNumber:current.trackingNumber,serverVerifiedAt:row.historical===0?body.serverVerifiedAt:undefined,customer:body.customer||body.customerName,status:labels[state]},orderId);
  return order?{ok:true,status:200,order}:denied(422,'order_not_printable');
 }catch{return denied(503,'order_read_unconfirmed');}
}
