import {couponCode} from './benefits-policy.mjs';
import {stockPreview} from './stock-preview.mjs';
import {adminBatch} from './admin-batch.mjs';
import {stockSheet} from './stock-sheet.mjs';
import {packing} from './packing.mjs';
import {stockAdminPaths} from './stock-admin-paths.mjs';
import {stockLedger} from './stock-ledger.mjs';
import {readAuditLog} from './audit-log.mjs';

// Local release rehearsal, not a Pages route. Match both environment and
// hostname before reading a request, verifying identity, or touching storage.
const ORIGIN='https://tolimoli-release.test.invalid';
const MAX_BYTES=2048;
const idOK=id=>typeof id==='string'&&/^QA-STK-[a-zA-Z0-9-]{1,65}$/.test(id);
const actorOK=a=>a?.environment==='checkout-release-rehearsal'&&['owner','shopper','packing'].includes(a.role)&&typeof a.uid==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(a.uid);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const only=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k));
function output(status,body){
 return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Tolimoli-Rehearsal':'local-only'}});
}
const fail=(status,code)=>output(status,{success:false,code});
async function readJson(request){
 if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>MAX_BYTES||!request.body)throw Error('invalid_request');
 const reader=request.body.getReader(); const decoder=new TextDecoder('utf-8',{fatal:true});
 let content='',bytes=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)return JSON.parse(content+decoder.decode());
  bytes+=value.byteLength;
  if(bytes>MAX_BYTES){await reader.cancel();throw Error('invalid_request');}
  content+=decoder.decode(value,{stream:true});
 }
}
function toStockOperation(input,key){
 if(!object(input))return null;
 if(input.type==='place'||input.type==='quote'){
  const isPlace=input.type==='place';
  const keys=['type','catalogRevision','items','payment','focGift','deliveryServiceId','useWallet','couponCode',...(isPlace?['id','expectedTotal','walletVersion','shippingFixture']:[])];
  if(!only(input,keys)||(isPlace&&(!idOK(key)||input.id!==key))||
    !Array.isArray(input.items)||input.items.length>4||
    input.items.some(it=>!only(it,['id','qty','color']))||
    (input.focGift!=null&&(!only(input.focGift,['id'])||input.focGift.id!=='QA-BOX')))return null;
  const payment=input.payment==='COD'?'cod':input.payment==='PREPAID'?'prepaid':null;
  if(!payment)return null;
  if(input.useWallet!==undefined&&typeof input.useWallet!=='boolean')return null;
  if(isPlace&&(input.useWallet===true
   ? !Number.isSafeInteger(input.walletVersion)||input.walletVersion<0
   : input.walletVersion!==undefined))return null;
  const wallet=input.useWallet===true?{useWallet:true,...(isPlace?{walletVersion:input.walletVersion}:{})}:{};
  if(input.couponCode!==undefined&&!couponCode(input.couponCode))return null;
  if(input.shippingFixture!==undefined&&!['QA-SHIP-YANGON','QA-SHIP-GATE'].includes(input.shippingFixture))return null;
  const cart={...wallet,couponCode:input.couponCode,revision:input.catalogRevision,items:input.items,gift:input.focGift!=null,payment,deliveryServiceId:input.deliveryServiceId};
  return isPlace?{type:'receipt_checkout',id:key,expectedTotal:input.expectedTotal,...(input.shippingFixture?{shippingFixture:input.shippingFixture}:{}),...cart}:{type:'order_quote',...cart};
 }
 if(input.type==='lookup'&&only(input,['type','id'])&&idOK(input.id))return {type:'receipt_lookup',id:input.id};
 if(input.type==='received_return'&&only(input,['type','id','version','confirmedSellable'])&&idOK(input.id)&&key===input.id&&input.confirmedSellable===true)return {type:'received_return',id:input.id,version:input.version};
 if(input.type==='stock_movement'&&only(input,['type','id','productId','variantId','delta','version','reason'])&&idOK(input.id)&&key===input.id&&typeof input.reason==='string'&&input.reason.trim()&&input.reason.length<=240)return {type:'adjust',id:input.id,productId:input.productId,variantId:input.variantId,delta:input.delta,version:input.version,reason:input.reason.trim()};
 if(input.type==='cancel'&&only(input,['type','id','version'])&&idOK(input.id))return {type:'cancel',id:input.id,version:input.version};
 if(input.type==='adjust'&&only(input,['type','id','productId','variantId','delta','version'])&&idOK(input.id))
  return {type:'adjust',id:input.id,productId:input.productId,variantId:input.variantId,delta:input.delta,version:input.version};
 if(input.type==='view'&&only(input,['type']))return {type:'view'};
 return null;
}
export async function releaseCheckoutQa({request,env,verifyTestActor,clock=Date.now}){
 const url=new URL(request.url);
 if(env?.APP_ENV!=='test'||env?.TLM_RELEASE_QA_MODE!=='checkout-release-rehearsal'||url.origin!==ORIGIN||url.pathname!=='/api/orders'||url.search)return fail(404,'not_found');
 if(request.method!=='POST')return fail(405,'method_not_allowed');
 if(request.headers.get('origin')!==ORIGIN)return fail(403,'wrong_origin');
 const site=request.headers.get('sec-fetch-site');
 if(site!==null&&site!=='same-origin')return fail(403,'wrong_origin');
 if(typeof verifyTestActor!=='function')return fail(401,'test_identity_required');
 let actor;
 try{actor=await verifyTestActor(request);}catch{return fail(401,'test_identity_required');}
 if(!actorOK(actor))return fail(403,'test_owner_required');
 let input;try{input=await readJson(request);}catch{return fail(400,'invalid_request');}
 if(!object(input))return fail(400,'invalid_request');
 if(actor.role==='shopper'&&!['quote','place','lookup'].includes(input.type))return fail(403,'test_owner_required');
 if(actor.role==='packing'&&!['packing_queue','pack'].includes(input.type))return fail(403,'test_owner_required');
 if(input.type==='stock_ledger'){
  const result=await stockLedger({db:env.TLM_RELEASE_QA_DB,actor,input});
  return output(result.status,result.body);
 }
 if(input.type==='audit_log'){
  const result=await readAuditLog({db:env.TLM_RELEASE_QA_DB,actor,input});
  return output(result.status,result.body);
 }
 if(['packing_queue','pack'].includes(input.type)){
  const result=await packing({db:env.TLM_RELEASE_QA_DB,actor,input,now:clock()});
  return output(result.status,result.body);
 }
 const key=request.headers.get('idempotency-key');
 if(['catalog_metadata','return_intake','dispatch','count_readiness'].includes(input.type)){
  const result=await stockAdminPaths({db:env.TLM_RELEASE_QA_DB,actor,key,input,now:clock()});
  return output(result.status,result.body);
 }
 if(['stock_sheet_preview','stock_sheet_confirm'].includes(input?.type)){
  const result=await stockSheet({db:env.TLM_RELEASE_QA_DB,actor,key,input,now:clock()});
  return output(result.status,result.body);
 }
 if(['bulk_cancel','stock_import'].includes(input?.type)&&typeof input.id==='string'&&input.id.startsWith('QA-STK-XLS-'))
  return fail(400,'sheet_confirmation_required');
 if(['bulk_cancel','stock_import','batch_lookup'].includes(input?.type)){
  const result=await adminBatch({db:env.TLM_RELEASE_QA_DB,actor,key,input,now:clock()});
  return output(result.status,result.body);
 }
 const action=toStockOperation(input,key);
 if(!action)return fail(400,'invalid_request');
 const result=await stockPreview({db:env.TLM_RELEASE_QA_DB,actor:{role:'owner',uid:actor.uid},clock:clock(),action});
 if(result.status!==200||result.body.ok!==true)return fail(result.status,result.body.code);
 if(input.type==='place'||input.type==='lookup'){
  const receipt=result.body.receipt;
  if(receipt?.orderId!==input.id)return fail(503,'receipt_not_confirmed');
  // Preserve the existing checkout shape at the boundary. Read-only recovery
  // returns the same reference and stored total, without sending another POST to write.
  return output(200,{success:true,orderId:receipt.orderId,total:receipt.total,receipt,replayed:Boolean(result.body.replayed)});
 }
 return output(200,{success:true,...result.body});
}
