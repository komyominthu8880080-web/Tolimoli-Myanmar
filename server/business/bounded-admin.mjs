import {publicImage,productImages,categoryContains,validShareKey} from '../../client/catalog-share.mjs';
import {reallocationTarget,reviewReallocation,planReallocation,verifyReallocationReceipt,reallocationEvents,reallocationNamespace} from './variant-stock-reallocation.mjs';
import {historyTarget,reviewHistoryTopology,planHistoryTopology,verifyHistoryTopologyReceipt} from './variant-topology-history.mjs';
import {generalTarget,reviewGeneralTopology,planGeneralTopology,verifyGeneralTopologyReceipt} from './variant-topology-general.mjs';
import {reviewVariantTopology,installVariantTopology,planVariantTopology,variantTopologyTarget,verifyVariantTopologyReceipt,variantTopologyErrorCodes} from './variant-topology.mjs';
import {dashboardSummary} from './dashboard-summary.mjs';
import {canonicalOrderId,validTrackingNumber,readOrderPresentation,readOrderPresentations,defaultOrderPresentation,orderPresentationSchemaReady,orderPresentationSchemaFenceSQL,orderPresentationSchemaFenceParams,verifyTrackingReceipt} from './order-presentation.mjs';
import {buildLegacyAction,legacyOrderView} from './bounded-legacy-orders.mjs';
import {isPrepaidOnly} from './payment-policy.mjs';
import {readSecondaryPhone,setSecondaryPhone,exposeSecondaryPhone,validSecondaryPhone} from './order-secondary-phone.mjs';
import {validatedPriceFilters,validatedArticle,validatedArticleCollection,articleFields,validatedBanners,bannerFields,publicStationAddress} from './storefront-read.mjs';
// Row-scoped Admin writer for the isolated bounded D1 candidate. Only the
// server constructs the guarded plan; clients never submit plan/SQL fields.
import {BUSINESS_ORIGIN,assertActor,releaseActive} from './release-gate.mjs';
import {emergencyCheckoutControl,emergencyCheckoutStatus} from './checkout-emergency.mjs';
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const money=x=>Number.isSafeInteger(x)&&x>=0;
const qty=x=>money(x)&&x<=1000000;
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(o,k)=>obj(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const norm=x=>typeof x==='string'&&x.length<=120?x.normalize('NFC'):null;
const require=(t,c)=>{if(!t)throw Error(c);};
const no=(status,code)=>({ok:false,status,code});
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const vipFields=['silverPct','goldPct','platinumPct','silverFreeDeli','goldFreeDeli','platinumFreeDeli','goldTarget','goldOrders','platinumTarget','platinumOrders','pointRedeemKs'];
const validVip=(v,enabled=true)=>obj(v)&&vipFields.every(k=>k.endsWith('Pct')?typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=0&&v[k]<=100:k.endsWith('FreeDeli')?typeof v[k]==='boolean':money(v[k])&&v[k]<=100000000&&(k!=='pointRedeemKs'||!enabled||v[k]>0));
// Existing migrated category configuration is a numeric-key list. Refuse
// unsupported shapes rather than losing metadata or deleting categories.
const categoryList=v=>{if(!obj(v)||Object.keys(v).some(k=>!/^\d+$/.test(k)))return null;const a=Object.values(v);return a.length<=100&&a.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=120)&&new Set(a).size===a.length?a:null;};
const couponCode=x=>typeof x==='string'&&/^[A-Z0-9_-]{1,48}$/.test(x);
const validExpiry=x=>x===''||typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const couponUsage=p=>{const u=p.used??p.usedCount;return money(u)&&(p.used===undefined||p.usedCount===undefined||p.used===p.usedCount)?u:null;};
const fields=['sku','name','name_en','description','desc','price','cost','originalPrice','category','categories','suppliers','images','image','youtube','facebook','telegram','tiktok','isHidden','isNonCod','isPromo','discountReason','weight','expiryDate','length','width','girth','video','videos','videoOrientation','sharePreviewImage','categoryCoverFor'];
const safeProductLink=v=>{if(v==='')return true;if(typeof v!=='string'||v.length>2000||/[<>\s"']/u.test(v))return false;try{const u=new URL(v);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}};
function validateFields(x){
 require(obj(x)&&Object.keys(x).length>0&&Object.keys(x).every(k=>fields.includes(k)),'invalid_metadata');
 for(const [k,v] of Object.entries(x)){
  if(['price','cost','originalPrice'].includes(k))require(money(v)||(k==='originalPrice'&&v===''),'invalid_metadata');
  else if(k==='sharePreviewImage')require(v===''||!!publicImage(v),'invalid_media_url');
  else if(k==='categoryCoverFor')require(Array.isArray(v)&&v.length<=20&&v.every(validShareKey)&&new Set(v).size===v.length&&!v.includes('All'),'invalid_metadata');
  else if(k==='videoOrientation')require(['16:9','9:16'].includes(v),'invalid_metadata');
  else if(['isHidden','isNonCod','isPromo'].includes(k))require(typeof v==='boolean','invalid_metadata');
  else if(['images','videos'].includes(k))require(Array.isArray(v)&&v.length<=50&&v.every(x=>x!==''&&safeProductLink(x)),'invalid_media_url');
  else if(['image','video','youtube','facebook','telegram','tiktok'].includes(k))require(safeProductLink(v),'invalid_media_url');
  else if(['categories','suppliers'].includes(k))require(Array.isArray(v)&&v.length<=50&&v.every(s=>typeof s==='string'&&s.length<=2000),'invalid_metadata');
  else require(typeof v==='string'&&v.length<=5000&&(k!=='name'||v.trim()),'invalid_metadata');
 }
}
function validateShareSelection(p,fields,now){
 const q={...p,isNonCod:isPrepaidOnly(p),categories:Array.isArray(p.categories)?p.categories:[]};
 if(Object.hasOwn(fields,'sharePreviewImage')&&fields.sharePreviewImage)require(productImages(p).includes(publicImage(fields.sharePreviewImage)),'invalid_media_url');
 if(Object.hasOwn(fields,'categoryCoverFor')){
  require(fields.categoryCoverFor.every(n=>categoryContains(q,n)),'invalid_metadata');
  p.categoryCoverUpdatedAt=now;
 }
}
async function build(db,c,now){
 const plan={stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[]},result={id:c.id};
 const rows=new Map(),docMap=new Map();
 async function doc(kind,key){
  require(sid(key),'invalid_key');const idx=kind+'/'+key;if(docMap.has(idx))return docMap.get(idx);
  const d=await db.prepare('SELECT version,body FROM bo_documents WHERE kind=? AND key=?').bind(kind,key).first();
  require(d,'mapping_missing');const r={kind,key,version:d.version,body:JSON.parse(d.body)};docMap.set(idx,r);return r;
 }
 function saveDoc(d){if(!plan.docs.includes(d))plan.docs.push(d);}
 async function movement(productId,variantKey,delta,expectedVersion,reason,counted){
  require(sid(productId)&&norm(variantKey)!==null&&typeof reason==='string'&&reason.trim()&&reason.length<=240,'invalid_stock_movement');
  variantKey=norm(variantKey);const k=JSON.stringify([productId,variantKey]);
  require(!rows.has(k),'duplicate_count_row');rows.set(k,true);
  const p=await doc('product',productId);require(p.body.stockArchived!==true,'product_archived');
  const s=await db.prepare('SELECT qty,version FROM bo_stock WHERE product_id=? AND variant_key=?').bind(productId,variantKey).first();
  require(s,'stock_mapping_missing');
  if(expectedVersion!==null)require(money(expectedVersion)&&s.version===expectedVersion,'stock_changed');
  if(counted!==undefined){require(qty(counted),'invalid_count');delta=counted-s.qty;}
  require(Number.isSafeInteger(delta)&&qty(s.qty+delta),'stock_unavailable');
  plan.stock.push({productId,variantKey,delta,expectedVersion,reason});
 }
 async function order(id,version){
  require(sid(id)&&money(version),'invalid_order');
  const r=await db.prepare('SELECT o.body,s.status,s.version,s.received,COALESCE(x.demand,c.demand) demand,c.finance FROM bo_orders o JOIN bo_order_state s ON s.id=o.id JOIN bo_receipts c ON c.id=o.id LEFT JOIN bo_order_demand_override x ON x.id=o.id WHERE o.id=? AND o.historical=0').bind(id).first();
  require(r,'historical_order_requires_reconciliation');require(r.version===version,'order_changed');
  return {id,version,beforeStatus:r.status,status:r.status,body:JSON.parse(r.body),received:JSON.parse(r.received),demand:JSON.parse(r.demand),finance:JSON.parse(r.finance)};
 }
 async function reverseFinance(o){
  const f=o.finance;
  require(o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery','financial_refund_required');
  if(f.memberCode!==null&&(f.walletUsed||f.pointsUsed)){
   const d=await doc('member',f.memberCode);
   require(money(d.body.walletCredit)&&money(d.body.points)&&money(d.body.walletCredit+f.walletUsed)&&money(d.body.points+f.pointsUsed),'financial_refund_required');
   d.body.walletCredit+=f.walletUsed;d.body.points+=f.pointsUsed;saveDoc(d);
  }
  if(f.couponKey!==null){
   const d=await doc('coupon',f.couponKey),used=d.body.used??d.body.usedCount;
   require(d.body.code===f.couponCode&&money(used)&&used>=1&&(d.body.used===undefined||d.body.usedCount===undefined||d.body.used===d.body.usedCount),'financial_refund_required');
   if(d.body.usedCount!==undefined)d.body.usedCount=used-1;d.body.used=used-1;saveDoc(d);
  }
 }
 const type=c.type;
 if(type==='edit_order_tracking'){
  require(exact(c,['id','type','orderId','expectedTrackingVersion','trackingNumber','confirm'])&&canonicalOrderId(c.orderId)&&money(c.expectedTrackingVersion)&&c.expectedTrackingVersion<999999999&&validTrackingNumber(c.trackingNumber)&&c.confirm===true,'invalid_tracking_confirmation');
  require(await orderPresentationSchemaReady(db),'tracking_schema_unconfirmed');
  const current=await readOrderPresentation(db,c.orderId,{verified:true});
  require(current.trackingReady===true,'tracking_order_not_available');
  require(current.trackingVersion===c.expectedTrackingVersion,'tracking_version_changed');
  require(current.trackingNumber!==c.trackingNumber,'tracking_unchanged');
  plan.tracking={orderId:c.orderId,expectedVersion:c.expectedTrackingVersion,trackingNumber:c.trackingNumber};
  Object.assign(result,{orderId:c.orderId,displayId:current.displayId,trackingNumber:c.trackingNumber,trackingVersion:c.expectedTrackingVersion+1,trackingReady:true});
 }else if(type==='operation_abandon'){
  // Reserve the old request ID with an immutable empty plan. If an old
  // request is still in flight, only one receipt can win; no late mutation.
  require(exact(c,['id','type','confirmAbandon'])&&c.confirmAbandon===true,'invalid_command');result.abandoned=true;
 }else if(type==='edit_category_list'){
  require(exact(c,['id','type','expectedVersion','categories'])&&money(c.expectedVersion)&&Array.isArray(c.categories)&&categoryList(Object.fromEntries(c.categories.map((v,i)=>[i,v])))!==null,'invalid_categories');
  const d=await doc('config','shop_categories'),old=categoryList(d.body);require(old&&d.version===c.expectedVersion,'catalog_or_finance_changed');
  require(old.every(x=>c.categories.includes(x)),'category_removal_requires_review');d.body=Object.fromEntries(c.categories.map((v,i)=>[String(i),v]));saveDoc(d);result.version=d.version+1;
 }else if(type==='edit_stock_policy'){
  require(exact(c,['id','type','expectedVersion','minOrderAmount','stockOutMode'])&&money(c.expectedVersion)&&money(c.minOrderAmount)&&c.minOrderAmount<=100000000&&['hide','bottom'].includes(c.stockOutMode),'invalid_stock_policy');
  const d=await doc('config','shop_stock_config');require(d.version===c.expectedVersion,'catalog_or_finance_changed');
  require(obj(d.body)&&money(d.body.minOrderAmount),'stock_policy_requires_review');
  Object.assign(d.body,{minOrderAmount:c.minOrderAmount,stockOutMode:c.stockOutMode});saveDoc(d);result.version=d.version+1;
 }else if(type==='edit_banners'){
  require(exact(c,['id','type','expectedVersion','fields'])&&money(c.expectedVersion)&&exact(c.fields,bannerFields),'invalid_banners');
  const b=validatedBanners(c.fields);require(b,'invalid_banners');
  const d=await doc('config','shop_public_banners');require(validatedBanners(d.body)&&d.version===c.expectedVersion,'catalog_or_finance_changed');d.body=b;saveDoc(d);result.version=d.version+1;
 }else if(type==='save_article'){
  require(exact(c,['id','type','articleId','expectedVersion','create','fields'])&&sid(c.articleId)&&money(c.expectedVersion)&&typeof c.create==='boolean'&&exact(c.fields,articleFields),'invalid_article');
  const d=await doc('config','shop_articles'),old=validatedArticleCollection(d.body),article=validatedArticle(c.articleId,{...c.fields,updatedAt:now});
  require(old&&article&&d.version===c.expectedVersion,'article_policy_requires_review');
  const exists=old.items.some(a=>a.id===c.articleId);require(c.create?!exists:exists,'article_changed');
  const items=exists?old.items.map(a=>a.id===c.articleId?article:a):[...old.items,article];
  const mapped=validatedArticleCollection({items});require(mapped,'article_collection_requires_review');d.body=mapped;saveDoc(d);Object.assign(result,{articleId:c.articleId,version:d.version+1});
 }else if(type==='edit_price_filters'){
  require(exact(c,['id','type','expectedVersion','filters'])&&money(c.expectedVersion)&&exact(c.filters,['enabled','showCod','items'])&&Array.isArray(c.filters.items)&&c.filters.items.every(x=>exact(x,['id','label','min','max'])),'invalid_price_filters');
  const filters=validatedPriceFilters(c.filters);require(filters,'invalid_price_filters');
  const d=await doc('config','shop_price_filter_config');require(d.version===c.expectedVersion&&validatedPriceFilters(d.body),'catalog_or_finance_changed');
  d.body=filters;saveDoc(d);result.version=d.version+1;
 }else if(type==='edit_coupon'){
  require(exact(c,['id','type','code','expectedVersion','category','discountType','value','limit','expiry','paused'])&&couponCode(c.code)&&money(c.expectedVersion)&&['discount','deli'].includes(c.category)&&['fixed','percent'].includes(c.discountType)&&money(c.value)&&c.value>0&&c.value<=(c.discountType==='percent'?100:100000000)&&money(c.limit)&&c.limit<=1000000&&validExpiry(c.expiry)&&typeof c.paused==='boolean','invalid_coupon_policy');
  const d=await doc('coupon',c.code),p=d.body;require(d.version===c.expectedVersion&&p.code===c.code,'catalog_or_finance_changed');
  const used=couponUsage(p);require(used!==null&&(c.limit===0||c.limit>=used),'coupon_usage_review_required');
  // Preserve the existing usage counter exactly. No reset, deletion or
  // generic body replacement; explicit value alias stays consistent.
  Object.assign(p,{category:c.category,type:c.discountType,val:c.value,limit:c.limit,expiry:c.expiry,paused:c.paused,active:!c.paused});
  if(Object.hasOwn(p,'value'))p.value=c.value;
  saveDoc(d);Object.assign(result,{version:d.version+1,code:c.code,used});
 }else if(type==='edit_vip_policy'){
  require(exact(c,['id','type','expectedVipVersion','expectedMemberVersion','enabled','fields'])&&money(c.expectedVipVersion)&&money(c.expectedMemberVersion)&&typeof c.enabled==='boolean'&&exact(c.fields,vipFields)&&validVip(c.fields,c.enabled),'invalid_vip_policy');
  const v=await doc('config','shop_vip_config'),m=await doc('config','shop_member_config');
  require(v.version===c.expectedVipVersion&&m.version===c.expectedMemberVersion,'catalog_or_finance_changed');
  require(obj(v.body)&&typeof v.body.enabled==='boolean'&&validVip(m.body,v.body.enabled),'vip_policy_requires_review');
  v.body.enabled=c.enabled;Object.assign(m.body,c.fields);saveDoc(v);saveDoc(m);Object.assign(result,{vipVersion:v.version+1,memberVersion:m.version+1});
 }else if(type==='edit_delivery_town'){
  require(exact(c,['id','type','carrierId','townName','expectedVersion','fee','cod'])&&sid(c.carrierId)&&typeof c.townName==='string'&&c.townName.trim()&&c.townName.length<=150&&money(c.expectedVersion)&&money(c.fee)&&c.fee<=100000000&&typeof c.cod==='boolean','invalid_delivery_policy');
  require(c.carrierId!=='yangon_taxi_express'||c.fee===0&&c.cod===false,'taxi_prepaid_only');
  const d=await doc('config','shop_delivery_config');require(d.version===c.expectedVersion,'catalog_or_finance_changed');
  const companies=Array.isArray(d.body.companies)?d.body.companies:Object.values(d.body.companies??{}),matches=companies.filter(x=>x?.id===c.carrierId);
  require(matches.length===1,'delivery_carrier_requires_review');
  const carrier=matches[0],towns=carrier.townDetails;
  require(Array.isArray(towns),'delivery_row_requires_review');
  const matchesTown=towns.filter(x=>obj(x)&&x.name===c.townName);
  require(matchesTown.length===1,'delivery_row_requires_review');
  require(money(matchesTown[0].fee??carrier.fee)&&typeof (matchesTown[0].cod??carrier.isCod)==='boolean','delivery_row_requires_review');
  Object.assign(matchesTown[0],{fee:c.fee,cod:c.cod});saveDoc(d);result.version=d.version+1;
 }else if(type==='edit_delivery_public_address'){
  require(exact(c,['id','type','stationKey','expectedVersion','publicAddress','publish'])&&sid(c.stationKey)&&money(c.expectedVersion)&&typeof c.publish==='boolean'&&typeof c.publicAddress==='string'&&(c.publish?publicStationAddress({publicAddress:c.publicAddress,publicAddressApproved:true})===c.publicAddress&&c.publicAddress.length>0:c.publicAddress===''),'invalid_public_delivery_address');
  const d=await doc('config','shop_delivery_stations');require(d.version===c.expectedVersion,'catalog_or_finance_changed');
  require(obj(d.body)&&Object.hasOwn(d.body,c.stationKey)&&obj(d.body[c.stationKey])&&sid(d.body[c.stationKey].id)&&typeof d.body[c.stationKey].name==='string'&&d.body[c.stationKey].name.trim(),'delivery_station_requires_review');
  // This is a separate, versioned owner receipt; never copy the legacy
  // address nor change fee, notes, checkout, or any other station fields.
  Object.assign(d.body[c.stationKey],{publicAddress:c.publicAddress,publicAddressApproved:c.publish});saveDoc(d);Object.assign(result,{version:d.version+1,published:c.publish});
 }else if(type==='edit_delivery_station'){
  require(exact(c,['id','type','stationKey','expectedVersion','fee','note','duration'])&&sid(c.stationKey)&&money(c.expectedVersion)&&money(c.fee)&&c.fee<=100000000&&typeof c.note==='string'&&c.note.length<=1000&&typeof c.duration==='string'&&c.duration.length<=200,'invalid_station_policy');
  const d=await doc('config','shop_delivery_stations');require(d.version===c.expectedVersion,'catalog_or_finance_changed');
  require(obj(d.body)&&Object.hasOwn(d.body,c.stationKey)&&obj(d.body[c.stationKey])&&typeof d.body[c.stationKey].name==='string'&&d.body[c.stationKey].name.trim(),'delivery_station_requires_review');
  Object.assign(d.body[c.stationKey],{deliFee:c.fee,deliNote:c.note,duration:c.duration});saveDoc(d);result.version=d.version+1;
 }else if(['legacy_enroll','legacy_close_historical','legacy_verify_payment','legacy_confirm_uncollected_cod','legacy_dispatch','legacy_deliver','legacy_settle_cod','legacy_return_intake','legacy_close_uncollected_return'].includes(type)){
  const legacy=await buildLegacyAction(db,c,now,movement);plan.legacy=legacy.update;if(legacy.paymentEvidence)plan.paymentEvidence=legacy.paymentEvidence;Object.assign(result,legacy.result);
 }else if(type==='adjust'){
  require(exact(c,['id','type','productId','variantKey','delta','expectedVersion','reason'])&&Number.isSafeInteger(c.delta)&&c.delta!==0&&money(c.expectedVersion),'invalid_adjustment');
  await movement(c.productId,c.variantKey,c.delta,c.expectedVersion,c.reason);
 }else if(type==='count'){
  const openingOnly=Object.hasOwn(c,'openingOnly');
  require((!openingOnly||c.openingOnly===true)&&exact(c,['id','type','rows',...(openingOnly?['openingOnly']:[])])&&Array.isArray(c.rows)&&c.rows.length>0&&c.rows.length<=(openingOnly?20:500),'invalid_count');
  // Batched query avoids hundreds of D1 round trips during physical count.
  const seen=new Set(),keys=c.rows.map(r=>{require(exact(r,['productId','variantKey','counted','expectedVersion',...(openingOnly?['expectedMetadataVersion','expectedConfirmed']:[])])&&(!openingOnly||(money(r.expectedMetadataVersion)&&[0,1].includes(r.expectedConfirmed)))&&sid(r.productId)&&norm(r.variantKey)!==null&&qty(r.counted)&&money(r.expectedVersion),'invalid_count');const k=JSON.stringify([r.productId,norm(r.variantKey)]);require(!seen.has(k),'duplicate_count_row');seen.add(k);return {...r,variantKey:norm(r.variantKey)};});
  const read=await db.prepare("SELECT s.product_id,s.variant_key,s.qty,s.version,json_extract(d.body,'$.stockArchived') archived"+(openingOnly?",d.version metadata_version,CASE WHEN EXISTS(SELECT 1 FROM bo_stock_recount_confirmed rc WHERE rc.product_id=s.product_id AND rc.variant_key=s.variant_key) THEN 1 ELSE 0 END confirmed":"")+" FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id WHERE (s.product_id,s.variant_key) IN(SELECT json_extract(value,'$.productId'),json_extract(value,'$.variantKey') FROM json_each(?))").bind(JSON.stringify(keys)).all();
  const byKey=new Map(read.results.map(r=>[JSON.stringify([r.product_id,r.variant_key]),r]));
  for(const r of keys){const s=byKey.get(JSON.stringify([r.productId,r.variantKey]));require(s&&!s.archived&&s.version===r.expectedVersion&&(!openingOnly||(s.metadata_version===r.expectedMetadataVersion&&s.confirmed===r.expectedConfirmed)),'stock_changed');if(openingOnly&&!plan.guards.some(g=>g.kind==='product'&&g.key===r.productId))plan.guards.push({kind:'product',key:r.productId,version:r.expectedMetadataVersion});plan.stock.push({productId:r.productId,variantKey:r.variantKey,delta:r.counted-s.qty,expectedVersion:r.expectedVersion,reason:'physical_sellable_count'});}
 }else if(type==='metadata'||type==='catalog_edit'){
  require(exact(c,['id','type','productId','expectedMetadataVersion','fields',...(type==='catalog_edit'?['counts',...(Object.hasOwn(c,'addColors')?['addColors']:[])]:[])])&&money(c.expectedMetadataVersion),'invalid_metadata');
  validateFields(c.fields);const p=await doc('product',c.productId);require(p.version===c.expectedMetadataVersion&&p.body.stockArchived!==true,'catalog_changed');
  if(type==='catalog_edit'){
   require(Array.isArray(c.counts)&&c.counts.length<=20,'invalid_count');
   for(const r of c.counts){require(exact(r,['variantKey','counted','expectedVersion'])&&money(r.expectedVersion),'invalid_count');await movement(c.productId,r.variantKey,0,r.expectedVersion,'explicit_catalog_count',r.counted);}
  }
  if(c.addColors!==undefined){
   require(type==='catalog_edit'&&Array.isArray(c.addColors)&&c.addColors.length>0&&c.addColors.length<=20&&Array.isArray(p.body.colors)&&p.body.colors.length>0,'variant_topology_requires_separate_review');
   const existing=p.body.colors.map(norm),added=c.addColors.map(norm);
   require(added.every(x=>x!==null&&x.trim()===x&&x.length>0&&!existing.includes(x))&&new Set(added).size===added.length&&existing.length+added.length<=20,'invalid_variant');
   for(const variantKey of added)plan.variantAdd.push({productId:c.productId,variantKey});
   p.body.colors=[...existing,...added];
  }
  Object.assign(p.body,c.fields);validateShareSelection(p.body,c.fields,now);saveDoc(p);Object.assign(result,{productId:p.key,metadataVersion:p.version+1});
 }else if(type==='create_product'){
  require(exact(c,['id','type','productId','fields','colors'])&&sid(c.productId)&&Array.isArray(c.colors)&&c.colors.length<=20&&c.colors.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0&&norm(x)!==null),'invalid_create');
  validateFields(c.fields);require(typeof c.fields.name==='string'&&money(c.fields.price)&&money(c.fields.cost),'invalid_create');
  const variants=c.colors.length?c.colors.map(norm):[''];require(new Set(variants).size===variants.length,'duplicate_variant');
  const created={...c.fields,id:c.productId,colors:c.colors.length?variants:[],isHidden:true};validateShareSelection(created,c.fields,now);plan.create.push({id:c.productId,body:created,variants});result.productId=c.productId;result.metadataVersion=0;
 }else if(type==='edit_order_contact'||type==='edit_plain_cod_items'){
  require(exact(c,['id','type','orderId','expectedVersion','details',...(type==='edit_plain_cod_items'?['items','expectedTotal']:[])])&&exact(c.details,['customer','phone','address',...(Object.hasOwn(c.details??{},'phone2')?['phone2']:[])])&&['customer','address'].every(k=>typeof c.details[k]==='string'&&c.details[k].trim()&&c.details[k].length<=400)&&typeof c.details.phone==='string'&&/^09[0-9]{7,10}$/.test(c.details.phone)&&(!Object.hasOwn(c.details,'phone2')||(c.details.phone2===''||validSecondaryPhone(c.details.phone2))),'invalid_order_details');
  const o=await order(c.orderId,c.expectedVersion);
  require(['pending','packed'].includes(o.status),'order_changed');
  if(type==='edit_plain_cod_items'){
   require(o.status==='pending'&&o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&o.body.plainCodVerified===true&&['discount','discountAmount','walletUsed','vipDiscount','couponDiscount','vipDelivery','couponDelivery','pointsUsed'].every(k=>o.body[k]===0)&&!o.body.focGift&&!o.body.couponCode&&money(o.body.deliveryFee)&&o.body.deliveryFee===o.body.deliFee,'financial_adjustment_required');
   require(Array.isArray(c.items)&&c.items.length>0&&c.items.length<=20&&money(c.expectedTotal),'invalid_order_edit');
   const next=[],items=[],deltaMap=new Map();let sub=0;
   for(const l of o.demand)deltaMap.set(JSON.stringify([l.productId,l.variantKey]),{...l,delta:l.qty});
   const seen=new Set();
   for(const l of c.items){
    require(exact(l,['productId','variantKey','qty'])&&sid(l.productId)&&norm(l.variantKey)!==null&&qty(l.qty)&&l.qty>0,'invalid_order_edit');
    const variantKey=norm(l.variantKey),key=JSON.stringify([l.productId,variantKey]);require(!seen.has(key),'duplicate_order_line');seen.add(key);
    const p=await doc('product',l.productId);require(!p.body.stockArchived&&!p.body.isHidden&&!isPrepaidOnly(p.body)&&money(p.body.price)&&p.body.price>0,'product_not_eligible_for_cod');
    const line=await db.prepare('SELECT qty FROM bo_stock WHERE product_id=? AND variant_key=?').bind(l.productId,variantKey).first();require(line,'stock_mapping_missing');
    if(!plan.guards.some(g=>g.key===p.key&&g.kind===p.kind))plan.guards.push({kind:p.kind,key:p.key,version:p.version});
    sub+=p.body.price*l.qty;require(money(sub),'invalid_amount');
    next.push({productId:l.productId,variantKey,qty:l.qty});items.push({id:l.productId,color:variantKey,qty:l.qty,price:p.body.price,name:p.body.name??'',sku:p.body.sku??''});
    deltaMap.set(key,{productId:l.productId,variantKey,delta:(deltaMap.get(key)?.delta??0)-l.qty});
   }
   const total=sub+o.body.deliveryFee;require(money(total)&&total===c.expectedTotal,'authoritative_quote_required');
   for(const l of deltaMap.values())if(l.delta!==0)await movement(l.productId,l.variantKey,l.delta,null,'order_edit_net_reservation');
   o.newDemand=next;Object.assign(o.body,{items,subTotal:sub,subtotal:sub,total});
   result.total=total;
  }
  const {phone2,...contactDetails}=c.details;Object.assign(o.body,contactDetails);if(Object.hasOwn(c.details,'phone2'))setSecondaryPhone(o.body,phone2);require(!readSecondaryPhone(o.body)||readSecondaryPhone(o.body)!==o.body.phone,'invalid_order_details');delete o.demand;delete o.finance;plan.orders.push(o);Object.assign(result,{orderId:o.id,version:o.version+1,orderStatus:o.status});
 }else if(['verify_prepaid_payment','record_prepaid_refund'].includes(type)){
  require(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_payment_evidence'").first(),'payment_evidence_schema_required');
  require(exact(c,['id','type','orderId','expectedVersion','provider','amount','reference','evidence'])&&money(c.amount)&&c.amount>0&&typeof c.reference==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(c.reference)&&typeof c.evidence==='string'&&c.evidence.trim()&&c.evidence.length<=400,'invalid_payment_evidence');
  const o=await order(c.orderId,c.expectedVersion);
  require(o.body.payment!=='COD'&&o.body.payment===c.provider&&c.amount===o.body.total,'payment_amount_unverified');
  const direction=type==='verify_prepaid_payment'?'payment':'refund';
  // Evidence is an owner-confirmed external transaction observation; the
  // server never initiates a transfer or treats a customer's screenshot as proof.
  if(direction==='payment'){
   require(o.status==='pending'&&o.body.paymentState==='awaiting_verification'&&!o.body.prepaidReceived,'payment_already_resolved');
   Object.assign(o.body,{paymentState:'prepaid_verified',prepaidReceived:c.amount,prepaidVerifiedAt:now});
  }else{
   require(o.body.paymentState==='prepaid_verified'&&o.body.prepaidReceived===c.amount&&o.body.returnComplete===true&&o.body.returnFinancialReview===true&&!o.finance.walletUsed&&!o.finance.pointsUsed&&!o.finance.couponKey,'refund_review_required');
   o.status='cancelled';
   Object.assign(o.body,{status:'ပစ္စည်းငြင်းပယ်/Cancel (Returned)',paymentState:'prepaid_refund_recorded',prepaidRefunded:c.amount,prepaidRefundAt:now,returnFinancialReview:false});
  }
  plan.paymentEvidence={orderId:o.id,direction,amount:c.amount,provider:c.provider,reference:c.reference};
  delete o.finance;delete o.demand;plan.orders.push(o);Object.assign(result,{orderId:o.id,version:o.version+1,paymentState:o.body.paymentState,recordedAmount:c.amount});
 }else if(['pack','dispatch','cancel','return_intake','settle_cod','order_status','bulk_status'].includes(type)){
  const keys=type==='bulk_status'?['id','type','rows','status']:['id','type','orderId','expectedVersion',...(type==='return_intake'?['rows',...(Object.hasOwn(c,'reason')?['reason']:[]) ]:type==='settle_cod'?['receivedAmount']:type==='order_status'?['status','details']:[])];
  require(exact(c,keys),'invalid_order_command');
  const orderRows=type==='bulk_status'?c.rows:[{orderId:c.orderId,expectedVersion:c.expectedVersion}];
  require(Array.isArray(orderRows)&&orderRows.length>0&&orderRows.length<=20,'invalid_order_batch');
  const seen=new Set();
  for(const r of orderRows){
   require(exact(r,['orderId','expectedVersion'])&&!seen.has(r.orderId),'invalid_order_batch');seen.add(r.orderId);
   const o=await order(r.orderId,r.expectedVersion);
   let action=type;
   if(['order_status','bulk_status'].includes(type)){
    action=({'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး':'dispatch','ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး':'deliver','ပစ္စည်းငြင်းပယ်/Cancel (Returned)':'cancel'})[c.status];require(action,'status_requires_separate_workflow');
   }
   if(action==='pack'){require(o.status==='pending','order_changed');require(o.body.payment==='COD'||o.body.paymentState==='prepaid_verified','prepaid_payment_unverified');o.status='packed';o.body.status='ထုပ်ပိုးပြီး';}
   else if(action==='dispatch'){require(['pending','packed'].includes(o.status),'order_changed');require(o.body.payment==='COD'||o.body.paymentState==='prepaid_verified','prepaid_payment_unverified');o.status='dispatched';o.body.status='ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး';}
   else if(action==='deliver'){require(o.status==='dispatched'&&!o.received.length,'order_changed');o.status='delivered';o.body.status='ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး';}
   else if(action==='cancel'){
    require(['pending','packed'].includes(o.status),'physical_return_required');await reverseFinance(o);
    for(const l of o.demand){
     // Merge same SKU across a bulk cancel, but never overwrite a current stock count.
     const existing=plan.stock.find(x=>x.productId===l.productId&&x.variantKey===l.variantKey);
     if(existing){existing.delta+=l.qty;require(qty(existing.delta),'stock_unavailable');}
     else await movement(l.productId,l.variantKey,l.qty,null,'release_reserved_stock');
    }
    o.status='cancelled';o.body.status='ပစ္စည်းငြင်းပယ်/Cancel (Returned)';o.body.paymentState='cancelled';
   }else if(action==='return_intake'){
    if(o.body.returnComplete)throw Error('return_quantity_exceeds_order');
    require(['dispatched','delivered','settled'].includes(o.status)&&Array.isArray(c.rows)&&c.rows.length&&c.rows.length<=20,'invalid_return_intake');
    const reason=c.reason;
    require(['buyer_refused','damaged_in_transit','customer_return','other'].includes(reason),'invalid_return_reason');
    const seenLines=new Set();
    for(const l of c.rows){
     require(exact(l,['productId','variantKey','sellable','damaged'])&&qty(l.sellable)&&qty(l.damaged)&&l.sellable+l.damaged>0,'invalid_return_intake');
     const k=JSON.stringify([l.productId,norm(l.variantKey)]);require(!seenLines.has(k),'duplicate_return_line');seenLines.add(k);
     const sold=o.demand.find(x=>JSON.stringify([x.productId,x.variantKey])===k);
     let prev=o.received.find(x=>JSON.stringify([x.productId,x.variantKey])===k);
     if(!prev){prev={productId:l.productId,variantKey:norm(l.variantKey),sellable:0,damaged:0};o.received.push(prev);}
     require(sold&&prev.sellable+prev.damaged+l.sellable+l.damaged<=sold.qty,'return_quantity_exceeds_order');
     prev.sellable+=l.sellable;prev.damaged+=l.damaged;
     if(l.sellable)await movement(l.productId,l.variantKey,l.sellable,null,'inspected_sellable_return');
    }
    const expected=o.demand.reduce((n,l)=>n+l.qty,0),received=o.received.reduce((n,l)=>n+l.sellable+l.damaged,0);
    o.body.returnComplete=received===expected;
    o.body.returnStatus=o.body.returnComplete?'complete':'partial';
    o.body.returnSellable=o.received.reduce((n,l)=>n+l.sellable,0);
    o.body.returnDamaged=o.received.reduce((n,l)=>n+l.damaged,0);
    o.body.lastReturnReason=reason;
    // Full refused unpaid plain COD: nothing has been collected. Do not
    // treat a paid, settled or benefit-bearing return as a refund.
    const f=o.finance,plainUnpaid=o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&o.status==='dispatched'&&!o.body.codCollected&&!f.walletUsed&&!f.pointsUsed&&!f.couponKey;
    o.body.returnFinancialReview=!(plainUnpaid&&o.body.returnComplete);
    if(plainUnpaid&&o.body.returnComplete){o.status='cancelled';o.body.status='ပစ္စည်းငြင်းပယ်/Cancel (Returned)';o.body.paymentState='not_collected_returned';}
    Object.assign(result,{returnStatus:o.body.returnStatus,returnSellable:o.body.returnSellable,returnDamaged:o.body.returnDamaged,returnFinancialReview:o.body.returnFinancialReview});
   }else if(action==='settle_cod'){
    require(o.status==='delivered'&&!o.received.length&&o.body.payment==='COD'&&o.body.paymentState==='collect_on_delivery'&&money(c.receivedAmount)&&c.receivedAmount===o.body.total&&c.receivedAmount>0,'cod_settlement_unverified');
    o.status='settled';Object.assign(o.body,{status:'ငွေစာရင်းရှင်းပြီး (COD Settled)',paymentState:'cod_settled',codCollected:c.receivedAmount,codSettledAt:now});
   }
   if(type==='order_status'){
    require(obj(c.details)&&Object.keys(c.details).every(k=>['busLineName','stationPhone','stationAddress','voucherNo','cancelRemark'].includes(k))&&Object.values(c.details).every(v=>typeof v==='string'&&v.length<=400),'invalid_voucher_details');Object.assign(o.body,c.details);
   }
   delete o.finance;delete o.demand;plan.orders.push(o);
   Object.assign(result,{orderId:o.id,version:o.version+1,orderStatus:o.status});
  }
  result.updated=orderRows.length;
 }else require(false,'unknown_command');
 return {plan,result};
}
export async function boundedAdmin({db,origin,mode,actor,command:c,now=Date.now(),variantPolicy=null,generalVariantPolicy=null,historyVariantPolicy=null,reallocationVariantPolicy=null}){
 if(origin!==BUSINESS_ORIGIN||mode!=='production-candidate'||!assertActor(actor,'owner')||!sid(actor.uid)||!obj(c))return no(403,'owner_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(['checkout_emergency_status','checkout_emergency_set','checkout_emergency_recover'].includes(c.type))return emergencyCheckoutControl({db,actor,command:c,now});
  const topology=['variant_topology_review','variant_topology_convert','variant_topology_install'].includes(c.type);
  const realloc=['variant_topology_reallocation_review','variant_topology_reallocate'].includes(c.type);
  if(realloc&&!reallocationTarget(reallocationVariantPolicy,actor,c.productId,c.expectedSKU))return no(403,'variant_topology_disabled');
  if(c.type==='variant_topology_reallocation_review')return reviewReallocation({db,actor,policy:reallocationVariantPolicy,command:c,now});
  if(c.type==='variant_topology_reallocate'&&reallocationVariantPolicy.convertReady!==true)return no(403,'variant_topology_disabled');
  const historyTopology=['variant_topology_history_review','variant_topology_history_convert'].includes(c.type);
  if(historyTopology&&!historyTarget(historyVariantPolicy,actor,c.productId,c.expectedSKU))return no(403,'variant_topology_disabled');
  if(c.type==='variant_topology_history_review')return reviewHistoryTopology({db,actor,policy:historyVariantPolicy,command:c,now});
  if(c.type==='variant_topology_history_convert'&&historyVariantPolicy.convertReady!==true)return no(403,'variant_topology_disabled');
  const generalTopology=['variant_topology_general_review','variant_topology_general_convert'].includes(c.type);
  if(generalTopology&&!generalTarget(generalVariantPolicy,actor,c.productId,c.expectedSKU))return no(403,'variant_topology_disabled');
  if(c.type==='variant_topology_general_review')return reviewGeneralTopology({db,actor,policy:generalVariantPolicy,command:c,now});
  if(c.type==='variant_topology_general_convert'&&generalVariantPolicy.convertReady!==true)return no(403,'variant_topology_disabled');
  if(topology&&!variantTopologyTarget(variantPolicy,actor,c.productId,c.expectedSKU))return no(403,'variant_topology_disabled');
  if(c.type==='variant_topology_install')return installVariantTopology({db,actor,policy:variantPolicy,command:c});
  if(c.type==='variant_topology_review')return reviewVariantTopology({db,actor,policy:variantPolicy,command:c});
  if(c.type==='variant_topology_convert'&&variantPolicy.convertEnabled!==true)return no(403,'variant_topology_disabled');
  if(c.type==='operation_recover'){
   if(!exact(c,['type','id'])||!/^OP-[a-f0-9]{32}$/.test(c.id))return no(400,'invalid_command');
   const row=await db.prepare('SELECT uid,intent,result FROM bo_admin_receipts WHERE id=?').bind(c.id).first();
   if(!row||row.uid!==actor.uid)return no(404,'operation_not_found');
   if(!await verifyTrackingReceipt(db,JSON.parse(row.intent),JSON.parse(row.result)))return no(503,'tracking_receipt_unconfirmed');
   if(!await verifyVariantTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyGeneralTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyHistoryTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyReallocationReceipt(db,JSON.parse(row.intent),JSON.parse(row.result)))return no(503,'variant_topology_receipt_unconfirmed');
   const movements=await db.prepare('SELECT product_id productId,variant_key variantKey,before_qty before,after_qty after,version,reason FROM bo_admin_movements WHERE receipt_id=?').bind(c.id).all();
   return {ok:true,status:200,...JSON.parse(row.result),events:[...movements.results.map(x=>({...x,delta:x.after-x.before})),...await reallocationEvents(db,JSON.parse(row.intent))],replayed:true};
  }
  if(c.type==='banner_view'){
   if(!exact(c,['type']))return no(400,'invalid_command');const row=await db.prepare("SELECT version,body FROM bo_documents WHERE kind='config' AND key='shop_public_banners'").first();
   const b=row?validatedBanners(JSON.parse(row.body)):null;if(!b||!await releaseActive(db))return no(409,'banner_mapping_missing');return {ok:true,status:200,version:row.version,fields:b};
  }
  if(c.type==='article_view'){
   if(!exact(c,['type']))return no(400,'invalid_command');
   const row=await db.prepare("SELECT version,body FROM bo_documents WHERE kind='config' AND key='shop_articles'").first();
   if(!row)return no(409,'article_mapping_missing');
   const articles=validatedArticleCollection(JSON.parse(row.body));if(!articles||!await releaseActive(db))return no(409,'article_policy_requires_review');
   return {ok:true,status:200,version:row.version,articles:articles.items};
  }
  if(c.type==='discount_policy_view'){
   if(!exact(c,['type','after'])||!(c.after===''||couponCode(c.after)))return no(400,'invalid_cursor');
   const rows=(await db.prepare("SELECT kind,key,body,version FROM bo_documents WHERE (kind='coupon' AND key>? OR kind='config' AND key IN('shop_vip_config','shop_member_config')) ORDER BY kind,key LIMIT 53").bind(c.after).all()).results;
   const vip=rows.find(x=>x.key==='shop_vip_config'&&x.kind==='config'),member=rows.find(x=>x.key==='shop_member_config'&&x.kind==='config'),cs=rows.filter(x=>x.kind==='coupon'),v=vip?JSON.parse(vip.body):null,m=member?JSON.parse(member.body):null;
   if(!vip||!member||typeof v?.enabled!=='boolean'||!validVip(m,v.enabled))return no(409,'vip_policy_requires_review');
   const coupons=cs.slice(0,50).map(d=>{const p=JSON.parse(d.body);if(p.code!==d.key||!couponCode(p.code))throw Error('coupon_mapping_requires_review');return {code:p.code,version:d.version,category:['discount','deli'].includes(p.category)?p.category:null,discountType:['fixed','percent'].includes(p.type)?p.type:null,value:money(p.val)?p.val:null,limit:money(p.limit)?p.limit:null,used:couponUsage(p),expiry:typeof p.expiry==='string'?p.expiry:'',paused:p.paused===true||p.active===false};});
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,vip:{enabled:v.enabled,version:vip.version,memberVersion:member.version,fields:Object.fromEntries(vipFields.map(k=>[k,m[k]]))},coupons,next:cs.length>50?cs[49].key:null};
  }
  if(c.type==='logistics_view'){
   if(!exact(c,['type']))return no(400,'invalid_command');
   const rows=(await db.prepare("SELECT key,version,body FROM bo_documents WHERE kind='config' AND key IN('shop_stock_config','shop_delivery_config','shop_price_filter_config','shop_delivery_stations')").all()).results;
   const stock=rows.find(x=>x.key==='shop_stock_config'),delivery=rows.find(x=>x.key==='shop_delivery_config');
   if(!stock||!delivery)return no(409,'mapping_missing');
   const s=JSON.parse(stock.body),d=JSON.parse(delivery.body),companies=Array.isArray(d.companies)?d.companies:Object.values(d.companies??{});
   if(!money(s.minOrderAmount))return no(409,'stock_policy_requires_review');
   const str=(v,n=1000)=>typeof v==='string'?v.slice(0,n):'';
   const listText=v=>Array.isArray(v)?v.filter(t=>typeof t==='string').map(t=>t.slice(0,400)).join(', ').slice(0,2000):str(v,2000);
   const carriers=companies.filter(obj).map(x=>({id:x.id,name:str(x.name,200),fee:money(x.fee)?x.fee:null,days:str(x.days,200),notice:str(x.customerNotice),cod:typeof x.isCod==='boolean'?x.isCod:null,towns:(Array.isArray(x.townDetails)?x.townDetails:[]).filter(t=>obj(t)&&typeof t.name==='string'&&money(t.fee??x.fee)&&typeof (t.cod??x.isCod)==='boolean').map(t=>({name:t.name,fee:t.fee??x.fee,cod:t.cod??x.isCod,duration:str(t.duration??x.days,200)}))}));
   const stationsDoc=rows.find(x=>x.key==='shop_delivery_stations'),stationsBody=stationsDoc?JSON.parse(stationsDoc.body):null;
   const stationRows=obj(stationsBody)?Object.entries(stationsBody).filter(([k,v])=>sid(k)&&obj(v)&&typeof v.name==='string'&&v.name.trim()).map(([key,v])=>({key,name:str(v.name,200),type:str(v.type,100),phone:listText(v.phone),address:str(v.address),publicAddress:publicStationAddress(v),publicAddressApproved:!!publicStationAddress(v),destinations:listText(v.destinations??v.townships??v.township),duration:str(v.duration,200),fee:money(v.deliFee)?v.deliFee:null,note:str(v.deliNote)})):[];
   if(!await releaseActive(db))return no(503,'release_not_active');
   const price=rows.find(x=>x.key==='shop_price_filter_config'),filters=price?validatedPriceFilters(JSON.parse(price.body)):null;
   return {ok:true,status:200,stock:{version:stock.version,minOrderAmount:s.minOrderAmount,stockOutMode:s.stockOutMode==='hide'?'hide':'bottom'},delivery:{version:delivery.version,carriers},stations:stationsDoc?{version:stationsDoc.version,rows:stationRows}:null,priceFilters:filters?{version:price.version,...filters}:null};
  }
  if(c.type==='product_view'){
   if(!exact(c,['type','productId'])||!sid(c.productId))return no(400,'invalid_product');
   const r=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
   if(!r)return no(404,'product_not_found');
   const lines=(await db.prepare('SELECT variant_key variantKey,qty available,version FROM bo_stock WHERE product_id=? ORDER BY variant_key').bind(c.productId).all()).results;
   if(!lines.length)return no(409,'stock_mapping_missing');
   const p=JSON.parse(r.body),variants=lines[0].variantKey!==''?lines.map(x=>({color:x.variantKey,qty:x.available})):[];
   return {ok:true,status:200,product:{...p,stock:lines.reduce((n,x)=>n+x.available,0),colorVariants:variants,colors:variants.map(x=>x.color)},metadataVersion:r.version,rows:lines.map(x=>({...x,productId:c.productId,metadataVersion:r.version})),...(variantTopologyTarget(variantPolicy,actor,c.productId,p.sku)?{variantTopologyReviewEnabled:true}:{}),...(generalTarget(generalVariantPolicy,actor,c.productId,p.sku)?{generalVariantReviewEnabled:true}:{}),...(historyTarget(historyVariantPolicy,actor,c.productId,p.sku)?{historyVariantReviewEnabled:true}:{}),...(reallocationTarget(reallocationVariantPolicy,actor,c.productId,p.sku)?{reallocationReviewEnabled:true}:{})};
  }
  // Owner-only paginated history; archived copies are never counted as sales.
  if(c.type==='history_orders'||c.type==='history_members'){
   const limit=Object.hasOwn(c,'limit')?c.limit:50;if(!(exact(c,['type','after'])||exact(c,['type','after','limit']))||!(c.after===''||sid(c.after))||!Number.isSafeInteger(limit)||limit<1||limit>150)return no(400,'invalid_cursor');
   const isOrders=c.type==='history_orders';
   const query=isOrders?"SELECT o.id AS key,o.body,s.state FROM bo_orders o LEFT JOIN bo_legacy_state s ON o.id=s.id WHERE o.historical=1 AND o.id>? ORDER BY o.id LIMIT ?":"SELECT key,body FROM bo_documents WHERE kind='member' AND key>? ORDER BY key LIMIT ?";
   const found=(await db.prepare(query).bind(c.after,limit+1).all()).results;
   let vip=null,memberConfig=null;
   if(!isOrders){const cfg=(await db.prepare("SELECT key,body FROM bo_documents WHERE kind='config' AND key IN('shop_vip_config','shop_member_config')").all()).results;try{vip=JSON.parse(cfg.find(x=>x.key==='shop_vip_config')?.body??'null');memberConfig=JSON.parse(cfg.find(x=>x.key==='shop_member_config')?.body??'null');}catch{}}
   const tier=v=>{if(vip?.enabled===false)return 'disabled';if(vip?.enabled!==true||!validVip(memberConfig,true)||!money(v.totalSpent)||!money(v.orderCount))return null;const qualifies=t=>v.manualTier===t||(memberConfig[t.toLowerCase()+'Target']>0&&v.totalSpent>=memberConfig[t.toLowerCase()+'Target'])||(memberConfig[t.toLowerCase()+'Orders']>0&&v.orderCount>=memberConfig[t.toLowerCase()+'Orders']);return qualifies('Platinum')?'Platinum':qualifies('Gold')?'Gold':'Silver';};
   const rows=found.slice(0,limit).map(r=>{
    const v=JSON.parse(r.body);
    if(isOrders)return {orderId:r.key,customer:v.customer??'',phone:v.phone??'',date:v.date??v.createdAtFormatted??'',total:v.total??null,payment:v.payment??'',historicalStatus:v.status??'',reviewedStatus:r.state?JSON.parse(r.state).status:null};
    return {memberCode:r.key,name:v.name??'',phone:v.phone??'',walletCredit:v.walletCredit??null,points:v.points??null,orderCount:v.orderCount??null,totalSpent:v.totalSpent??null,manualTier:v.manualTier??null,vipTier:tier(v)};
   });
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,rows,next:found.length>limit?found[limit-1].key:null};
  }
  // Canonical order statements only: no duplicate archive rows and no invented historic cash/profit.
  if(c.type==='sales_report_rows'){
   const limit=Object.hasOwn(c,'limit')?c.limit:50;if(!(exact(c,['type','after'])||exact(c,['type','after','limit']))||!(c.after===''||sid(c.after))||!Number.isSafeInteger(limit)||limit<1||limit>100)return no(400,'invalid_cursor');
   const data=(await db.prepare('SELECT o.id,o.body,o.historical,l.state legacyState,s.status activeStatus FROM bo_orders o LEFT JOIN bo_legacy_state l ON l.id=o.id LEFT JOIN bo_order_state s ON s.id=o.id WHERE o.id>? ORDER BY o.id LIMIT ?').bind(c.after,limit+1).all()).results;
   const presentation=await readOrderPresentations(db,data.slice(0,limit).filter(r=>r.historical===0).map(r=>r.id));
   const rows=data.slice(0,limit).map(r=>{
    const b=JSON.parse(r.body),l=r.legacyState?JSON.parse(r.legacyState):null,total=money(b.total)?b.total:null,historical=r.historical===1;
    const raw=typeof b.status==='string'?b.status.trim():'',returned=/^(Returned|Cancelled|Canceled|ပစ္စည်းငြင်းပယ်\/Cancel \(Returned\))$/i.test(raw),settled=/^(Settled|COD Settled|ငွေစာရင်းရှင်းပြီး \(COD Settled\))$/i.test(raw);
    let category='review',received=0,refunded=0;
    if(historical){
     if(l){if(l.returnFinancialReview===true)category='review';else if(l.status==='returned_closed')category='returned';else if(l.status==='settled')category='historical_settled';else category='pending';}
     else category=returned?'returned':settled?'historical_settled':'pending';
    }else{
     if(b.payment==='COD'&&money(b.codCollected)&&b.codCollected===total)received=b.codCollected;
     if(b.payment!=='COD'&&['prepaid_verified','prepaid_refund_recorded'].includes(b.paymentState)&&money(b.prepaidReceived)&&b.prepaidReceived===total)received=b.prepaidReceived;
     if(b.paymentState==='prepaid_refund_recorded'&&money(b.prepaidRefunded)&&b.prepaidRefunded<=received)refunded=b.prepaidRefunded;
     if(b.returnFinancialReview===true)category='review';
     else if(r.activeStatus==='cancelled'||b.paymentState==='prepaid_refund_recorded')category='returned';
     else if(r.activeStatus==='settled'&&b.payment==='COD'&&received===total&&total!==null)category='new_settled';
     else if(['delivered','settled'].includes(r.activeStatus)&&b.paymentState==='prepaid_verified'&&received===total&&total!==null)category='new_settled';
     else if(b.paymentState==='prepaid_verified'&&received===total&&total!==null)category='paid_awaiting_fulfillment';
     else category='pending';
    }
    if(total===null)category='review';
    return {orderId:r.id,...(presentation.get(r.id)??defaultOrderPresentation(r.id)),historical,category,total,received,refunded,activeStatus:historical?null:r.activeStatus,legacyStatus:historical?(l?.status??raw):null,deliveryService:typeof b.deliveryService==='string'?b.deliveryService.slice(0,200):typeof b.deliveryType==='string'?b.deliveryType.slice(0,200):'',paymentState:historical?null:typeof b.paymentState==='string'?b.paymentState.slice(0,80):null,payment:String(b.payment??'').slice(0,80),name:typeof b.customer==='string'?b.customer:'',phone:typeof b.phone==='string'?b.phone:'',...(!historical&&readSecondaryPhone(b)?{phone2:readSecondaryPhone(b)}:{}),itemNames:Array.isArray(b.items)?b.items.slice(0,100).map(x=>String(x?.name??x?.id??'').slice(0,120)):[],township:typeof b.township==='string'?b.township.slice(0,120):'',recordedDeliveryFee:money(b.deliveryFee)&&(!Object.hasOwn(b,'deliFee')||b.deliFee===b.deliveryFee)?b.deliveryFee:!Object.hasOwn(b,'deliveryFee')&&money(b.deliFee)?b.deliFee:null,recordedItemCost:Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100&&b.items.every(x=>obj(x)&&qty(x.qty)&&x.qty>0&&money(x.cost)&&Number.isSafeInteger(x.cost*x.qty))&&Number.isSafeInteger(b.items.reduce((sum,x)=>sum+x.cost*x.qty,0))?b.items.reduce((sum,x)=>sum+x.cost*x.qty,0):null,itemStats:Array.isArray(b.items)?b.items.slice(0,100).filter(x=>obj(x)&&typeof x.name==='string'&&x.name.trim()&&qty(x.qty)&&x.qty>0&&money(x.price)&&Number.isSafeInteger(x.price*x.qty)).map(x=>({name:x.name.slice(0,180),sku:typeof x.sku==='string'?x.sku.slice(0,120):'',id:typeof x.id==='string'?x.id.slice(0,120):'',qty:x.qty,price:x.price})):[],timestamp:[b.serverVerifiedAt,b.timestamp,b.createdAt].find(x=>Number.isSafeInteger(x)&&x>946684800000&&x<4102444800000)??null,date:typeof b.date==='string'?b.date.slice(0,80):typeof b.createdAtFormatted==='string'?b.createdAtFormatted.slice(0,80):''};
   });
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,rows,next:data.length>limit?data[limit-1].id:null};
  }
  // Contact directory source: one row per distinct canonical order, never raw duplicate archives.
  if(c.type==='customer_orders'){
   if(!exact(c,['type','after'])||!(c.after===''||sid(c.after)))return no(400,'invalid_cursor');
   const found=(await db.prepare('SELECT id,body,historical FROM bo_orders WHERE id>? ORDER BY id LIMIT 51').bind(c.after).all()).results;
   const rows=found.slice(0,50).map(r=>{const v=JSON.parse(r.body);return {orderId:r.id,name:typeof v.customer==='string'?v.customer:'',phone:typeof v.phone==='string'?v.phone:'',historical:r.historical===1};});
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,rows,next:found.length>50?found[49].id:null};
  }
  if(c.type==='history_order_detail'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare("SELECT o.body,s.state,s.version,(SELECT json_extract(x.value,'$.disposition') FROM bo_opening_receipt r,json_each(r.reviews) x WHERE json_extract(x.value,'$.orderId')=o.id) reviewDisposition FROM bo_orders o LEFT JOIN bo_legacy_state s ON o.id=s.id WHERE o.historical=1 AND o.id=?").bind(c.orderId).first();
   if(!r)return no(404,'historical_order_missing');
   const v=JSON.parse(r.body),fields=['id','customer','phone','address','date','createdAtFormatted','township','total','subTotal','subtotal','deliFee','deliveryFee','discount','discountAmount','payment','status','deliveryService','deliveryType','busGate','busLineName','stationAddress','stationPhone','specialNote','cancelRemark','voucherNo'];
   const order=Object.fromEntries(fields.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
   order.items=Array.isArray(v.items)?v.items.map(x=>Object.fromEntries(['id','sku','name','qty','color','price','cost'].filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]))):[];
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,order,reviewedStatus:r.state?JSON.parse(r.state).status:null,version:r.version??-1,reviewDisposition:r.reviewDisposition??null};
  }
  if(c.type==='legacy_view'){
   if(!exact(c,['type','orderId']))return no(400,'invalid_order');const v=await legacyOrderView(db,c.orderId);return {ok:true,status:200,...v};
  }
  if(c.type==='return_view'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare('SELECT o.body,s.status,s.version,s.received,COALESCE(x.demand,c.demand) demand FROM bo_orders o JOIN bo_order_state s ON s.id=o.id JOIN bo_receipts c ON c.id=o.id LEFT JOIN bo_order_demand_override x ON x.id=o.id WHERE o.id=? AND o.historical=0').bind(c.orderId).first();
   if(!r)return no(404,'historical_order_requires_reconciliation');
   const body=JSON.parse(r.body),received=JSON.parse(r.received);
   if(!['dispatched','delivered','settled'].includes(r.status)||body.returnComplete)return no(409,'physical_return_not_available');
   const lines=JSON.parse(r.demand).map(l=>{const prev=received.find(p=>p.productId===l.productId&&p.variantKey===l.variantKey)??{sellable:0,damaged:0};return {...l,name:body.items?.find(i=>i.id===l.productId&&norm(i.color??'')===l.variantKey)?.name??l.productId,remaining:l.qty-prev.sellable-prev.damaged,receivedSellable:prev.sellable,receivedDamaged:prev.damaged};});
   return {ok:true,status:200,orderId:c.orderId,version:r.version,orderStatus:r.status,lines};
  }
  if(c.type==='order_detail_view'){
   if(!exact(c,['type','orderId'])||!sid(c.orderId))return no(400,'invalid_order');
   const r=await db.prepare('SELECT o.body,s.version,s.status FROM bo_orders o JOIN bo_order_state s ON o.id=s.id WHERE o.id=? AND o.historical=0').bind(c.orderId).first();
   if(!r)return no(404,'historical_order_requires_reconciliation');
   return {ok:true,status:200,order:exposeSecondaryPhone(JSON.parse(r.body)),version:r.version,orderStatus:r.status,...await readOrderPresentation(db,c.orderId)};
  }
  if(c.type==='stock_recount_status'){
   if(!exact(c,['type']))return no(400,'invalid_command');const r=await db.prepare("SELECT (SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1) AS checkoutEnabled, (SELECT count(*) FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id WHERE coalesce(json_extract(d.body,'$.stockArchived'),0)=0) AS required, (SELECT count(*) FROM bo_stock_recount_confirmed r JOIN bo_stock s ON s.product_id=r.product_id AND s.variant_key=r.variant_key JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id WHERE coalesce(json_extract(d.body,'$.stockArchived'),0)=0) AS counted").first();const emergency=await emergencyCheckoutStatus(db);return {ok:true,status:200,...r,physicalActivated:r?.checkoutEnabled===1,effectiveCheckoutEnabled:emergency.checkoutEnabled===true,emergency};
  }
  if(c.type==='stock_recount_activate'){
   if(!exact(c,['type','confirmAllCounts'])||c.confirmAllCounts!==true)return no(403,'owner_count_confirmation_required');const q=await db.prepare("SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending'").first();if(!q)return no(409,'zero_opening_required');if(q.checkout_enabled===0)await db.prepare("UPDATE bo_stock_opening_mode SET checkout_enabled=1 WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0").run();const r=await db.prepare("SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending'").first();return r?.checkout_enabled===1?{ok:true,status:200,physicalActivated:true,checkoutEnabled:(await emergencyCheckoutStatus(db)).checkoutEnabled===true}:no(409,'complete_physical_recount_required');
  }
  if(c.type==='ledger_view'){
   if(!exact(c,['type']))return no(400,'invalid_command');
   // One read snapshot; do not expose raw payment evidence, request bodies, or customer details.
   const allocationLedger=await reallocationNamespace(db);
   if(allocationLedger==='conflict')return no(409,'variant_topology_schema_unconfirmed');
   const allocations=allocationLedger==='installed'?" UNION ALL SELECT m.receipt_id,m.product_id,m.variant_key,m.before_qty,m.after_qty,m.version,m.reason,r.at_ms FROM bo_variant_reallocation_movements m JOIN bo_admin_receipts r ON r.id=m.receipt_id":"";
   const r=await db.prepare(`WITH movements AS (
    SELECT m.receipt_id ref,m.product_id product,m.variant_key variant,m.before_qty before,m.after_qty after,m.version,'checkout_reservation' reason,r.at_ms at FROM bo_movements m JOIN bo_receipts r ON r.id=m.receipt_id
    UNION ALL SELECT m.receipt_id,m.product_id,m.variant_key,m.before_qty,m.after_qty,m.version,m.reason,r.at_ms FROM bo_admin_movements m JOIN bo_admin_receipts r ON r.id=m.receipt_id
    UNION ALL SELECT 'OPENING',m.product_id,m.variant_key,0,m.opening_qty,0,'opening_baseline',r.at_ms FROM bo_opening_movements m CROSS JOIN bo_opening_receipt r
    ${allocations}
   ), recent AS (SELECT * FROM movements ORDER BY at DESC,ref,product,variant LIMIT 100),
   audit AS (SELECT id,uid,json_extract(intent,'$.type') action,json_extract(result,'$.orderId') orderId,at_ms at FROM bo_admin_receipts ORDER BY at_ms DESC,id LIMIT 100),
   cod AS (SELECT coalesce(json_extract(o.body,'$.deliveryService'),'မဖော်ပြထား') carrier,
    sum(CASE WHEN s.status IN('pending','packed') AND json_extract(o.body,'$.paymentState')='collect_on_delivery' AND coalesce(json_extract(o.body,'$.returnFinancialReview'),0)=0 THEN CAST(json_extract(o.body,'$.total') AS INTEGER) ELSE 0 END) notDispatched,
    sum(CASE WHEN s.status IN('dispatched','delivered') AND json_extract(o.body,'$.paymentState')='collect_on_delivery' AND coalesce(json_extract(o.body,'$.returnFinancialReview'),0)=0 THEN CAST(json_extract(o.body,'$.total') AS INTEGER) ELSE 0 END) awaitingCarrier,
    sum(coalesce(CAST(json_extract(o.body,'$.codCollected') AS INTEGER),0)) collected,
    sum(CASE WHEN coalesce(json_extract(o.body,'$.returnFinancialReview'),0)=1 THEN CAST(json_extract(o.body,'$.total') AS INTEGER) ELSE 0 END) review
    FROM bo_orders o JOIN bo_order_state s ON s.id=o.id WHERE o.historical=0 AND json_extract(o.body,'$.payment')='COD' GROUP BY carrier ORDER BY carrier)
   SELECT (SELECT json_group_array(json_object('ref',ref,'product',product,'variant',variant,'before',before,'after',after,'version',version,'reason',reason,'at',at)) FROM recent) movements,
   (SELECT json_group_array(json_object('id',id,'uid',uid,'action',action,'orderId',orderId,'at',at)) FROM audit) audit,
   (SELECT json_group_array(json_object('carrier',carrier,'notDispatched',notDispatched,'awaitingCarrier',awaitingCarrier,'collected',collected,'review',review)) FROM cod) cod,
   (SELECT count(*) FROM movements) movementCount,(SELECT count(*) FROM bo_admin_receipts) auditCount`).first();
   if(!r||!await releaseActive(db))return no(503,'release_not_active');
   return {ok:true,status:200,movements:JSON.parse(r.movements),audit:JSON.parse(r.audit),cod:JSON.parse(r.cod),movementCount:r.movementCount,auditCount:r.auditCount,scope:'new_system_only'};
  }
  if(c.type==='dashboard_summary'){
   if(!exact(c,['type']))return no(400,'invalid_command');const summary=await dashboardSummary(db);if(!await releaseActive(db))return no(503,'release_not_active');return {ok:true,status:200,summary};
  }
  if(c.type==='inventory_view'||c.type==='inventory_product_view'){
   const scoped=c.type==='inventory_product_view';
   if(scoped?(!exact(c,['type','productId'])||!sid(c.productId)):!exact(c,['type']))return no(400,'invalid_command');
   const query="SELECT s.product_id productId,s.variant_key variantKey,s.qty available,s.version,d.version metadataVersion,d.body,CASE WHEN EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0) THEN CASE WHEN rc.product_id IS NULL THEN 0 ELSE 1 END ELSE NULL END openingCountConfirmed FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id LEFT JOIN bo_stock_recount_confirmed rc ON rc.product_id=s.product_id AND rc.variant_key=s.variant_key"+(scoped?' WHERE s.product_id=?':'')+' ORDER BY s.product_id,s.variant_key';
   const stmt=db.prepare(query),r=await (scoped?stmt.bind(c.productId):stmt).all();
   const strs=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'&&v.trim()).slice(0,100):typeof x==='string'&&x.trim()?[x]:[];
   const rows=r.results.map(({body,...x})=>{const p=JSON.parse(body);return {...x,name:p.name??'',sku:p.sku??'',price:p.price??0,cost:p.cost??0,originalPrice:p.originalPrice??'',categories:strs(p.categories).length?strs(p.categories):strs(p.category),suppliers:strs(p.suppliers),image:typeof p.image==='string'?p.image:strs(p.images)[0]??'',images:strs(p.images),discountReason:typeof p.discountReason==='string'?p.discountReason:'',expiryDate:typeof p.expiryDate==='string'?p.expiryDate:'',isPromo:p.isPromo===true,isHidden:p.isHidden===true,archived:p.stockArchived===true};});
   if(scoped){if(!await releaseActive(db))return no(503,'release_not_active');if(!rows.length)return no(404,'product_not_found');return {status:200,ok:true,productId:c.productId,rows};}
   const categoryDoc=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='config' AND key='shop_categories'").first();
   const categoryBody=categoryDoc?JSON.parse(categoryDoc.body):null,categories=categoryBody?strs(Object.values(categoryBody)):[],categoryVersion=categoryList(categoryBody)!==null?categoryDoc.version:null;
   if(!await releaseActive(db))return no(503,'release_not_active');
   return {status:200,ok:true,categories,categoryVersion,rows};
  }
  if(c.type==='order_view'){
   const r=await db.prepare('SELECT id orderId,status,version FROM bo_order_state ORDER BY id').all();return {ok:true,status:200,rows:r.results};
  }
  if(!sid(c.id)||!/^OP-[a-f0-9]{32}$/.test(c.id)||canonical(c).length>150000)return no(400,'invalid_command');
  const intent=canonical(c),prior=async()=>db.prepare('SELECT uid,intent,result FROM bo_admin_receipts WHERE id=?').bind(c.id).first();
  const recover=async row=>{
   if(row.uid!==actor.uid||row.intent!==intent)return no(409,'request_id_reused');
   if(!await verifyTrackingReceipt(db,JSON.parse(row.intent),JSON.parse(row.result)))return no(503,'tracking_receipt_unconfirmed');
   if(!await verifyVariantTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyGeneralTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyHistoryTopologyReceipt(db,JSON.parse(row.intent),JSON.parse(row.result))||!await verifyReallocationReceipt(db,JSON.parse(row.intent),JSON.parse(row.result)))return no(503,'variant_topology_receipt_unconfirmed');
   const movements=await db.prepare('SELECT product_id productId,variant_key variantKey,before_qty before,after_qty after,version,reason FROM bo_admin_movements WHERE receipt_id=?').bind(c.id).all();
   return {ok:true,status:200,...JSON.parse(row.result),events:[...movements.results.map(x=>({...x,delta:x.after-x.before})),...await reallocationEvents(db,JSON.parse(row.intent))],replayed:true};
  };
  const old=await prior();if(old)return recover(old);
  const {plan,result,approval}=realloc?await planReallocation({db,actor,policy:reallocationVariantPolicy,command:c,now}):historyTopology?await planHistoryTopology({db,actor,policy:historyVariantPolicy,command:c,now}):generalTopology?await planGeneralTopology({db,actor,policy:generalVariantPolicy,command:c,now}):topology?await planVariantTopology({db,actor,policy:variantPolicy,command:c}):await build(db,c,now);
  try{
   const openingOnly=c.type==='count'&&c.openingOnly===true;
   const trackingOnly=c.type==='edit_order_tracking';
   const receipt=trackingOnly?db.prepare('INSERT INTO bo_admin_receipts SELECT ?,?,?,?,?,? WHERE '+orderPresentationSchemaFenceSQL).bind(c.id,actor.uid,intent,JSON.stringify(plan),JSON.stringify(result),now,...orderPresentationSchemaFenceParams):openingOnly?db.prepare("INSERT INTO bo_admin_receipts SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0) AND NOT EXISTS(SELECT 1 FROM json_each(?,'$.rows') j WHERE json_extract(j.value,'$.expectedConfirmed')<>CASE WHEN EXISTS(SELECT 1 FROM bo_stock_recount_confirmed rc WHERE rc.product_id=json_extract(j.value,'$.productId') AND rc.variant_key=json_extract(j.value,'$.variantKey')) THEN 1 ELSE 0 END)").bind(c.id,actor.uid,intent,JSON.stringify(plan),JSON.stringify(result),now,intent):db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?,?)').bind(c.id,actor.uid,intent,JSON.stringify(plan),JSON.stringify(result),now);
   if(generalTopology||historyTopology||realloc){const r=await db.batch([db.prepare(approval.sql).bind(...approval.params),receipt]);if(!Array.isArray(r)||r.length!==2||r.some(x=>x.success!==true))throw Error('write_unconfirmed');}
   else {const r=await receipt.run();if(r.success!==true)throw Error('write_unconfirmed');if(openingOnly&&r.meta?.changes===0)return no(409,'stock_changed');if(trackingOnly&&r.meta?.changes!==1)return no(409,'tracking_schema_unconfirmed');}
   const stored=await prior();if(!stored)return no(503,'write_not_confirmed_retry_same_key');const saved=await recover(stored);return {...saved,replayed:false};
  }catch(e){const saved=await prior();if(saved)return recover(saved);const topologyCode=(topology||generalTopology||historyTopology||realloc)&&variantTopologyErrorCodes.find(k=>String(e.message??'').includes(k));if(topologyCode)return no(409,topologyCode);const m=String(e.message??'').match(/\b(stock_changed|catalog_or_finance_changed|order_changed|legacy_order_changed|legacy_review_required|payment_reference_reused|request_id_reused|quote_changed|duplicate_or_missing_sku|tracking_write_unconfirmed)\b/);return m?no(409,m[1]):no(503,'write_not_confirmed_retry_same_key');}
 }catch(e){const code=String(e?.message??'');return /^[a-z_]{3,70}$/.test(code)?no(409,code):no(503,'admin_not_confirmed');}
}

