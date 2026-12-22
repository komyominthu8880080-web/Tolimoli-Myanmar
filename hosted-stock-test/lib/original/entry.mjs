import {hostedMemberBinding} from './hosted-member-invite.mjs';
import schema from './schema.mjs';
import {boundedTestApi} from './bounded-test-api.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
import {createFreeD1PrivateMedia} from './free-d1-private-media.mjs';
const mediaDatabase='4d6c6aa4-6448-4239-9eb4-4af301e09fcd';
const marker='tolimoli-stock-test-20261222-dedicated-v1',database='f2613dde-8420-423c-afdb-843c2016b5fa',snapshot='c'.repeat(64);
const json=(status,body)=>Response.json(body,{status});
export async function originalCommand({request,env,db,actor,now}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==marker||env.STOCK_TEST_DATABASE_ID!==database||env.FIREBASE_DB_URL||env.FIREBASE_DB_SECRET||!['owner','shopper'].includes(actor.role))return json(403,{ok:false,code:'isolated_original_required'});
 try{
  const markers=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(markers.results.length!==1||markers.results[0].marker!==marker)return json(503,{ok:false,code:'wrong_test_database'});
  const url=new URL(request.url);
  const privateStore=async()=>env.STOCK_TEST_MEDIA_DATABASE_ID===mediaDatabase?await createFreeD1PrivateMedia({db:env.TLM_FREE_MEDIA_QA_DB,businessDb:db,clock:()=>now}).catch(()=>null):null;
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
   const o=await db.prepare('SELECT source_sha FROM bo_opening_receipt').first().catch(()=>null);return json(200,{ok:true,role:actor.role,initialized:o?.source_sha===snapshot,mediaReady:!!await privateStore()});
  }
  const opening=await db.prepare('SELECT source_sha FROM bo_opening_receipt').first();if(opening?.source_sha!==snapshot)return json(503,{ok:false,code:'original_setup_required'});
  // New writes always use the separate, quota-limited Free D1 binding.
  // Preserve only already-committed old synthetic media by read fallback.
  // Missing/incorrect media binding cannot write to the order database and
  // does not close text chat or checkout.
  const target=await privateStore();
  const store={maxBytesByMime:target?.maxBytesByMime,async put(k,b){if(!target)throw Error('free_media_write_unconfirmed');return target.put(k,b);},async get(k){if(target){const b=await target.get(k);if(b)return b;}const r=await db.prepare('SELECT data FROM bo_test_private_objects WHERE key=?').bind(k).first();return r?Uint8Array.from(atob(r.data),x=>x.charCodeAt(0)):null;}};
  const memberBinding=actor.uid===env.STOCK_TEST_SHOPPER_UID?await hostedMemberBinding(db,actor):{};
  const headers=new Headers(request.headers);headers.set('Origin',FENCE_TEST_ORIGIN);
  const internal=new Request(FENCE_TEST_ORIGIN+'/api/stock-v2-command',{method:'POST',headers,body:request.body,duplex:'half'});
  return boundedTestApi({request:internal,env:{APP_ENV:'test',TLM_STOCK_FENCE_MODE:'legacy-fence-rehearsal'},binding:{mode:'isolated-test',db,privateMedia:store,verifyTestActor:async()=>({...actor,scope:LEGACY_TEST_SCOPE,...memberBinding})},now});
 }catch{return json(503,{ok:false,code:'original_test_unconfirmed'});}
}
