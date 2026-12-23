import {publicGiftPolicy} from './promo-policy.mjs';
import {logisticsKeys,logisticsView} from './logistics-policy.mjs';
import {readSupplierValuation} from './supplier-valuation.mjs';
import {projectLegacyOrder} from './bounded-legacy-orders.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
const publicFields=['id','sku','name','name_en','price','originalPrice','category','categories','isPromo','isNonCod','discountReason','description','desc','image','images','video','videos','length','width','girth','weight','youtube','facebook','telegram','tiktok','colors'];
const fail=(status,code)=>({ok:false,status,code});
export async function boundedRead({db,actor,command:c}){
 if(actor?.scope!==LEGACY_TEST_SCOPE||!['shopper','owner'].includes(actor.role)||!c)return fail(403,'read_not_authorized');
 if(c.type==='supplier_valuation'){
  if(actor.role!=='owner'||Object.keys(c).length!==1)return fail(403,'owner_required');
  try{return {ok:true,status:200,report:await readSupplierValuation(db)};}catch{return fail(409,'supplier_valuation_review_required');}
 }
 if(c.type==='member_self'){
  const memberCode=actor.memberCode;
  if(actor.role!=='shopper'||actor.memberOwnershipVerified!==true||typeof memberCode!=='string'||!/^[A-Za-z0-9_-]{1,120}$/.test(memberCode)||['constructor','prototype','__proto__'].includes(memberCode)||Object.keys(c).some(k=>k!=='type'&&k!=='code')||(c.code!==undefined&&c.code!==memberCode))return fail(403,'member_identity_required');
  try{
   const row=await db.prepare("SELECT body FROM bo_documents WHERE kind='member' AND key=?").bind(memberCode).first();
   if(!row)return fail(404,'member_not_found');const m=JSON.parse(row.body);
   const fields=['name','walletCredit','points','orderCount','totalSpent','manualTier','createdAt','updatedAt','spinTokens','freeDeliveryVouchers','doublePointsActive','consumablePurchases'];
   const member=Object.fromEntries(Object.entries(m).filter(([k])=>fields.includes(k)));
   const cfg=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key='shop_member_config'").first();
   const vip=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key='shop_vip_config'").first();
   const p=cfg?JSON.parse(cfg.body):{},enabled=vip&&JSON.parse(vip.body).enabled===true;
   const tier=m.manualTier==='Platinum'||(p.platinumTarget>0&&m.totalSpent>=p.platinumTarget)||(p.platinumOrders>0&&m.orderCount>=p.platinumOrders)?'Platinum':m.manualTier==='Gold'||(p.goldTarget>0&&m.totalSpent>=p.goldTarget)||(p.goldOrders>0&&m.orderCount>=p.goldOrders)?'Gold':'Silver';
   const phone=typeof m.phone==='string'?m.phone.replace(/\D/g,''):'';
   return {ok:true,status:200,member:{...member,code:memberCode,phoneVerified:true,hasBoundPhone:!!phone,phoneMasked:phone?'••••'+phone.slice(-4):'',tier,discountPct:enabled&&Number.isFinite(p[tier.toLowerCase()+'Pct'])?p[tier.toLowerCase()+'Pct']:0,freeDelivery:enabled&&p[tier.toLowerCase()+'FreeDeli']===true}};
  }catch{return fail(503,'member_read_unconfirmed');}
 }
 if(c.type==='admin_members_page'){
  if(actor.role!=='owner'||Object.keys(c).some(k=>!['type','after','limit'].includes(k)))return fail(403,'owner_required');
  const after=c.after??'',limit=c.limit??100;if(typeof after!=='string'||after.length>120||!Number.isInteger(limit)||limit<1||limit>100)return fail(400,'invalid_page');
  try{
   const r=await db.prepare("SELECT key,body FROM bo_documents WHERE kind='member' AND key>? ORDER BY key LIMIT ?").bind(after,limit+1).all(),page=r.results.slice(0,limit);
   const fields=['name','phone','walletCredit','points','orderCount','totalSpent','manualTier','createdAt','updatedAt','spinTokens','freeDeliveryVouchers','doublePointsActive','consumablePurchases'];
   return {ok:true,status:200,rows:page.map(x=>({code:x.key,...Object.fromEntries(Object.entries(JSON.parse(x.body)).filter(([k])=>fields.includes(k)))})),next:r.results.length>limit?page.at(-1).key:null};
  }catch{return fail(503,'member_read_unconfirmed');}
 }
 if(c.type==='config_view'){
  if(Object.keys(c).length===2&&c.key==='foc_campaign_settings'){try{return {ok:true,status:200,data:await publicGiftPolicy(db)};}catch{return fail(503,'gift_policy_unconfirmed');}}
  if(Object.keys(c).length===2&&logisticsKeys.includes(c.key)){try{const {policy}=await logisticsView(db);return {ok:true,status:200,data:policy[c.key].rows??policy[c.key]};}catch{return fail(503,'logistics_read_unconfirmed');}}
  if(Object.keys(c).length!==2||!['shop_delivery_config','shop_vip_config','shop_member_config','foc_campaign_settings'].includes(c.key))return fail(403,'config_not_authorized');
  const row=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key=?").bind(c.key).first();
  if(!row)return fail(404,'config_not_found');
  const body=JSON.parse(row.body);
  // Explicit allow lists: shopper settings only, never members, coupon records,
  // addresses, staff permissions, admin PIN, bot credentials or hidden data.
  const fields={shop_delivery_config:['companies','homeFee','homeDaysDefault','homeTownships','busFee','busDaysDefault','busTownships'],shop_vip_config:['enabled'],shop_member_config:['silverPct','goldPct','platinumPct','silverFreeDeli','goldFreeDeli','platinumFreeDeli','silverTarget','silverOrders','goldTarget','goldOrders','platinumTarget','platinumOrders','pointRedeemKs','pointsPerKs'],foc_campaign_settings:['enabled','mode','minSpend','tier2MinSpend','minAmount','tier2Amount','title','allowWithPromo']};
  const data=Object.fromEntries(Object.entries(body).filter(([key])=>fields[c.key].includes(key)));
  if(c.key==='shop_delivery_config'&&Array.isArray(data.companies))data.companies=data.companies.map(x=>{const c=Object.fromEntries(Object.entries(x).filter(([key])=>['id','name','fee','days','isCod','townships','townDetails'].includes(key)));if(Array.isArray(c.townDetails))c.townDetails=c.townDetails.map(t=>Object.fromEntries(Object.entries(t).filter(([k])=>['name','fee','cod','duration'].includes(k))));return c;});
  return {ok:true,status:200,data};
 }
 if(Object.keys(c).some(k=>!['type','after','limit'].includes(k)))return fail(403,'read_not_authorized');
 const after=c.after??'',limit=c.limit??100;if(typeof after!=='string'||after.length>120||!Number.isInteger(limit)||limit<1||limit>100)return fail(400,'invalid_page');
 try{
  if(c.type==='orders_page'){
   if(actor.role!=='owner')return fail(403,'owner_required');
   const r=await db.prepare('SELECT id,body,historical FROM bo_orders WHERE id>? ORDER BY id LIMIT ?').bind(after,limit+1).all();
   const page=r.results.slice(0,limit);let overlays=new Map();
   const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_legacy_state'").first();
   if(schema&&page.length){const states=await db.prepare('SELECT id,state FROM bo_legacy_state WHERE id IN(SELECT value FROM json_each(?))').bind(JSON.stringify(page.map(x=>x.id))).all();overlays=new Map(states.results.map(x=>[x.id,JSON.parse(x.state)]));}
   const rows=page.map(x=>{const body=JSON.parse(x.body),state=overlays.get(x.id),view=projectLegacyOrder(body,state);
    // No overlay means the owner has not classified a historical Pending.
    // Preserve its exact legacy status and mark review separately for reporting.
    return x.historical===1?{...view,historicalRecord:true,legacyReviewPending:!state&&(!/cod settled|ငွေစာရင်းရှင်းပြီး|returned|cancelled|ပစ္စည်းငြင်းပယ်/iu.test(String(body.status??'')))}:view;});return {ok:true,status:200,rows,next:r.results.length>limit?page.at(-1).id:null};
  }
  if(!['catalog_page','admin_catalog_page'].includes(c.type))return fail(400,'invalid_read');
  if(c.type==='admin_catalog_page'&&actor.role!=='owner')return fail(403,'owner_required');
  const owner=c.type==='admin_catalog_page';
  const list=await db.prepare("SELECT key,body FROM bo_documents WHERE kind='product' AND key>? "+(owner?"":"AND coalesce(json_extract(body,'$.isHidden'),0)=0 AND coalesce(json_extract(body,'$.stockArchived'),0)=0 ")+"ORDER BY key LIMIT ?").bind(after,limit+1).all();
  const page=list.results.slice(0,limit),ids=page.map(x=>x.key);
  const s=await db.prepare('SELECT product_id,variant_key,qty FROM bo_stock WHERE product_id IN(SELECT value FROM json_each(?)) ORDER BY product_id,variant_key').bind(JSON.stringify(ids)).all();
  const rows=[];
  for(const d of page){
   const p=JSON.parse(d.body),lines=s.results.filter(l=>l.product_id===d.key);if(p.id!==d.key||!lines.length)return fail(409,'catalog_mapping_required');
   const variants=lines[0].variant_key!==''?lines.map(l=>({color:l.variant_key,qty:l.qty})):[];
   const base=owner?p:Object.fromEntries(Object.entries(p).filter(([k])=>publicFields.includes(k)));
   rows.push({...base,stock:lines.reduce((sum,l)=>sum+l.qty,0),...(variants.length?{colors:variants.map(v=>v.color),colorVariants:variants}:{colors:[],colorVariants:[]})});
  }
  return {ok:true,status:200,rows,next:list.results.length>limit?page.at(-1).key:null};
 }catch{return fail(503,'read_not_confirmed');}
}
