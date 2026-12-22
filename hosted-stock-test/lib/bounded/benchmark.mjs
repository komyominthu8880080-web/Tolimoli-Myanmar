import schema from './schema.mjs';
import {boundedCheckout,BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const scope='tolimoli-stock-test-20261222-dedicated-v1',prefix='QA-BOUNDED-BENCH-',reply=(status,body)=>({status,body});
const configs=[
 ['shop_delivery_config',{companies:[{id:'qa_carrier',name:'Test carrier',townDetails:[{name:'စမ်းသပ်မြို့',fee:3000,cod:true}]}]}],
 ['shop_vip_config',{enabled:false}],['shop_member_config',{}],['foc_campaign_settings',{enabled:false}]
];
export async function benchmark({db,env,actor,input,now=Date.now()}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==scope||env.STOCK_TEST_DATABASE_ID!=='f2613dde-8420-423c-afdb-843c2016b5fa'||actor.role!=='owner'||!input||typeof input!=='object'||Array.isArray(input))return reply(403,{ok:false,code:'test_owner_required'});
 try{
  const s=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(s.results.length!==1||s.results[0].marker!==scope)return reply(503,{ok:false,code:'test_database_required'});
  if(input.type==='setup'&&Object.keys(input).length===1){
   const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bc_%'").all();
   if(tables.results.length)return reply(409,{ok:false,code:'already_initialized'});
   const stmts=schema.map(sql=>db.prepare(sql));
   stmts.push(db.prepare("WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<334) INSERT INTO bc_documents(kind,key,version,body) SELECT 'product','QA_P'||i,0,json_object('id','QA_P'||i,'sku','QA_SKU'||i,'name','Synthetic product '||i,'price',60000,'description',replace(printf('%3700s',''),' ','x')) FROM seq"));
   stmts.push(db.prepare("WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<334) INSERT INTO bc_stock SELECT 'QA_P'||i,'',50,0 FROM seq"));
   stmts.push(db.prepare("WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<356) INSERT INTO bc_orders SELECT 'QA_HIST_'||i,json_object('id','QA_HIST_'||i,'status','Returned','total',1000,'description',replace(printf('%300s',''),' ','x')),1 FROM seq"));
   for(const [key,body] of configs)stmts.push(db.prepare("INSERT INTO bc_documents VALUES('config',?,0,?)").bind(key,JSON.stringify(body)));
   await db.batch(stmts);return reply(200,{ok:true,seeded:335,history:357});
  }
  if(input.type==='run'&&Object.keys(input).length===2&&Number.isSafeInteger(input.index)&&input.index>=0&&input.index<12){
   const index=input.index;
   const command={type:'checkout',id:prefix+index,cart:[{id:'QA_P0',color:'',qty:1}],pricing:{shipping:{carrierId:'qa_carrier',township:'စမ်းသပ်မြို့'},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},expectedTotal:63000};
   const r=await boundedCheckout({db,origin:BOUNDED_ORIGIN,mode:'isolated-test',actor:{role:'shopper',scope:LEGACY_TEST_SCOPE,uid:'QA_BENCH_BUYER_'+index},command,now});
   return reply(r.status,r);
  }
  if(input.type==='result'&&Object.keys(input).length===1){
   const r=await db.prepare("SELECT (SELECT count(*) FROM bc_receipts WHERE id LIKE 'QA-BOUNDED-BENCH-%') receipts,(SELECT count(*) FROM bc_orders WHERE historical=0 AND id LIKE 'QA-BOUNDED-BENCH-%') orders,(SELECT count(*) FROM bc_orders WHERE historical=1) history,(SELECT qty FROM bc_stock WHERE product_id='QA_P0' AND variant_key='') stock,(SELECT count(*) FROM bc_movements WHERE receipt_id LIKE 'QA-BOUNDED-BENCH-%') movements").first();
   return reply(200,{ok:true,...r,passed:r.receipts===12&&r.orders===12&&r.history===357&&r.stock===38&&r.movements===12});
  }
  return reply(400,{ok:false,code:'invalid_test_command'});
 }catch{return reply(503,{ok:false,code:'bounded_test_unconfirmed'});}
}
