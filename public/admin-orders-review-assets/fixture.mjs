// Synthetic, in-memory demonstration only. No actual API, storage, checkout,
// authentication, customer data, stock ledger, payment receipt, or printer.
export const QA_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const QA_PATH='/admin-orders-review-test.html';
export const allowedDemoLocation=(u)=>(u?.pathname===QA_PATH||u?.pathname==='/admin-orders-review-test')&&(u?.origin===QA_ORIGIN||u?.hostname==='127.0.0.1'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(u.origin))&&!u.search;
export const TOKEN='QA-SIMULATION-NON-AUTH';
const statusLabel={pending:'အော်ဒါလက်ခံရရှိ (Pending)',packed:'ထုပ်ပိုးပြီး',dispatched:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',delivered:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',settled:'ငွေစာရင်းရှင်းပြီး (COD Settled)',cancelled:'ပစ္စည်းငြင်းပယ်/Cancel (Returned)'};
const idPattern=/^OP-[a-f0-9]{32}$/;const clone=structuredClone;
const money=x=>Number.isSafeInteger(x)&&x>=0;
const isText=x=>typeof x==='string'&&x.trim()&&x.length<=400;
const product={id:'QA-SYNTH-PRODUCT',sku:'QA-FIXTURE-1',name:'TEST ပစ္စည်းနမူနာ',color:'TEST Blue',qty:2,price:5000};
const at=1797984000000;
const base=(id,stage,buyer)=>({ok:true,status:200,orderStatus:stage,version:0,order:{id,serverVerifiedAt:at,customer:buyer,phone:'09000000000',address:'TEST လိပ်စာနမူနာ — လူအစစ် မဟုတ်ပါ',township:'TEST မြို့နယ်',deliveryService:'TEST Deli',payment:'COD',paymentState:'collect_on_delivery',status:statusLabel[stage],subtotal:10000,subTotal:10000,discount:0,discountAmount:0,deliveryFee:2000,deliFee:2000,total:12000,items:[clone(product)],plainCodVerified:true,specialNote:'TEST ONLY',voucherNo:''}});
const archive=(id,buyer,complete)=>({ok:true,status:200,version:-1,reviewedStatus:null,reviewDisposition:null,order:{...base(id,'pending',buyer).order,date:'2026-12-20',voucherNo:complete?'QA-ARCHIVE-VOUCHER-01':'',...(complete?{}:{discount:undefined,discountAmount:undefined})}});
function seed(){return {active:new Map([['QA-NEW-PENDING',base('QA-NEW-PENDING','pending','TEST Customer A')],['QA-NEW-DELIVERED',base('QA-NEW-DELIVERED','delivered','TEST Customer B')]]),archive:new Map([['QA-ARCHIVE-COMPLETE',archive('QA-ARCHIVE-COMPLETE','TEST Archive A',true)],['QA-ARCHIVE-INCOMPLETE',archive('QA-ARCHIVE-INCOMPLETE','TEST Archive B',false)]]),receipts:new Map()};}
const fail=(code='fixture_command_blocked')=>({ok:false,status:409,code});
export function createFixture(onEvent=()=>{}){
 let model=seed();
 const respond=(body)=>new Response(JSON.stringify(body),{status:body.ok?200:body.status??409,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 function reportRow(r,historical){
  const o=r.order,orderStatus=r.orderStatus,settled=!historical&&orderStatus==='settled';return {orderId:o.id,historical,category:historical?'pending':settled?'new_settled':orderStatus==='cancelled'?'returned':'pending',activeStatus:historical?null:orderStatus,legacyStatus:historical?o.status:null,total:o.total,received:settled?o.total:0,refunded:0,payment:o.payment,paymentState:historical?null:o.paymentState,name:o.customer,phone:o.phone,township:o.township,deliveryService:o.deliveryService,timestamp:historical?null:at,date:historical?o.date:'',itemNames:o.items.map(i=>i.name)};
 }
 function command(c){
  if(!c||typeof c!=='object'||Array.isArray(c))return fail();
  const type=c.type;
  if(type==='history_orders')return {ok:true,rows:[...model.archive.values()].map(x=>({orderId:x.order.id,historicalStatus:x.order.status,reviewedStatus:null})),next:null};
  if(type==='history_members')return {ok:true,rows:[],next:null};
  if(type==='sales_report_rows')return {ok:true,rows:[...model.active.values()].map(x=>reportRow(x,false)).concat([...model.archive.values()].map(x=>reportRow(x,true))),next:null};
  if(type==='history_order_detail')return model.archive.has(c.orderId)?clone(model.archive.get(c.orderId)):fail('historical_order_missing');
  if(type==='order_detail_view')return model.active.has(c.orderId)?clone(model.active.get(c.orderId)):fail('historical_order_requires_reconciliation');
  if(type==='product_view')return c.productId===product.id?{ok:true,product:{id:product.id,price:product.price,isHidden:false,stockArchived:false}}:fail();
  if(type==='return_view'){
   const r=model.active.get(c.orderId);if(!r||!['dispatched','delivered','settled'].includes(r.orderStatus)||r.order.returnComplete)return fail('physical_return_not_available');
   return {ok:true,version:r.version,orderId:r.order.id,lines:r.order.items.map(i=>({productId:i.id,name:i.name,variantKey:i.color,remaining:i.qty-(r.order.returnSellable??0)-(r.order.returnDamaged??0)}))};
  }
  if(type==='operation_recover')return model.receipts.get(c.id)??fail('operation_not_found');
  const r=model.active.get(c.orderId);if(!r)return fail('historical_order_requires_reconciliation');
  if(!idPattern.test(c.id??'')||c.expectedVersion!==r.version)return fail('order_changed');
  if(model.receipts.has(c.id))return clone(model.receipts.get(c.id));
  const o=r.order,before=r.orderStatus;
  if(type==='edit_order_contact'||type==='edit_plain_cod_items'){
   if(!['pending','packed'].includes(before)||!c.details||Object.keys(c.details).sort().join(',')!=='address,customer,phone'||!Object.values(c.details).every(isText))return fail('invalid_order_details');
   if(type==='edit_plain_cod_items'){
    const l=c.items?.[0];if(before!=='pending'||!Array.isArray(c.items)||c.items.length!==1||l.productId!==product.id||l.variantKey!==product.color||!money(l.qty)||l.qty<1||l.qty>99||c.expectedTotal!==l.qty*product.price+o.deliveryFee)return fail('financial_adjustment_required');
    o.items=[{...product,qty:l.qty}];o.subtotal=o.subTotal=l.qty*product.price;o.total=c.expectedTotal;
   }
   Object.assign(o,c.details);
  }else if(type==='pack'){
   if(before!=='pending')return fail('order_changed');r.orderStatus='packed';
  }else if(type==='order_status'){
   const next=Object.entries(statusLabel).find(([,label])=>label===c.status)?.[0];
   if(!((next==='dispatched'&&['pending','packed'].includes(before))||(next==='delivered'&&before==='dispatched')||(next==='cancelled'&&['pending','packed'].includes(before))))return fail('order_changed');
   r.orderStatus=next;if(next==='cancelled')o.paymentState='cancelled';
   if(c.details)for(const key of ['busLineName','stationPhone','stationAddress','voucherNo','cancelRemark'])if(typeof c.details[key]==='string'&&c.details[key].length<=400)o[key]=c.details[key];
  }else if(type==='settle_cod'){
   if(before!=='delivered'||o.paymentState!=='collect_on_delivery'||c.receivedAmount!==o.total||o.returnFinancialReview)return fail('cod_settlement_unverified');r.orderStatus='settled';o.paymentState='cod_settled';o.codCollected=o.total;
  }else if(type==='return_intake'){
   const row=c.rows?.[0],remaining=o.items[0].qty-(o.returnSellable??0)-(o.returnDamaged??0);if(!['dispatched','delivered','settled'].includes(before)||!Array.isArray(c.rows)||c.rows.length!==1||row.productId!==product.id||row.variantKey!==product.color||!money(row.sellable)||!money(row.damaged)||row.sellable+row.damaged<1||row.sellable+row.damaged>remaining)return fail('physical_return_required');
   o.returnSellable=(o.returnSellable??0)+row.sellable;o.returnDamaged=(o.returnDamaged??0)+row.damaged;o.returnComplete=o.returnSellable+o.returnDamaged===o.items[0].qty;o.returnStatus=o.returnComplete?'complete':'partial';o.returnFinancialReview=true;
  }else return fail();
  o.status=statusLabel[r.orderStatus];r.version++;const saved={ok:true,id:c.id,orderId:o.id,version:r.version,orderStatus:r.orderStatus,simulated:true};
  model.receipts.set(c.id,saved);onEvent(type,o.id);return clone(saved);
 }
 return {transport:async(path,options)=>{
  // Never call fetch: all commands are intercepted here. Reject every route but
  // the synthetic admin adapter; the fake token is NOT an auth credential.
  if(path!=='/api/business/admin'||options?.method!=='POST'||options?.headers?.Authorization!=='Bearer '+TOKEN)return respond(fail());
  try{return respond(command(JSON.parse(options.body)));}catch{return respond(fail());}
 },reset:()=>{model=seed();},snapshot:()=>clone([...model.active.values()]),archive:()=>clone([...model.archive.values()])};
}
