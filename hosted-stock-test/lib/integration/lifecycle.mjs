import schema from './schema.mjs';
import {boundedAdmin} from './bounded-admin.mjs';
import {boundedCheckout,BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
import {boundedRead} from './bounded-read.mjs';
const scope='tolimoli-stock-test-20261222-dedicated-v1',database='f2613dde-8420-423c-afdb-843c2016b5fa',reply=(status,body)=>({status,body});
const productId='QA_LIFECYCLE_P',variantKey='',oldCod='QA-OLD-COD-LIFE',oldReturn='QA-OLD-RETURN-LIFE',prepaid='QA-PREPAID-LIFE';
const legacy=(id,type,orderId,expectedVersion,fields={})=>({id:'QA-LIFE-'+id,type,orderId,expectedVersion,evidence:'synthetic verified evidence; no money transferred',...fields});
const retLine=(sellable,damaged)=>[{productId,variantKey,sellable,damaged}];
const actions=[
 legacy('enroll','legacy_enroll',oldCod,-1,{physicalStatus:'packed',paymentReview:'uncollected_cod'}),
 legacy('dispatch','legacy_dispatch',oldCod,0),
 legacy('deliver','legacy_deliver',oldCod,1),
 legacy('settle','legacy_settle_cod',oldCod,2,{receivedAmount:123000}),
 legacy('return-enroll','legacy_enroll',oldReturn,-1,{physicalStatus:'dispatched',paymentReview:'uncollected_cod'}),
 legacy('return-intake','legacy_return_intake',oldReturn,0,{reason:'buyer_refused',rows:retLine(1,1)}),
 legacy('return-close','legacy_close_uncollected_return',oldReturn,1,{confirmedNoRefundDue:true}),
 {type:'checkout',id:prepaid,cart:[{id:productId,color:'',qty:1}],expectedTotal:63000,pricing:{shipping:{carrierId:'qa_carrier',township:'စမ်းသပ်မြို့'},payment:'KBZPay',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null}},
 legacy('unverified-ship','dispatch',prepaid,0),
 legacy('wrong-payment','verify_prepaid_payment',prepaid,0,{provider:'KBZPay',amount:1,reference:'QA-WRONG-PAYMENT-REF'}),
 legacy('verify','verify_prepaid_payment',prepaid,0,{provider:'KBZPay',amount:63000,reference:'QA-TEST-PAYMENT-REF'}),
 {id:'QA-LIFE-prepaid-dispatch',type:'dispatch',orderId:prepaid,expectedVersion:1},
 {id:'QA-LIFE-prepaid-return',type:'return_intake',orderId:prepaid,expectedVersion:2,reason:'customer_return',rows:retLine(1,0)},
 legacy('wrong-refund','record_prepaid_refund',prepaid,3,{provider:'KBZPay',amount:1,reference:'QA-WRONG-REFUND-REF'}),
 legacy('refund','record_prepaid_refund',prepaid,3,{provider:'KBZPay',amount:63000,reference:'QA-TEST-REFUND-REF'})
];
// Deliberate rejections are server-enforced, not UI labels. The wrong
// dispatch must omit the evidence attribute to exercise actual payment guard.
delete actions[8].evidence;
const expectedReject=new Map([[8,'prepaid_payment_unverified'],[9,'payment_amount_unverified'],[13,'payment_amount_unverified']]);
const configs=[['shop_delivery_config',{companies:[{id:'qa_carrier',name:'Test carrier',townDetails:[{name:'စမ်းသပ်မြို့',fee:3000,cod:true}]}]}],['shop_vip_config',{enabled:false}],['shop_member_config',{}],['foc_campaign_settings',{enabled:false}]];
const oldBody=id=>({id,status:'အော်ဒါလက်ခံရရှိ (Pending)',payment:'COD',customer:'စမ်းသပ်သူ',phone:'09000000000',address:'Test only',total:123000,items:[{id:productId,sku:'QA-LIFE-SKU',name:'Synthetic product',color:'',qty:2,price:60000}]});
export async function integrationLifecycle({db,env,actor,input,now=Date.now()}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==scope||env.STOCK_TEST_DATABASE_ID!==database||actor?.role!=='owner'||!input||typeof input!=='object'||Array.isArray(input))return reply(403,{ok:false,code:'test_owner_required'});
 try{
  const mark=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(mark.results.length!==1||mark.results[0].marker!==scope)return reply(503,{ok:false,code:'test_database_required'});
  if(input.type==='setup'&&Object.keys(input).length===1){
   const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bl_%'").all();
   if(tables.results.length){
    const r=await db.prepare('SELECT source_sha FROM bl_opening_receipt WHERE singleton=1').first();return reply(r?.source_sha==='a'.repeat(64)?409:503,{ok:false,code:r?.source_sha==='a'.repeat(64)?'already_initialized':'integration_setup_unconfirmed'});
   }
   const rows=schema.map(q=>db.prepare(q));
   rows.push(db.prepare("INSERT INTO bl_documents VALUES('product',?,0,?)").bind(productId,JSON.stringify({id:productId,sku:'QA-LIFE-SKU',name:'Synthetic product',price:60000,cost:25000})));
   rows.push(db.prepare('INSERT INTO bl_stock VALUES(?,?,0,0)').bind(productId,variantKey));
   for(const id of [oldCod,oldReturn])rows.push(db.prepare('INSERT INTO bl_orders VALUES(?,?,1)').bind(id,JSON.stringify(oldBody(id))));
   for(const [key,body] of configs)rows.push(db.prepare("INSERT INTO bl_documents VALUES('config',?,0,?)").bind(key,JSON.stringify(body)));
   const reviews=[{orderId:oldCod,disposition:'segregated_not_sellable',evidence:'synthetic excluded from opening stock'},{orderId:oldReturn,disposition:'shipped_or_removed',evidence:'synthetic sent outside inventory'}],sha='a'.repeat(64);
   rows.push(db.prepare('INSERT INTO bl_opening_stage VALUES(1,?,1,?)').bind(sha,JSON.stringify(reviews.map(x=>x.orderId))));
   rows.push(db.prepare('INSERT INTO bl_opening_receipt VALUES(1,?,?,?,?,?)').bind(sha,actor.uid,now,JSON.stringify([{productId,variantKey,qty:50}]),JSON.stringify(reviews)));
   await db.batch(rows);return reply(200,{ok:true,steps:actions.length,openingStock:50,history:2});
  }
  const opening=await db.prepare('SELECT source_sha FROM bl_opening_receipt WHERE singleton=1').first();if(opening?.source_sha!=='a'.repeat(64))return reply(503,{ok:false,code:'integration_test_required'});
  if(input.type==='step'&&Object.keys(input).length===2&&Number.isSafeInteger(input.index)&&input.index>=0&&input.index<actions.length){
   const command=actions[input.index],args={db,origin:BOUNDED_ORIGIN,mode:'isolated-test',command,now};
   const r=command.type==='checkout'?await boundedCheckout({...args,actor:{role:'shopper',scope:LEGACY_TEST_SCOPE,uid:'QA_FIXED_TEST_BUYER'}}):await boundedAdmin({...args,actor:{role:'owner',uid:actor.uid,scope:LEGACY_TEST_SCOPE}});
   const expected=expectedReject.get(input.index);
   // On replay after successful payment the deliberately rejected step may
   // now be stale by version; verify it never committed as a receipt.
   const receipt=expected?await db.prepare('SELECT id FROM bl_admin_receipts WHERE id=?').bind(command.id).first():null;
   const row=await db.prepare('SELECT qty,version FROM bl_stock WHERE product_id=? AND variant_key=?').bind(productId,variantKey).first();
   const rejectedOK=expected&&!r.ok&&!receipt&&(r.code===expected||r.code==='order_changed');
   return reply(expected?(rejectedOK?200:409):r.status,{ok:expected?Boolean(rejectedOK):r.ok,step:input.index+1,command:command.type,actualCode:r.code??null,replayed:r.replayed??false,expectedRejected:!!expected,stock:row.qty,version:row.version});
  }
  if(input.type==='result'&&Object.keys(input).length===1){
   const x=await db.prepare("SELECT (SELECT count(*) FROM bl_opening_receipt) opening,(SELECT count(*) FROM bl_orders WHERE historical=1) historical,(SELECT count(*) FROM bl_admin_receipts) adminReceipts,(SELECT count(*) FROM bl_receipts) checkoutReceipts,(SELECT count(*) FROM bl_payment_evidence) paymentEvidence,(SELECT qty FROM bl_stock WHERE product_id=?) stock").bind(productId).first();
   const raw=await db.prepare('SELECT body FROM bl_orders WHERE historical=1 ORDER BY id').all();
   const preserved=raw.results.length===2&&raw.results.every(v=>{const o=JSON.parse(v.body);return JSON.stringify(o)===JSON.stringify(oldBody(o.id));});
   const read=await boundedRead({db,actor:{role:'owner',scope:LEGACY_TEST_SCOPE,uid:actor.uid},command:{type:'orders_page',limit:10}});
   const cod=read.rows?.find(o=>o.id===oldCod),ret=read.rows?.find(o=>o.id===oldReturn),pay=read.rows?.find(o=>o.id===prepaid);
   const passed=x.opening===1&&x.historical===2&&x.adminReceipts===11&&x.checkoutReceipts===1&&x.paymentEvidence===2&&x.stock===51&&preserved&&cod?.codCollected===123000&&ret?.returnSellable===1&&ret?.returnDamaged===1&&ret?.paymentState==='not_collected_returned'&&pay?.prepaidReceived===63000&&pay?.prepaidRefunded===63000&&pay?.paymentState==='prepaid_refund_recorded';
   return reply(passed?200:409,{ok:passed,...x,preserved,settledCOD:cod?.codCollected??null,returnGood:ret?.returnSellable??null,returnDamaged:ret?.returnDamaged??null,returnPayment:ret?.paymentState??null,prepaidVerified:pay?.prepaidReceived??null,refundRecorded:pay?.prepaidRefunded??null,actualTransfer:false});
  }
  return reply(400,{ok:false,code:'invalid_test_command'});
 }catch{return reply(503,{ok:false,code:'integration_lifecycle_unconfirmed'});}
}
