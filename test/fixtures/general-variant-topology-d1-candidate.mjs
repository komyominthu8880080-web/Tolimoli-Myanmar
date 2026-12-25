// TEST-ONLY production-shaped D1 prototype. No application import, no route,
// no setup executor. Existing v1 schema is immutable and not rewritten.
// A reviewed release would need real owner policy, schema migration approval,
// recovery integration, and a separate Live activation.
import {variantTopologySchema,variantTopologyMigrationPlan} from '../../server/business/variant-topology.mjs';
const V1='bo_variant_topology_',V2='bo_variant_general_';
const marker='bo-variant-general-depth-v2';
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('general_candidate_source_drift');return s.replace(a,b)};
function newSchema(sql){
 let s=sql.replaceAll(V1,V2).replaceAll('bo-variant-topology-depth-v1',marker)
   .replaceAll('variant_topology_convert','variant_topology_general_convert').replaceAll('variantConversion','generalVariantConversion');
 if(s.startsWith('CREATE TABLE '+V2+'control(')){
   s=once(s,'singleton INTEGER PRIMARY KEY CHECK(singleton=1)','singleton INTEGER NOT NULL CHECK(singleton=1)');
   s=once(s,'product_id TEXT NOT NULL,sku','product_id TEXT PRIMARY KEY,sku');
 }
 if(s.startsWith('CREATE TRIGGER '+V2+'approval_guard')||s.startsWith('CREATE TRIGGER '+V2+'receipt_guard')){
   // Enforce both audit generations. Any v1/v2 conversion or prior count must
   // remain ineligible; never reopen a retired blank row.
   s=once(s,'NOT EXISTS(SELECT 1 FROM '+V2+'retired WHERE product_id=t.pid)',
      'NOT EXISTS(SELECT 1 FROM '+V2+'retired WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM '+V1+'retired WHERE product_id=t.pid)');
   s=once(s,"'create_product','variant_topology_general_convert'","'create_product','variant_topology_convert','variant_topology_general_convert'");
 }
 if(s.startsWith('CREATE TRIGGER '+V2+'receipt_guard')){
   s=once(s,'(SELECT approved_aliases FROM '+V2+'control WHERE singleton=1)',
      "(SELECT approved_aliases FROM "+V2+"control WHERE product_id=json_extract(NEW.intent,'$.productId'))");
 }
 return s;
}
export const generalSchema=variantTopologySchema.map(newSchema);
export async function generalApprovalStatement(packet){
 const v1=await variantTopologyMigrationPlan(packet); // reuse exact packet validation
 const old=v1.statements.at(-1),args=old.params.slice();
 const digest=await hash({marker,scope:args[1],...packet});
 args[0]=marker;args[6]=digest;
 return {digest,sql:old.sql.replaceAll(V1,V2),params:args};
}
export const generalIntent=(packet,digest,id)=>({type:'variant_topology_general_convert',id,productId:packet.productId,expectedSKU:packet.sku,expectedMetadataVersion:packet.expectedMetadataVersion,expectedStockVersion:packet.expectedStockVersion,colors:packet.colors.map(x=>({counted:x.counted,name:x.name})),approvalDigest:digest,confirmNoHistoricalMapping:true,confirmPhysicalCounts:true});
export const generalPlan=(body,colors)=>({stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],generalVariantConversion:{oldBody:body,colors:colors.map(x=>({counted:x.counted,name:x.name}))}});
export const generalResult=(intent)=>({id:intent.id,productId:intent.productId,sku:intent.expectedSKU,metadataVersion:intent.expectedMetadataVersion+1,draftCounts:intent.colors.map(x=>({productId:intent.productId,variantKey:x.name,counted:x.counted,expectedVersion:0})),recountRequired:true,checkout:'OFF',variantTopologyGeneral:true,approvalDigest:intent.approvalDigest});
