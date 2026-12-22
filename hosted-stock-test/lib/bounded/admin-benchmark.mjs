import schema from './admin-schema.mjs';
import {boundedAdmin} from './bounded-admin.mjs';
import {boundedCheckout,BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const scope='tolimoli-stock-test-20261222-dedicated-v1',reply=(status,body)=>({status,body});
const productId='QA_P1',variantKey='',prefix='QA-BOUNDED-ADMIN-',orderId=prefix+'ORDER',pendingId=prefix+'PENDING';
const checkout=(id,qty)=>({type:'checkout',id,cart:[{id:productId,color:'',qty}],expectedTotal:qty*60000+3000,pricing:{shipping:{carrierId:'qa_carrier',township:'စမ်းသပ်မြို့'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null}});
const actions=[
 {id:prefix+'IN',type:'adjust',productId,variantKey,delta:5,expectedVersion:0,reason:'supplier test'},
 {id:prefix+'DAMAGE',type:'adjust',productId,variantKey,delta:-2,expectedVersion:1,reason:'damage test'},
 checkout(orderId,3),
 {id:prefix+'PACK',type:'pack',orderId,expectedVersion:0},
 {id:prefix+'DISPATCH',type:'dispatch',orderId,expectedVersion:1},
 {id:prefix+'DELIVER',type:'order_status',orderId,expectedVersion:2,status:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',details:{}},
 {id:prefix+'SETTLE',type:'settle_cod',orderId,expectedVersion:3,receivedAmount:183000},
 {id:prefix+'RETURN',type:'return_intake',orderId,expectedVersion:4,rows:[{productId,variantKey,sellable:1,damaged:1}]},
 {id:prefix+'COUNT-ZERO',type:'count',rows:[{productId,variantKey,counted:0,expectedVersion:4}]},
 {id:prefix+'COUNT-BASE',type:'count',rows:[{productId,variantKey,counted:50,expectedVersion:5}]},
 checkout(pendingId,1),
 {id:prefix+'CANCEL',type:'cancel',orderId:pendingId,expectedVersion:0}
];
export async function adminBenchmark({db,env,actor,input,now=Date.now()}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==scope||env.STOCK_TEST_DATABASE_ID!=='f2613dde-8420-423c-afdb-843c2016b5fa'||actor.role!=='owner'||!input||typeof input!=='object'||Array.isArray(input))return reply(403,{ok:false,code:'test_owner_required'});
 try{
  const s=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(s.results.length!==1||s.results[0].marker!==scope)return reply(503,{ok:false,code:'test_database_required'});
  const b=await db.prepare('SELECT marker FROM bc_scope LIMIT 2').all();if(b.results.length!==1||b.results[0].marker!=='tolimoli-bounded-checkout-test-v1')return reply(503,{ok:false,code:'bounded_test_required'});
  if(input.type==='setup'&&Object.keys(input).length===1){
   const prior=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bc_admin_receipts'").first();
   if(prior)return reply(409,{ok:false,code:'already_initialized'});
   const counts=await db.prepare("SELECT (SELECT count(*) FROM bc_receipts WHERE id LIKE 'QA-BOUNDED-BENCH-%') bench,(SELECT count(*) FROM bc_orders WHERE historical=0) active,(SELECT qty FROM bc_stock WHERE product_id='QA_P1' AND variant_key='') stock").first();
   if(counts.bench!==12||counts.active!==12||counts.stock!==50)return reply(409,{ok:false,code:'unexpected_benchmark_state'});
   await db.batch(schema.map(q=>db.prepare(q)));return reply(200,{ok:true,steps:actions.length});
  }
  if(input.type==='step'&&Object.keys(input).length===2&&Number.isInteger(input.index)&&input.index>=0&&input.index<actions.length){
   const command=actions[input.index],args={db,origin:BOUNDED_ORIGIN,mode:'isolated-test',command,now},r=command.type==='checkout'?
   await boundedCheckout({...args,actor:{scope:LEGACY_TEST_SCOPE,role:'shopper',uid:'QA_ADMIN_BENCH_BUYER'}}):
   await boundedAdmin({...args,actor:{scope:LEGACY_TEST_SCOPE,role:'owner',uid:actor.uid}});
   const row=await db.prepare("SELECT qty,version FROM bc_stock WHERE product_id='QA_P1' AND variant_key=''").first();
   return reply(r.status,{ok:r.ok,code:r.code??null,replayed:r.replayed??false,step:input.index+1,stock:row.qty,version:row.version});
  }
  if(input.type==='result'&&Object.keys(input).length===1){
   const r=await db.prepare("SELECT (SELECT count(*) FROM bc_admin_receipts WHERE id LIKE 'QA-BOUNDED-ADMIN-%') adminReceipts,(SELECT count(*) FROM bc_receipts WHERE id LIKE 'QA-BOUNDED-ADMIN-%') checkouts,(SELECT count(*) FROM bc_admin_movements WHERE receipt_id LIKE 'QA-BOUNDED-ADMIN-%') adminMovements,(SELECT qty FROM bc_stock WHERE product_id='QA_P1' AND variant_key='') stock,(SELECT status FROM bc_order_state WHERE id='QA-BOUNDED-ADMIN-ORDER') settled,(SELECT status FROM bc_order_state WHERE id='QA-BOUNDED-ADMIN-PENDING') cancelled,(SELECT received FROM bc_order_state WHERE id='QA-BOUNDED-ADMIN-ORDER') received,(SELECT count(*) FROM bc_orders WHERE historical=1) history,(SELECT qty FROM bc_stock WHERE product_id='QA_P0' AND variant_key='') benchmarkStock").first();
   const received=JSON.parse(r.received||'[]');
   return reply(200,{ok:true,...r,received,passed:r.adminReceipts===10&&r.checkouts===2&&r.adminMovements===6&&r.stock===50&&r.settled==='settled'&&r.cancelled==='cancelled'&&received.length===1&&received[0].sellable===1&&received[0].damaged===1&&r.history===357&&r.benchmarkStock===38});
  }
  return reply(400,{ok:false,code:'invalid_test_command'});
 }catch{return reply(503,{ok:false,code:'bounded_admin_unconfirmed'});}
}
