// Standalone loopback TEST mode. No network, production DB, or actual account.
import {boundedAdmin} from '../../server/business/bounded-admin.mjs';
import {BUSINESS_ORIGIN} from '../../server/business/release-gate.mjs';
import {restrictedVariantPreviewSchema,restrictedVariantPreviewMarker} from '../../server/business/restricted-variant-preview.mjs';
import {syntheticOwner} from '../fixtures/variant-topology-preview.mjs';
const P1='P1',SKU='SKU-1';
const fail=code=>({ok:false,code});
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const call=(f,command)=>boundedAdmin({db:f.db,origin:BUSINESS_ORIGIN,mode:'production-candidate',actor:syntheticOwner,command,restrictedVariantPreviewEnabled:true,now:1797984000000});
export function enableRestrictedSyntheticFixture(scenarios){
 for(const f of Object.values(scenarios)){
  // Each scenario owns a new in-memory fixture created by makeScenarios.
  for(const q of restrictedVariantPreviewSchema)f.sql.exec(q);
  f.sql.prepare('INSERT INTO qa_restricted_variant_scope VALUES(1,?,?)').run(restrictedVariantPreviewMarker,syntheticOwner.uid);
 }
}
export async function inspectRestrictedSyntheticUI(f){
 const gate=await f.admin({type:'stock_recount_status'});
 if(!gate.ok||gate.checkoutEnabled!==0)return fail('gate_unconfirmed');
 const r=f.product();if(!r)return fail('catalog_unconfirmed');const p=JSON.parse(r.body);
 if(p.id!==P1||p.sku!==SKU)return fail('catalog_unconfirmed');
 // Only this fixed synthetic product; never return raw source items.
 const stocks=f.sql.prepare("SELECT s.variant_key,s.qty,s.version,c.receipt_id,c.counted FROM bo_stock s LEFT JOIN bo_stock_recount_confirmed c ON c.product_id=s.product_id AND c.variant_key=s.variant_key WHERE s.product_id=? ORDER BY s.variant_key").all(P1).map(x=>({...x}));
 const retired=f.sql.prepare('SELECT old_qty,old_version,op,metadata_version,colors FROM qa_restricted_variant_retired WHERE product_id=?').get(P1);
 if(retired){
  const recovery=await f.admin({type:'operation_recover',id:retired.op});if(!recovery.ok||recovery.previewOnly!==true||recovery.productId!==P1||recovery.sku!==SKU)return fail('conversion_receipt_unconfirmed');
  return {ok:true,restricted:true,syntheticOnly:true,checkout:'OFF',productId:P1,sku:SKU,name:p.name,metadataVersion:r.version,stocks,prior:null,history:null,receipt:{op:retired.op,oldMetadataVersion:retired.metadata_version,draft:JSON.parse(retired.colors),reviewRefs:[]},retired:{old_qty:retired.old_qty,old_version:retired.old_version,conversion_op:retired.op,old_recount:null}};
 }
 const review=await call(f,{type:'variant_topology_review',productId:P1,expectedSKU:SKU});
 if(!review.ok)return fail(review.code);
 return {ok:true,restricted:true,syntheticOnly:true,checkout:'OFF',productId:P1,sku:SKU,name:p.name,metadataVersion:review.metadataVersion,stocks,prior:null,history:{ok:review.eligible,requiredHistoricalReviews:[],blockers:review.blockers.map(code=>({orderId:'TEST restricted',code}))},receipt:null,retired:null};
}
export async function convertRestrictedSyntheticUI(f,c){
 const ks=['id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','expectedBlankQty','expectedRecount','colors','historicalReviews','confirmPhysicalCounts','confirmNoAutomaticHistoricalMapping'];
 if(!exact(c,ks)||c.productId!==P1||c.expectedSKU!==SKU||c.expectedBlankQty!==0||c.expectedRecount!==null||!Array.isArray(c.historicalReviews)||c.historicalReviews.length!==0||c.confirmPhysicalCounts!==true||c.confirmNoAutomaticHistoricalMapping!==true)return fail('restricted_variant_command_invalid');
 // Server-only mapping of fixed UI fields, not user-controlled flag/actor/db/SQL.
 return call(f,{type:'variant_topology_convert',id:c.id,productId:P1,expectedSKU:SKU,expectedMetadataVersion:c.expectedMetadataVersion,expectedStockVersion:c.expectedStockVersion,colors:c.colors,confirmPhysicalCounts:true,confirmNoHistoricalMapping:true});
}
