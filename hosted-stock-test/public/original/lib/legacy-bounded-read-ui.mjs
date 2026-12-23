import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
// Reserved host adapter only. Never consult Firebase/localStorage for reads.
export function createLegacyBoundedReadUi({origin,send}){
 if(origin!==FENCE_TEST_ORIGIN||typeof send!=='function')return null;
 const all=async type=>{
  let after='',rows=[];const seen=new Set();
  for(let i=0;i<100;i++){
   const r=await send({type,after,limit:100});
   if(!r.ok||!Array.isArray(r.rows))return {ok:false,reason:r.code??'read_unconfirmed'};
   for(const row of r.rows){if(!row?.id||seen.has(row.id))return {ok:false,reason:'duplicate_read_row'};seen.add(row.id);rows.push(row);}
   if(r.next===null)return {ok:true,rows};
   if(typeof r.next!=='string'||r.next<=after)return {ok:false,reason:'invalid_read_cursor'};after=r.next;
  }return {ok:false,reason:'page_limit'};
 };
 const loadCatalog=({admin=false}={})=>all(admin?'admin_catalog_page':'catalog_page');
 const loadOrders=()=>all('orders_page');
 const loadSupplierValuation=()=>send({type:'supplier_valuation'});
 const loadLogistics=()=>send({type:'logistics_view'});
 const loadPromoPolicy=()=>send({type:'promo_policy_view'});
 const savePromoPolicy=c=>send(c);
 const checkCoupon=code=>send({type:'coupon_eligibility',code});
 const loadCustomerRecords=()=>send({type:'customer_records'});
 const loadCustomerRecord=phone=>send({type:'customer_record_view',phone});
 const saveCustomerRecord=command=>send(command);
 const saveLogistics=command=>send(command);
 const loadMemberSelf=async(code)=>{const r=await send({type:'member_self',...(code?{code}:{})});return r.ok&&r.member?{ok:true,member:r.member}:{ok:false,reason:r.code??'member_identity_required'};};
 const loadAdminMembers=async()=>{let after='',rows=[],seen=new Set();for(let i=0;i<100;i++){const r=await send({type:'admin_members_page',after,limit:100});if(!r.ok||!Array.isArray(r.rows))return {ok:false,reason:r.code??'read_unconfirmed'};for(const m of r.rows){if(!m.code||seen.has(m.code))return {ok:false,reason:'duplicate_member_row'};seen.add(m.code);rows.push(m);}if(r.next===null)return {ok:true,rows};if(typeof r.next!=='string'||r.next<=after)return {ok:false,reason:'invalid_read_cursor'};after=r.next;}return {ok:false,reason:'page_limit'};};
 const snapshot=v=>({val:()=>v,exists:()=>v!==null});
 const denied=async()=>{throw Error('legacy_writer_fenced');};
 function ref(path){
  const key=String(path??'').replace(/^\/+|\/+$/g,'');
  const read=async()=>{
   if(key==='shop_products'||key==='products'){const r=await loadCatalog();return snapshot(r.ok?r.rows:null);}
   if(key==='shop_orders'||key==='orders'){const r=await loadOrders();return snapshot(r.ok?r.rows:null);}
   if(['shop_delivery_config','shop_stock_config','shop_categories','shop_station_types','shop_delivery_stations','shop_min_order_presets','shop_vip_config','shop_member_config','foc_campaign_settings'].includes(key)){const r=await send({type:'config_view',key});return snapshot(r.ok?r.data:null);}
   // Unknown ancillary data is not silently read from production.
   return snapshot(null);
  };
  return {once:async(_event,cb)=>{const s=await read();cb?.(s);return s;},on:(_event,cb)=>{read().then(cb).catch(()=>{});return cb;},off:()=>{},child:s=>ref(key+'/'+s),set:denied,update:denied,push:denied,remove:denied,transaction:denied,orderByChild:()=>ref(key),equalTo:()=>ref(key),limitToLast:()=>ref(key)};
 }
 return Object.freeze({loadCatalog,loadOrders,loadSupplierValuation,loadLogistics,saveLogistics,loadPromoPolicy,savePromoPolicy,checkCoupon,loadCustomerRecords,loadCustomerRecord,saveCustomerRecord,loadMemberSelf,loadAdminMembers,ref});
}
