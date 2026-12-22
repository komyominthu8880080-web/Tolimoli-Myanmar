import schema from './schema.mjs';
import {boundedTestApi} from './bounded-test-api.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
import {encode64} from './bounded-private-media.mjs';
const marker='tolimoli-stock-test-20261222-dedicated-v1',database='f2613dde-8420-423c-afdb-843c2016b5fa',snapshot='c'.repeat(64);
const json=(status,body)=>Response.json(body,{status});
export async function originalCommand({request,env,db,actor,now}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==marker||env.STOCK_TEST_DATABASE_ID!==database||env.FIREBASE_DB_URL||env.FIREBASE_DB_SECRET||!['owner','shopper'].includes(actor.role))return json(403,{ok:false,code:'isolated_original_required'});
 try{
  const markers=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(markers.results.length!==1||markers.results[0].marker!==marker)return json(503,{ok:false,code:'wrong_test_database'});
  const url=new URL(request.url);
  if(url.pathname==='/qa-original-setup'){
   if(actor.role!=='owner'||request.headers.get('content-type')!=='application/json')return json(403,{ok:false,code:'owner_required'});
   const input=await request.text();if(input!=='{"type":"setup"}')return json(400,{ok:false,code:'invalid_setup'});
   const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bo_%'").all();
   if(existing.results.length){const o=await db.prepare('SELECT source_sha FROM bo_opening_receipt').first();return json(o?.source_sha===snapshot?200:503,{ok:o?.source_sha===snapshot,alreadyInitialized:true});}
   const rows=schema.map(q=>db.prepare(q));
   const product={id:'QA_ORIGINAL_PRODUCT',sku:'QA-ORIGINAL',name:'စမ်းသပ်ပစ္စည်း (TEST ONLY)',category:'ချောဆီ',price:60000,cost:25000,description:'Synthetic only. Do not purchase or ship.',image:'/original/logo.webp'};
   const documents=[['product',product.id,product],['member','QA_ORIGINAL_MEMBER',{code:'QA_ORIGINAL_MEMBER',name:'Synthetic Member',phone:'09000000000',walletCredit:2000,points:300,orderCount:5,totalSpent:250000,manualTier:'Gold'}],['config','shop_delivery_config',{companies:[{id:'qa_deli',name:'QA delivery',townDetails:[{name:'ရန်ကုန်',fee:3000,cod:true}]}]}],['config','shop_vip_config',{enabled:true}],['config','shop_member_config',{silverPct:2,goldPct:3,platinumPct:5,silverFreeDeli:false,goldFreeDeli:false,platinumFreeDeli:true,goldTarget:250000,goldOrders:5,platinumTarget:500000,platinumOrders:10,pointRedeemKs:10}],['config','foc_campaign_settings',{enabled:false,mode:'choice',minSpend:50000,tier2MinSpend:0}],['coupon','QA_ORIGINAL_COUPON',{code:'QA_ORIGINAL_COUPON',category:'discount',type:'fixed',val:1000,used:0,limit:10}]];
   for(const [kind,key,body] of documents)rows.push(db.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').bind(kind,key,JSON.stringify(body)));
   const id='QA-ORIGINAL-HISTORICAL';rows.push(db.prepare('INSERT INTO bo_orders VALUES(?,?,1)').bind(id,JSON.stringify({id,status:'အော်ဒါလက်ခံရရှိ (Pending)',payment:'COD',total:63000,customerName:'Synthetic only',phone:'09000000000',address:'Test only',items:[{id:product.id,qty:1,sku:product.sku,price:60000,color:''}]})));
   rows.push(db.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').bind(product.id,''),db.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').bind(snapshot,JSON.stringify([id])),db.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').bind(snapshot,actor.uid,now,JSON.stringify([{productId:product.id,variantKey:'',qty:20}]),JSON.stringify([{orderId:id,disposition:'deferred_pending',evidence:'Synthetic only'}])));
   await db.batch(rows);return json(200,{ok:true,syntheticOnly:true});
  }
  if(url.pathname==='/qa-original-role'){
   const o=await db.prepare('SELECT source_sha FROM bo_opening_receipt').first().catch(()=>null);return json(200,{ok:true,role:actor.role,initialized:o?.source_sha===snapshot});
  }
  const opening=await db.prepare('SELECT source_sha FROM bo_opening_receipt').first();if(opening?.source_sha!==snapshot)return json(503,{ok:false,code:'original_setup_required'});
  // Deliberately tiny private D1 fixture adapter, NOT a production media store.
  const store={async put(k,b){if(b.length>48000)throw Error('qa_fixture_size_limit');const data=encode64(b);await db.prepare('INSERT INTO bo_test_private_objects VALUES(?,?) ON CONFLICT(key) DO NOTHING').bind(k,data).run();const r=await db.prepare('SELECT data FROM bo_test_private_objects WHERE key=?').bind(k).first();if(r?.data!==data)throw Error('media_object_mismatch');},async get(k){const r=await db.prepare('SELECT data FROM bo_test_private_objects WHERE key=?').bind(k).first();return r?Uint8Array.from(atob(r.data),x=>x.charCodeAt(0)):null;}};
  const headers=new Headers(request.headers);headers.set('Origin',FENCE_TEST_ORIGIN);
  const internal=new Request(FENCE_TEST_ORIGIN+'/api/stock-v2-command',{method:'POST',headers,body:request.body,duplex:'half'});
  return boundedTestApi({request:internal,env:{APP_ENV:'test',TLM_STOCK_FENCE_MODE:'legacy-fence-rehearsal'},binding:{mode:'isolated-test',db,privateMedia:store,verifyTestActor:async()=>({...actor,scope:LEGACY_TEST_SCOPE,...(actor.role==='shopper'?{memberCode:'QA_ORIGINAL_MEMBER',memberOwnershipVerified:true}:{})})},now});
 }catch{return json(503,{ok:false,code:'original_test_unconfirmed'});}
}
