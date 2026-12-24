// Dormant production-readiness candidate; never auto-installs schema or opens checkout.
import {BUSINESS_SCOPE,assertActor} from './release-gate.mjs';
const MARKER='bo-variant-topology-depth-v1',CONTROL='bo_variant_topology_control',RETIRED='bo_variant_topology_retired';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const sku=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(x);
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const color=x=>typeof x==='string'&&x===x.trim()&&x===x.normalize('NFC')&&x.length>0&&x.length<=120&&!/[\p{Cc}\p{Cf}]/u.test(x);
const qty=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const no=(status,code)=>({ok:false,status,code});
const list=x=>x.map(v=>"'"+v+"'").join(',');
const type=(a,p)=>"coalesce(json_type("+a+",'"+p+"'),'missing')";
const isArray=(a,p)=>type(a,p)+"='array'";
const optional=(a,p,types)=>type(a,p)+" IN ("+list(['missing','null',...types])+")";
const str=(a,p)=>type(a,p)+"='text'";
const integer=(a,p)=>type(a,p)+"='integer'";
const extract=(a,p)=>"json_extract("+a+",'"+p+"')";
const keysKnown=(a,ks)=>"NOT EXISTS(SELECT 1 FROM json_each("+a+") WHERE key NOT IN ("+list(ks)+"))";
const knownProduct=(a,p)=>"("+str(a,p)+" AND EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key="+extract(a,p)+" AND json_extract(d.body,'$.id')=d.key))";
const optionalSKU=(a)=>"("+optional(a,'$.sku',['text'])+" AND (coalesce("+extract(a,'$.sku')+",'')='' OR EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key="+extract(a,'$.id')+" AND json_extract(d.body,'$.sku')="+extract(a,'$.sku')+")))";
const variant=(a,p='$.variantKey')=>str(a,p);
const q=(a,p)=>"("+integer(a,p)+" AND "+extract(a,p)+" BETWEEN 0 AND 1000000)";
const positive=(a,p)=>"("+q(a,p)+" AND "+extract(a,p)+">0)";
let aliasSeq=0;
const arrValid=(a,p,check)=>{const j='v'+(++aliasSeq);return "("+isArray(a,p)+" AND NOT EXISTS(SELECT 1 FROM json_each("+a+",'"+p+"') "+j+" WHERE "+j+".type<>'object' OR NOT ("+check(j+'.value')+")))";};
const demandLine=a=>keysKnown(a,['productId','variantKey','qty'])+" AND "+knownProduct(a,'$.productId')+" AND "+variant(a)+" AND "+positive(a,'$.qty');
const receivedLine=a=>keysKnown(a,['productId','variantKey','sellable','damaged'])+" AND "+knownProduct(a,'$.productId')+" AND "+variant(a)+" AND "+q(a,'$.sellable')+" AND "+q(a,'$.damaged');
const bundleLine=a=>keysKnown(a,['id','sku','name','color','qty','price','cost'])+" AND "+knownProduct(a,'$.id')+" AND "+optionalSKU(a)+" AND "+optional(a,'$.color',['text'])+" AND ("+optional(a,'$.qty',[])+" OR "+positive(a,'$.qty')+")";
// Balance associative predicates to keep SQLite's expression tree bounded.
const combine=(xs,join)=>xs.length===1?xs[0]:'('+combine(xs.slice(0,Math.floor(xs.length/2)),join)+join+combine(xs.slice(Math.floor(xs.length/2)),join)+')';
const and=(...xs)=>combine(xs,' AND '),or=(...xs)=>combine(xs,' OR ');
const itemLine=(a,historical=false)=>and(keysKnown(a,['id','sku','name','qty','color','price','cost','isCombo','bundleItems','cartKey','image','thumb']),or(optional(a,'$.cartKey',[]),and(str(a,'$.cartKey'),or(extract(a,'$.cartKey')+"="+extract(a,'$.id'),and(str(a,'$.color'),extract(a,'$.cartKey')+"="+extract(a,'$.id')+"||'_'||"+extract(a,'$.color'))))),optional(a,'$.image',['text']),optional(a,'$.thumb',['text']),positive(a,'$.qty'),optional(a,'$.color',['text']),or(and("coalesce("+extract(a,'$.isCombo')+",0)=0",...(historical?[str(a,'$.id'),optional(a,'$.sku',['text'])]:[knownProduct(a,'$.id'),optionalSKU(a)]),optional(a,'$.bundleItems',[])),and(type(a,'$.isCombo')+"='true'",str(a,'$.id'),isArray(a,'$.bundleItems'),"json_array_length("+a+",'$.bundleItems')=2","(SELECT count(DISTINCT json_extract(value,'$.id')) FROM json_each("+a+",'$.bundleItems'))=2")));
const bundleRowsValid=a=>{
 const i='v'+(++aliasSeq),b='v'+(++aliasSeq);
 // Equivalent to the nested arrValid(bundleItems) for every valid combo;
 // flattened at order level so the inner JSON/product checks do not inherit
 // all of the parent item validation expression depth.
 return "NOT EXISTS(SELECT 1 FROM json_each("+a+",'$.items') "+i+",json_each("+i+".value,'$.bundleItems') "+b+" WHERE "+type(i+".value",'$.isCombo')+"='true' AND ("+b+".type<>'object' OR NOT ("+bundleLine(b+".value")+")))";
};
const gift=a=>keysKnown(a,['id','sku','name','color','qty','price','cost'])+" AND "+knownProduct(a,'$.id')+" AND "+optionalSKU(a)+" AND "+optional(a,'$.color',['text'])+" AND ("+optional(a,'$.qty',[])+" OR "+positive(a,'$.qty')+")";
// Unknown historical fields/shape deliberately block the entire scan. The
// known fields below come from the exact authoritative quote and Admin order
// projection. Do not expand guesses about old import formats.
const ORDER_KEYS=['id','customer','phone','address','specialNote','items','subTotal','subtotal','discount','discountAmount','deliveryFee','deliFee','deliveryService','township','busGate','busGateDetails','taxiFeeAtDelivery','payment','paymentState','total','walletUsed','pointsUsed','vipDiscount','couponDiscount','vipDelivery','couponDelivery','couponCode','focGift','plainCodVerified','status','serverVerifiedAt','paymentProof','codCollected','returnStatus','returnFinancialReview','returnSellable','returnDamaged','createdAt','updatedAt','date','timestamp','orderDate','note','deliveryNote','createdAtFormatted','deliveryType','slipUrl','trxId','busLineName','logisticsInfo','telegramUser','voucherImgUrl','voucherNo','cancelRemark','stationAddress','stationPhone'];
const orderComponents=(a,historical=false)=>[type(a,'$')+"='object'",keysKnown(a,ORDER_KEYS),"NOT EXISTS(SELECT 1 FROM json_each("+a+") WHERE type IN ('object','array') AND key NOT IN ('items','focGift','busGate','busGateDetails','paymentProof'))",arrValid(a,'$.items',x=>itemLine(x,historical)),"json_array_length("+a+",'$.items')>0",bundleRowsValid(a),or(optional(a,'$.focGift',[]),and(type(a,'$.focGift')+"='object'",gift(extract(a,'$.focGift'))))];

const validOrder=(a,historical=false)=>and(...orderComponents(a,historical));
const stockLine=a=>keysKnown(a,['productId','variantKey','delta','reason','expectedVersion'])+" AND "+knownProduct(a,'$.productId')+" AND "+variant(a)+" AND "+integer(a,'$.delta')+" AND "+str(a,'$.reason')+" AND "+optional(a,'$.expectedVersion',['integer']);
const variantAddLine=a=>knownProduct(a,'$.productId')+" AND "+variant(a);
const createLine=a=>knownProduct(a,'$.id');
const adminOrder=a=>keysKnown(a,['id','version','beforeStatus','status','body','received','newDemand'])+" AND "+type(a,'$.body')+"='object' AND "+isArray(a,'$.received')+" AND "+optional(a,'$.newDemand',['array']);
const legacyState=a=>keysKnown(a,['status','paymentReview','demand','received','returnStatus','returnFinancialReview','settledAmount','openingTreatment','at','evidence','historicalResolution','lastReturnReason'])+" AND "+arrValid(a,'$.demand',demandLine)+" AND "+arrValid(a,'$.received',receivedLine);
const active="(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='"+BUSINESS_SCOPE+"') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))";
const gate=active+" AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0)";
const targetRef=a=>"EXISTS(SELECT 1 FROM json_tree("+a+") j WHERE (j.type='text' AND lower(trim(j.atom)) IN (lower(t.pid),lower(t.sku))) OR (j.type='text' AND lower(j.key) IN ('cartkey','cart_key') AND (instr(lower(j.atom),lower(t.pid)||'_')>0 OR instr(lower(j.atom),lower(t.sku)||'_')>0)) OR (typeof(j.key)='text' AND (instr(lower(j.key),lower(t.pid))>0 OR instr(lower(j.key),lower(t.sku))>0)))";

const zeroAliases="[]";
const aliasKey=(a,k)=>extract(a,'$.'+k);
const aliasMatch=(line,a)=>extract(line,'$.id')+'='+aliasKey(a,'oldId')+' AND '+extract(line,'$.sku')+'='+aliasKey(a,'oldSku');
const aliasCurrent=(a)=>"EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key="+aliasKey(a,'currentId')+" AND json_extract(d.body,'$.id')=d.key AND json_extract(d.body,'$.sku')="+aliasKey(a,'currentSku')+")";
const skuCount=(a)=>"(SELECT count(*) FROM bo_documents d WHERE d.kind='product' AND lower(trim(json_extract(d.body,'$.sku')))=lower("+a+"))";
const idCount=(a)=>"(SELECT count(*) FROM bo_documents d WHERE d.kind='product' AND lower(trim(d.key))=lower("+a+"))";
const notTarget=(x)=>"lower(trim("+x+")) NOT IN(lower(t.pid),lower(t.sku))";
const aliasComponents=a=>[
 keysKnown(a,['oldId','oldSku','currentId','currentSku','count']),
 ...['oldId','oldSku','currentId','currentSku'].flatMap(k=>[str(a,'$.'+k),"length("+aliasKey(a,k)+") BETWEEN 1 AND 120",notTarget(aliasKey(a,k))]),
 positive(a,'$.count'),aliasCurrent(a),skuCount(aliasKey(a,'currentSku'))+"=1",idCount(aliasKey(a,'currentId'))+"=1",
 or(and(aliasKey(a,'oldId')+"="+aliasKey(a,'currentId'),aliasKey(a,'oldSku')+"<>"+aliasKey(a,'currentSku'),skuCount(aliasKey(a,'oldSku'))+"=0",idCount(aliasKey(a,'oldSku'))+"=0"),
 and(aliasKey(a,'oldId')+"<>"+aliasKey(a,'currentId'),aliasKey(a,'oldSku')+"="+aliasKey(a,'currentSku'),idCount(aliasKey(a,'oldId'))+"=0",skuCount(aliasKey(a,'oldId'))+"=0")),
 "(SELECT count(*) FROM bo_orders o,json_each(o.body,'$.items') i WHERE o.historical=1 AND "+aliasMatch('i.value',a)+")="+aliasKey(a,'count'),
 "(SELECT count(*) FROM json_each(t.aliases) u WHERE "+aliasMatch("json_object('id',json_extract(u.value,'$.oldId'),'sku',json_extract(u.value,'$.oldSku'))",a)+")=1"
];
const aliasValid=a=>and(...aliasComponents(a));
const aliasShape="json_type(t.aliases)='array' AND json_array_length(t.aliases)<=20 AND NOT EXISTS(SELECT 1 FROM json_each(t.aliases) a WHERE a.type<>'object' OR NOT ("+aliasValid('a.value')+"))";
const historicalIdentity="NOT EXISTS(SELECT 1 FROM bo_orders o,json_each(o.body,'$.items') i WHERE o.historical=1 AND coalesce(json_extract(i.value,'$.isCombo'),0)=0 AND NOT (("+knownProduct('i.value','$.id')+" AND "+optionalSKU('i.value')+") OR EXISTS(SELECT 1 FROM json_each(t.aliases) a WHERE "+aliasMatch('i.value','a.value')+")))";

const compareTarget=a=>"lower(trim("+a+"))=lower(t.pid)";
// A single shared SQL guard reads bounded structural fields and emits booleans
// only; neither preflight nor conversion stores/returns unrelated order data.
const conditions={
 gate_unconfirmed:gate,
 catalog_unconfirmed:"EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key=t.pid AND d.version=t.mv AND d.body=t.oldBody AND json_extract(d.body,'$.id')=t.pid AND json_extract(d.body,'$.sku')=t.sku AND coalesce(json_extract(d.body,'$.stockArchived'),0)=0 AND "+['colors','variants','colorVariants'].map(k=>"("+optional('d.body','$.'+k,[])+" OR ("+isArray('d.body','$.'+k)+" AND json_array_length(d.body,'$."+k+"')=0))").join(' AND ')+") AND (SELECT count(*) FROM bo_documents d WHERE d.kind='product' AND lower(trim(json_extract(d.body,'$.sku')))=lower(t.sku))=1 AND NOT EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND (coalesce(json_type(d.body,'$.sku'),'missing') NOT IN ('missing','null','text') OR json_extract(d.body,'$.sku') GLOB '*[^A-Za-z0-9_=()-]*' OR (json_extract(d.body,'$.sku') GLOB '*[=()]*' AND (SELECT count(*) FROM bo_documents e WHERE e.kind='product' AND lower(trim(json_extract(e.body,'$.sku')))=lower(trim(json_extract(d.body,'$.sku'))))<>1)))",
 original_blank_unconfirmed:"(SELECT count(*) FROM bo_stock WHERE product_id=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_stock WHERE product_id=t.pid AND variant_key='' AND qty=0 AND version=1 AND version=t.sv) AND EXISTS(SELECT 1 FROM bo_opening_movements WHERE product_id=t.pid AND variant_key='' AND opening_qty=0) AND (SELECT count(*) FROM bo_opening_movements WHERE product_id=t.pid)=1 AND (SELECT count(*) FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid AND json_extract(c.value,'$.variantKey')='' AND json_type(c.value,'$.qty')='integer' AND json_extract(c.value,'$.qty')=0) AND NOT EXISTS(SELECT 1 FROM bo_stock_recount_confirmed WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=t.pid)",
 prior_stock_evidence:"NOT EXISTS(SELECT 1 FROM bo_movements WHERE "+compareTarget('product_id')+") AND NOT EXISTS(SELECT 1 FROM bo_admin_movements WHERE "+compareTarget('product_id')+") AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE "+['stock','variantAdd','create'].map(k=>targetRef("json_extract(a.plan,'$."+k+"')")).join(' OR ')+" OR ((json_extract(a.intent,'$.type') IN ('adjust','count','create_product','variant_topology_convert') OR (json_extract(a.intent,'$.type')='catalog_edit' AND coalesce(json_array_length(a.intent,'$.counts'),0)>0)) AND "+targetRef('a.intent')+"))",
 reference_scan_shape_unconfirmed:"(SELECT count(*) FROM bo_orders)<=5000 AND (SELECT count(*) FROM bo_receipts)<=5000 AND (SELECT count(*) FROM bo_admin_receipts)<=20000 AND NOT EXISTS(SELECT 1 FROM bo_orders o WHERE length(o.body)>200000 OR (o.historical=0 AND NOT ("+validOrder('o.body')+")) OR (o.historical=1 AND NOT ("+validOrder('o.body',true)+")) OR o.historical NOT IN (0,1)) AND NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE length(r.order_json)>200000 OR NOT ("+validOrder('r.order_json')+" AND "+arrValid("json_object('value',json(r.demand))",'$.value',demandLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_orders o WHERE historical=0 AND (NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE r.id=o.id) OR NOT EXISTS(SELECT 1 FROM bo_order_state s WHERE s.id=o.id))) AND NOT EXISTS(SELECT 1 FROM bo_order_state s WHERE NOT ("+arrValid("json_object('value',json(s.received))",'$.value',receivedLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_order_demand_override o WHERE NOT ("+arrValid("json_object('value',json(o.demand))",'$.value',demandLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_legacy_state l WHERE NOT ("+legacyState('l.state')+")) AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE length(a.plan)>500000 OR NOT ("+arrValid('a.plan','$.stock',stockLine)+" AND "+arrValid('a.plan','$.orders',adminOrder)+" AND "+arrValid('a.plan','$.variantAdd',variantAddLine)+" AND "+arrValid('a.plan','$.create',createLine)+" AND ("+optional('a.plan','$.legacy',[])+" OR ("+type('a.plan','$.legacy.state')+"='object'))))",
 any_order_or_return_reference:"NOT EXISTS(SELECT 1 FROM bo_orders o WHERE "+targetRef('o.body')+") AND NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE "+targetRef('r.order_json')+" OR "+targetRef('r.demand')+" OR "+targetRef('r.intent')+") AND NOT EXISTS(SELECT 1 FROM bo_order_state s WHERE "+targetRef('s.received')+") AND NOT EXISTS(SELECT 1 FROM bo_order_demand_override o WHERE "+targetRef('o.demand')+") AND NOT EXISTS(SELECT 1 FROM bo_legacy_state l WHERE "+targetRef('l.state')+") AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE "+targetRef("json_extract(a.plan,'$.orders')")+" OR "+targetRef("json_extract(a.plan,'$.legacy')")+" OR ((lower(json_extract(a.intent,'$.type')) LIKE '%order%' OR lower(json_extract(a.intent,'$.type')) LIKE '%return%' OR lower(json_extract(a.intent,'$.type')) LIKE 'legacy_%') AND "+targetRef('a.intent')+"))",
 config_dependency_or_unknown:"NOT EXISTS(SELECT 1 FROM bo_documents d WHERE (d.kind IN ('config','combo') OR (d.kind='product' AND d.key<>t.pid)) AND "+targetRef('d.body')+") AND NOT EXISTS(SELECT 1 FROM bo_documents c WHERE c.kind='combo' AND NOT ("+knownProduct('c.body','$.mainProductId')+" AND "+knownProduct('c.body','$.bundleProductId')+")) AND NOT EXISTS(SELECT 1 FROM bo_documents c WHERE c.kind='config' AND c.key='foc_campaign_settings' AND NOT ("+optional('c.body','$.gifts',['array','object'])+" AND NOT EXISTS(SELECT 1 FROM json_each(c.body,'$.gifts') x WHERE x.type<>'object' OR NOT ("+knownProduct('x.value','$.productId')+" AND "+optional('x.value','$.variant',['text'])+"))))"
};
// The admin-plan order body check is a separate, equally mandatory scan;
// adminOrder still enforces its container keys/body/return/demand structure.
// Balance only the known top-level AND chain (each term is count/NOT EXISTS,
// never a top-level BETWEEN). Preserve every conjunct and SQL literal.
function shapeConjuncts(text){
 const parts=[];let depth=0,quoted=false,start=0;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==="'"){if(quoted&&text[i+1]==="'"){i++;continue;}quoted=!quoted;continue;}
  if(quoted)continue;if(c==='(')depth++;else if(c===')')depth--;
  if(depth===0&&text.slice(i,i+5)===' AND '){parts.push(text.slice(start,i));i+=4;start=i+1;}
 }
 if(quoted||depth!==0)throw Error('shape_query_generator_invalid');
 parts.push(text.slice(start));return parts;
}
const adminPlanRows="FROM bo_admin_receipts a,json_each(a.plan,'$.orders') p";
const shapeParts=[
 ...shapeConjuncts(conditions.reference_scan_shape_unconfirmed),
 aliasShape,historicalIdentity,
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE NOT ("+validOrder(extract('p.value','$.body'))+"))",
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE NOT ("+arrValid('p.value','$.received',receivedLine)+"))",
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE "+type('p.value','$.newDemand')+"='array' AND NOT ("+arrValid('p.value','$.newDemand',demandLine)+"))",
 "NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE "+type('a.plan','$.legacy.state')+"='object' AND NOT ("+legacyState(extract('a.plan','$.legacy.state'))+"))"
];
conditions.reference_scan_shape_unconfirmed=and(...shapeParts);
const names=Object.keys(conditions);
const shapeNames=['orders_size','receipts_size','admin_receipts_size','order_body_shape','original_receipt_shape','active_order_pairing','active_received_shape','demand_override_shape','legacy_state_shape','admin_plan_container_shape','legacy_alias_manifest_unconfirmed','historical_identity_unconfirmed','admin_order_body_shape','admin_order_received_shape','admin_order_demand_shape','admin_legacy_state_shape'];
const query=(values,{beforeInstall=false,shapeOnly=false}={})=>{
 const terms=shapeOnly?shapeNames.map((k,i)=>[k,shapeParts[i]]):names.map(k=>[k,beforeInstall&&k==='original_blank_unconfirmed'?conditions[k].replace(" AND NOT EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=t.pid)",""):conditions[k]]);
 return "WITH t(pid,sku,mv,sv,oldBody,aliases) AS (SELECT "+values+") SELECT "+terms.map(([k,v])=>"CASE WHEN "+v+" THEN 1 ELSE 0 END AS "+k).join(',')+" FROM t";
};

const digestOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ownerId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!x.startsWith('guest_')&&!x.startsWith('google_');
const op=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const same=(a,b)=>canonical(a)===canonical(b);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const colorsOk=x=>Array.isArray(x)&&x.length>=1&&x.length<=20&&x.every(r=>exact(r,['name','counted'])&&color(r.name)&&qty(r.counted))&&new Set(x.map(r=>r.name.toLocaleLowerCase('en-US'))).size===x.length;
const aliasesOk=x=>Array.isArray(x)&&x.length<=20&&x.every(a=>exact(a,['oldId','oldSku','currentId','currentSku','count'])&&id(a.oldId)&&sku(a.oldSku)&&id(a.currentId)&&/^[A-Za-z0-9][A-Za-z0-9_=()\-]{0,119}$/.test(a.currentSku)&&qty(a.count)&&a.count>0&&((a.oldId===a.currentId)!==(a.oldSku===a.currentSku)))&&new Set(x.map(a=>a.oldId+'\u0000'+a.oldSku)).size===x.length;
const approvalKeys=['productId','sku','expectedMetadataVersion','expectedStockVersion','colors','ownerUid','sourceSha','backupSha','reviewedCommit','ownerApprovalSha','approvedAt','legacyAliases'];
const approvalOk=a=>exact(a,approvalKeys)&&id(a.productId)&&sku(a.sku)&&int(a.expectedMetadataVersion)&&a.expectedStockVersion===1&&colorsOk(a.colors)&&aliasesOk(a.legacyAliases)&&ownerId(a.ownerUid)&&digestOk(a.sourceSha)&&digestOk(a.backupSha)&&/^[a-f0-9]{40}$/.test(a.reviewedCommit||'')&&digestOk(a.ownerApprovalSha)&&Number.isSafeInteger(a.approvedAt)&&a.approvedAt>0;
const stamp=a=>({marker:MARKER,scope:BUSINESS_SCOPE,...a});
const markerValues="NEW.product_id,NEW.sku,NEW.metadata_version,NEW.stock_version,NEW.product_body,NEW.approved_aliases";
const receiptValues=["json_extract(NEW.intent,'$.productId')","json_extract(NEW.intent,'$.expectedSKU')","json_extract(NEW.intent,'$.expectedMetadataVersion')","json_extract(NEW.intent,'$.expectedStockVersion')","json_extract(NEW.plan,'$.variantConversion.oldBody')","(SELECT approved_aliases FROM "+CONTROL+" WHERE singleton=1)"].join(',');
const whenQuery=values=>"SELECT CASE "+names.map(k=>"WHEN "+k+"<>1 THEN RAISE(ABORT,'"+k+"')").join(' ')+" END FROM ("+query(values)+");";
const sqlColorBad=(expr)=>"json_type("+expr+")<>'array' OR json_array_length("+expr+") NOT BETWEEN 1 AND 20 OR EXISTS(SELECT 1 FROM json_each("+expr+") c WHERE c.type<>'object' OR NOT ("+keysKnown('c.value',['name','counted'])+") OR coalesce(json_type(c.value,'$.name'),'missing')<>'text' OR trim(json_extract(c.value,'$.name'))<>json_extract(c.value,'$.name') OR length(json_extract(c.value,'$.name')) NOT BETWEEN 1 AND 120 OR coalesce(json_type(c.value,'$.counted'),'missing')<>'integer' OR json_extract(c.value,'$.counted') NOT BETWEEN 0 AND 1000000) OR (SELECT count(DISTINCT lower(json_extract(value,'$.name'))) FROM json_each("+expr+"))<>json_array_length("+expr+")";
// Exact additive namespace, not in base/boundary schema. Installed only in a
// separately approved D1 batch after a fresh verified backup and read-only
// eligibility diagnosis. The immutable singleton authorizes one target/proposal.
export const variantTopologySchema=[
 "CREATE TABLE "+CONTROL+"(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='"+MARKER+"'),scope TEXT NOT NULL CHECK(scope='"+BUSINESS_SCOPE+"'),source_sha TEXT NOT NULL CHECK(length(source_sha)=64),backup_sha TEXT NOT NULL CHECK(length(backup_sha)=64),reviewed_commit TEXT NOT NULL CHECK(length(reviewed_commit)=40),owner_approval_sha TEXT NOT NULL CHECK(length(owner_approval_sha)=64),approval_digest TEXT NOT NULL CHECK(length(approval_digest)=64),approved_at INTEGER NOT NULL CHECK(approved_at>0),owner_uid TEXT NOT NULL,product_id TEXT NOT NULL,sku TEXT NOT NULL,metadata_version INTEGER NOT NULL CHECK(metadata_version>=0),stock_version INTEGER NOT NULL CHECK(stock_version=1),approved_colors TEXT NOT NULL CHECK(json_valid(approved_colors)),product_body TEXT NOT NULL CHECK(json_valid(product_body)),approved_aliases TEXT NOT NULL CHECK(json_valid(approved_aliases)))",
 "CREATE TABLE "+RETIRED+"(product_id TEXT PRIMARY KEY,variant_key TEXT NOT NULL CHECK(variant_key=''),old_qty INTEGER NOT NULL CHECK(old_qty=0),old_version INTEGER NOT NULL CHECK(old_version=1),old_body TEXT NOT NULL CHECK(json_valid(old_body)),op TEXT NOT NULL UNIQUE REFERENCES bo_admin_receipts(id),metadata_version INTEGER NOT NULL,colors TEXT NOT NULL CHECK(json_valid(colors)),approval_digest TEXT NOT NULL,at_ms INTEGER NOT NULL)",
 "CREATE TRIGGER bo_variant_topology_approval_guard BEFORE INSERT ON "+CONTROL+" BEGIN "+
 "SELECT CASE WHEN NEW.marker<>'"+MARKER+"' OR NEW.scope<>'"+BUSINESS_SCOPE+"' OR NOT EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND source_sha=NEW.source_sha) OR "+sqlColorBad('NEW.approved_colors')+" THEN RAISE(ABORT,'variant_topology_approval_unconfirmed') END; "+whenQuery(markerValues)+" END",
 "CREATE TRIGGER bo_variant_topology_receipt_guard BEFORE INSERT ON bo_admin_receipts WHEN json_extract(NEW.intent,'$.type')='variant_topology_convert' OR json_type(NEW.plan,'$.variantConversion') IS NOT NULL BEGIN "+
 "SELECT CASE WHEN coalesce(json_extract(NEW.intent,'$.type'),'')<>'variant_topology_convert' OR coalesce(json_extract(NEW.intent,'$.id'),'')<>NEW.id OR NOT ("+keysKnown('NEW.intent',['type','id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors','approvalDigest','confirmNoHistoricalMapping','confirmPhysicalCounts'])+") OR coalesce(json_type(NEW.plan,'$.variantConversion'),'missing')<>'object' OR NOT ("+keysKnown('NEW.plan',['stock','docs','orders','create','guards','variantAdd','variantConversion'])+") OR NOT ("+keysKnown("json_extract(NEW.plan,'$.variantConversion')",['oldBody','colors'])+") OR coalesce(json_type(NEW.plan,'$.variantConversion.oldBody'),'missing')<>'text' OR coalesce(json_type(NEW.plan,'$.variantConversion.colors'),'missing')<>'array' OR coalesce(json_extract(NEW.intent,'$.confirmNoHistoricalMapping'),0)<>1 OR coalesce(json_extract(NEW.intent,'$.confirmPhysicalCounts'),0)<>1 OR coalesce(json_type(NEW.intent,'$.colors'),'missing')<>'array' OR "+sqlColorBad("json_extract(NEW.intent,'$.colors')")+" OR json_extract(NEW.plan,'$.variantConversion.colors')<>json_extract(NEW.intent,'$.colors') OR "+['stock','docs','orders','create','guards','variantAdd'].map(k=>"coalesce(json_array_length(NEW.plan,'$."+k+"'),-1)<>0").join(' OR ')+" THEN RAISE(ABORT,'variant_topology_command_invalid') END; "+
 "SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM "+CONTROL+" a JOIN bo_release_gate g ON g.singleton=1 AND g.source_sha=a.source_sha WHERE a.singleton=1 AND a.owner_uid=NEW.uid AND a.product_id=json_extract(NEW.intent,'$.productId') AND a.sku=json_extract(NEW.intent,'$.expectedSKU') AND a.metadata_version=json_extract(NEW.intent,'$.expectedMetadataVersion') AND a.stock_version=json_extract(NEW.intent,'$.expectedStockVersion') AND a.approved_colors=json_extract(NEW.intent,'$.colors') AND a.approval_digest=json_extract(NEW.intent,'$.approvalDigest') AND a.product_body=json_extract(NEW.plan,'$.variantConversion.oldBody')) THEN RAISE(ABORT,'variant_topology_approval_unconfirmed') END; "+whenQuery(receiptValues)+" END",
 "CREATE TRIGGER bo_variant_topology_apply AFTER INSERT ON bo_admin_receipts WHEN json_extract(NEW.intent,'$.type')='variant_topology_convert' BEGIN "+
 "INSERT INTO "+RETIRED+" SELECT json_extract(NEW.intent,'$.productId'),'',0,1,json_extract(NEW.plan,'$.variantConversion.oldBody'),NEW.id,json_extract(NEW.intent,'$.expectedMetadataVersion'),json_extract(NEW.intent,'$.colors'),json_extract(NEW.intent,'$.approvalDigest'),NEW.at_ms; "+
 "DELETE FROM bo_stock WHERE product_id=json_extract(NEW.intent,'$.productId') AND variant_key=''; "+
 "UPDATE bo_documents SET body=json_set(body,'$.colors',json((SELECT json_group_array(json_extract(value,'$.name')) FROM json_each(NEW.intent,'$.colors')))),version=version+1 WHERE kind='product' AND key=json_extract(NEW.intent,'$.productId'); "+
 "INSERT INTO bo_stock SELECT json_extract(NEW.intent,'$.productId'),json_extract(value,'$.name'),0,0 FROM json_each(NEW.intent,'$.colors'); END",
 ...[CONTROL,RETIRED].flatMap(table=>['UPDATE','DELETE'].map(action=>"CREATE TRIGGER "+table+"_no_"+action.toLowerCase()+" BEFORE "+action+" ON "+table+" BEGIN SELECT RAISE(ABORT,'immutable_variant_topology_evidence'); END"))
];
export const variantTopologyErrorCodes=names.concat('variant_topology_command_invalid','variant_topology_approval_unconfirmed','variant_topology_schema_unconfirmed');
const normalizeSql=s=>String(s??'').trim().replace(/;$/,'').replace(/\s+/g,' ');
const expectedObjects=variantTopologySchema.map(sql=>{const m=/^CREATE (TABLE|TRIGGER) ([a-z_]+)/.exec(sql);return {name:m[2],type:m[1].toLowerCase(),sql:normalizeSql(sql)};}).sort((a,b)=>a.name.localeCompare(b.name));
export async function topologyNamespace(db){
 const rows=(await db.prepare("SELECT name,type,sql FROM sqlite_master WHERE name GLOB 'bo_variant_topology_*' ORDER BY name").all()).results;
 if(!Array.isArray(rows))return 'conflict';if(rows.length===0)return 'empty';
 const actual=rows.map(r=>({name:r.name,type:r.type,sql:normalizeSql(r.sql)})).sort((a,b)=>a.name.localeCompare(b.name));
 return same(actual,expectedObjects)?'installed':'conflict';
}
// Generates immutable approval packet + exact additive statements, but never
// executes them, and requires a human-reviewed backup/source/owner approval.
export async function variantTopologyMigrationPlan(a){
 if(!approvalOk(a))throw Error('variant_topology_approval_unconfirmed');
 const approvalDigest=await hash(stamp(a));
 const rows=[...variantTopologySchema.map(sql=>({sql,params:[]})),{sql:"INSERT INTO "+CONTROL+" VALUES(1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,(SELECT body FROM bo_documents WHERE kind='product' AND key=?),?)",params:[MARKER,BUSINESS_SCOPE,a.sourceSha,a.backupSha,a.reviewedCommit,a.ownerApprovalSha,approvalDigest,a.approvedAt,a.ownerUid,a.productId,a.sku,a.expectedMetadataVersion,a.expectedStockVersion,canonical(a.colors),a.productId,canonical(a.legacyAliases)]}];
 return {marker:MARKER,approvalDigest,schemaSha:await hash(variantTopologySchema),statements:rows,reviewedCommit:a.reviewedCommit,productId:a.productId,sku:a.sku,checkoutMustRemainOff:true};
}
// For narrowly authorized read-only operator diagnosis BEFORE schema install.
// Returns only gate/category booleans. No order IDs, names, bodies or row data.
export function variantTopologyDiagnosticQueries({productId,expectedSKU,expectedMetadataVersion,expectedStockVersion,legacyAliases=[]}={}){
 if(!id(productId)||!sku(expectedSKU)||!int(expectedMetadataVersion)||expectedStockVersion!==1||!aliasesOk(legacyAliases))throw Error('variant_topology_command_invalid');
 const values="?,?,?,1,(SELECT body FROM bo_documents WHERE kind='product' AND key=?),?",params=[productId,expectedSKU,expectedMetadataVersion,productId,canonical(legacyAliases)];
 return [ {sql:query(values,{beforeInstall:true}),params}, {sql:query(values,{beforeInstall:true,shapeOnly:true}),params} ];
}

export function variantTopologyCompactDiagnostics({productId,expectedSKU,expectedMetadataVersion,expectedStockVersion,legacyAliases=[]}={}){
 variantTopologyDiagnosticQueries({productId,expectedSKU,expectedMetadataVersion,expectedStockVersion,legacyAliases});
 const params=[productId,expectedSKU,expectedMetadataVersion,productId,canonical(legacyAliases)];
 const prefix="WITH t(pid,sku,mv,sv,oldBody,aliases) AS (SELECT ?,?,?,1,(SELECT body FROM bo_documents WHERE kind='product' AND key=?),?) SELECT ";
 const parts=[];
 const push=(category,pieces)=>{
   let group=[],part=0;const emit=()=>{if(group.length){parts.push({category,part:++part,sql:prefix+"CASE WHEN "+and(...group)+" THEN 1 ELSE 0 END AS pass FROM t",params});group=[];}};
   for(const x of pieces){if(group.length&&prefix.length+and(...group,x).length>2600)emit();group.push(x);}emit();
 };
 for(const k of names)if(k!=='reference_scan_shape_unconfirmed'){
  const cond=k==='original_blank_unconfirmed'?conditions[k].replace(" AND NOT EXISTS(SELECT 1 FROM bo_variant_topology_retired WHERE product_id=t.pid)",""):conditions[k];
  push(k,shapeConjuncts(cond));
 }
 // Each split is a conjunct of the exact shape condition, so conjunction of
 // returned flags equals the corresponding atomic runtime/trigger guard.
 for(let i=0;i<shapeNames.length;i++){
  const k=shapeNames[i];
  if(k==='order_body_shape'){
   push(k,["NOT EXISTS(SELECT 1 FROM bo_orders o WHERE length(o.body)>200000 OR o.historical NOT IN(0,1))",
   ...[false,true].flatMap(hist=>orderComponents('o.body',hist).map(x=>"NOT EXISTS(SELECT 1 FROM bo_orders o WHERE o.historical="+Number(hist)+" AND NOT ("+x+"))"))]);
  }else if(k==='original_receipt_shape'){
   push(k,["NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE length(r.order_json)>200000)",
   ...orderComponents('r.order_json',false).map(x=>"NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE NOT ("+x+"))"),
   "NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE NOT ("+arrValid("json_object('value',json(r.demand))",'$.value',demandLine)+"))"]);
  }else if(k==='admin_order_body_shape')push(k,orderComponents(extract('p.value','$.body'),false).map(x=>"NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE NOT ("+x+"))"));
  else if(k==='legacy_alias_manifest_unconfirmed')push(k,["json_type(t.aliases)='array'","json_array_length(t.aliases)<=20","NOT EXISTS(SELECT 1 FROM json_each(t.aliases) a WHERE a.type<>'object')",...aliasComponents('a.value').map(x=>"NOT EXISTS(SELECT 1 FROM json_each(t.aliases) a WHERE NOT ("+x+"))")]);
  else push(k,shapeConjuncts(shapeParts[i]));
 }
 return parts;
}
export function variantTopologyPolicy(env,actor){
 if(env.BUSINESS_VARIANT_TOPOLOGY_REVIEW_READY!=='1'||!assertActor(actor,'owner')||actor.uid!==env.BUSINESS_OWNER_UID||!ownerId(actor.uid)||!id(env.BUSINESS_VARIANT_TOPOLOGY_PRODUCT_ID)||!sku(env.BUSINESS_VARIANT_TOPOLOGY_SKU))return null;
 return Object.freeze({ownerUid:actor.uid,productId:env.BUSINESS_VARIANT_TOPOLOGY_PRODUCT_ID,sku:env.BUSINESS_VARIANT_TOPOLOGY_SKU,reviewEnabled:true,convertEnabled:env.BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY==='1'&&env.BUSINESS_UI_READY==='1',installEnabled:env.BUSINESS_VARIANT_TOPOLOGY_INSTALL_READY==='1'&&env.BUSINESS_VARIANT_TOPOLOGY_CONVERT_READY!=='1'&&env.BUSINESS_UI_READY==='1',installPacket:env.BUSINESS_VARIANT_TOPOLOGY_APPROVAL_JSON,installDigest:env.BUSINESS_VARIANT_TOPOLOGY_APPROVAL_DIGEST});
}
export function variantTopologyTarget(policy,actor,productId,expectedSKU){return policy?.reviewEnabled===true&&assertActor(actor,'owner')&&actor.uid===policy.ownerUid&&ownerId(policy.ownerUid)&&id(policy.productId)&&sku(policy.sku)&&productId===policy.productId&&expectedSKU===policy.sku;}

async function configuredApproval(policy){
 if(!policy?.installEnabled||typeof policy.installPacket!=='string'||policy.installPacket.length>20000||!digestOk(policy.installDigest))return null;
 try{const a=JSON.parse(policy.installPacket);if(!approvalOk(a)||a.ownerUid!==policy.ownerUid||a.productId!==policy.productId||a.sku!==policy.sku||await hash(stamp(a))!==policy.installDigest)return null;return a;}catch{return null;}
}
export async function installVariantTopology({db,actor,policy,command:c}){
 if(!variantTopologyTarget(policy,actor,c?.productId,c?.expectedSKU)||!policy.installEnabled||policy.convertEnabled)return no(403,'variant_topology_disabled');
 if(!exact(c,['type','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','approvalDigest','confirmInstall'])||c.type!=='variant_topology_install'||!digestOk(c.approvalDigest)||c.confirmInstall!==true||!int(c.expectedMetadataVersion)||c.expectedStockVersion!==1)return no(400,'variant_topology_command_invalid');
 try{
  const a=await configuredApproval(policy);if(!a||c.approvalDigest!==policy.installDigest||a.expectedMetadataVersion!==c.expectedMetadataVersion||a.expectedStockVersion!==c.expectedStockVersion)return no(409,'variant_topology_approval_unconfirmed');
  const ns=await topologyNamespace(db);
  if(ns==='installed'){const r=await marker(db,policy);const activeGate=await db.prepare('SELECT CASE WHEN '+gate+' THEN 1 ELSE 0 END AS pass').first();if(!r||r.approval_digest!==c.approvalDigest||activeGate?.pass!==1)return no(409,'variant_topology_approval_unconfirmed');return {ok:true,status:200,migrationReady:true,alreadyInstalled:true,approvalDigest:c.approvalDigest,checkout:'OFF'};}
  if(ns!=='empty')return no(409,'variant_topology_schema_unconfirmed');
  const r=await inspect(db,c,policy);if(!r.ok||!r.eligible||!r.installReady)return no(409,r.blockers?.[0]??r.code??'variant_topology_approval_unconfirmed');
  const plan=await variantTopologyMigrationPlan(a);
  try{await db.batch(plan.statements.map(x=>x.params.length?db.prepare(x.sql).bind(...x.params):db.prepare(x.sql)));}catch{
   // Possible lost response or concurrent identical install. Verify exact
   // immutable namespace and packet; no DDL or retry against partial state.
   if(await topologyNamespace(db)!=='installed')return no(409,'variant_topology_schema_unconfirmed');
  }
  if(await topologyNamespace(db)!=='installed')return no(409,'variant_topology_schema_unconfirmed');
  const m=await marker(db,policy);if(!m||m.approval_digest!==c.approvalDigest)return no(409,'variant_topology_approval_unconfirmed');
  return {ok:true,status:200,migrationReady:true,approvalDigest:c.approvalDigest,checkout:'OFF'};
 }catch{return no(409,'variant_topology_schema_unconfirmed');}
}
async function marker(db,policy){
 const r=await db.prepare("SELECT * FROM "+CONTROL+" WHERE singleton=1").first();if(!r||r.marker!==MARKER||r.scope!==BUSINESS_SCOPE||r.owner_uid!==policy.ownerUid||r.product_id!==policy.productId||r.sku!==policy.sku)return null;
 const a={productId:r.product_id,sku:r.sku,expectedMetadataVersion:r.metadata_version,expectedStockVersion:r.stock_version,colors:JSON.parse(r.approved_colors),ownerUid:r.owner_uid,sourceSha:r.source_sha,backupSha:r.backup_sha,reviewedCommit:r.reviewed_commit,ownerApprovalSha:r.owner_approval_sha,approvedAt:r.approved_at,legacyAliases:JSON.parse(r.approved_aliases)};
 if(!approvalOk(a)||canonical(a.colors)!==r.approved_colors||canonical(a.legacyAliases)!==r.approved_aliases||await hash(stamp(a))!==r.approval_digest)return null;
 const source=await db.prepare("SELECT source_sha FROM bo_release_gate WHERE singleton=1").first();return source?.source_sha===r.source_sha?{...r,colors:a.colors,legacyAliases:a.legacyAliases}:null;
}
async function inspect(db,c,policy){
 const ns=await topologyNamespace(db);if(ns==='conflict')return no(409,'variant_topology_schema_unconfirmed');
 const p=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
 if(!p)return no(409,'catalog_unconfirmed');
 const body=JSON.parse(p.body);if(body.sku!==c.expectedSKU)return no(409,'catalog_unconfirmed');
 const s=await db.prepare("SELECT qty,version FROM bo_stock WHERE product_id=? AND variant_key=''").bind(c.productId).first();
 let approval=null;if(ns==='installed'){approval=await marker(db,policy);if(!approval)return no(409,'variant_topology_approval_unconfirmed');}
 let config=ns==='empty'?await configuredApproval(policy):null;if(config){const activeSource=await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first();if(activeSource?.source_sha!==config.sourceSha)config=null;}
 const args=[c.productId,c.expectedSKU,c.expectedMetadataVersion,c.expectedStockVersion,p.body,canonical(approval?.legacyAliases??config?.legacyAliases??[])];
 const flags=await db.prepare(query('?,?,?,?,?,?',{beforeInstall:ns==='empty'})).bind(...args).first();
 if(!flags)return no(409,'reference_scan_shape_unconfirmed');
 const blockers=names.filter(k=>flags[k]!==1);
 let shapeBlockers=[];
 if(blockers.includes('reference_scan_shape_unconfirmed')){
  const shape=await db.prepare(query('?,?,?,?,?,?',{shapeOnly:true})).bind(...args).first();
  if(!shape)return no(409,'reference_scan_shape_unconfirmed');
  shapeBlockers=shapeNames.filter(k=>shape[k]!==1);
 }
 const proposalMatches=!!approval&&approval.metadata_version===c.expectedMetadataVersion&&approval.stock_version===c.expectedStockVersion&&approval.product_body===p.body;
 if(approval&&!proposalMatches)blockers.push('variant_topology_approval_unconfirmed');
 const eligible=blockers.length===0;const installReady=eligible&&ns==='empty'&&!!config&&config.expectedMetadataVersion===c.expectedMetadataVersion&&config.expectedStockVersion===c.expectedStockVersion;
 return {ok:true,status:200,eligible,blockers,shapeBlockers,productId:c.productId,sku:c.expectedSKU,metadataVersion:p.version,stockVersion:s?.version??null,blankQty:s?.qty??null,checkout:flags.gate_unconfirmed===1?'OFF':'UNCONFIRMED',migrationReady:!!approval&&proposalMatches,installReady,...(installReady?{installApprovalDigest:policy.installDigest,approvedColors:config.colors}:{}),convertReady:eligible&&!!approval&&proposalMatches&&policy.convertEnabled===true,...(approval&&proposalMatches?{approvedColors:approval.colors,approvalDigest:approval.approval_digest}:{}),oldBody:p.body};
}
export async function reviewVariantTopology({db,actor,policy,command:c}){
 if(!variantTopologyTarget(policy,actor,c?.productId,c?.expectedSKU))return no(403,'variant_topology_disabled');
 if(!exact(c,['type','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion'])||c.type!=='variant_topology_review'||!int(c.expectedMetadataVersion)||c.expectedStockVersion!==1)return no(400,'variant_topology_command_invalid');
 try{const r=await inspect(db,c,policy);if(!r.ok)return r;const {oldBody,...safe}=r;return safe;}catch{return no(409,'reference_scan_shape_unconfirmed');}
}
export async function planVariantTopology({db,actor,policy,command:c}){
 if(!variantTopologyTarget(policy,actor,c?.productId,c?.expectedSKU)||policy.convertEnabled!==true)throw Error('variant_topology_disabled');
 if(!exact(c,['type','id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors','approvalDigest','confirmNoHistoricalMapping','confirmPhysicalCounts'])||c.type!=='variant_topology_convert'||!op(c.id)||!int(c.expectedMetadataVersion)||c.expectedStockVersion!==1||!digestOk(c.approvalDigest)||c.confirmNoHistoricalMapping!==true||c.confirmPhysicalCounts!==true||!colorsOk(c.colors))throw Error('variant_topology_command_invalid');
 let r;try{r=await inspect(db,c,policy)}catch{throw Error('reference_scan_shape_unconfirmed')}
 if(!r.ok||!r.eligible)throw Error(r.blockers?.[0]??r.code);
 if(!r.convertReady||!same(c.colors,r.approvedColors)||c.approvalDigest!==r.approvalDigest)throw Error('variant_topology_approval_unconfirmed');
 return {plan:{stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],variantConversion:{oldBody:r.oldBody,colors:c.colors.map(x=>({counted:x.counted,name:x.name}))}},result:{id:c.id,productId:c.productId,sku:c.expectedSKU,metadataVersion:c.expectedMetadataVersion+1,draftCounts:c.colors.map(x=>({productId:c.productId,variantKey:x.name,counted:x.counted,expectedVersion:0})),recountRequired:true,checkout:'OFF',variantTopology:true,approvalDigest:c.approvalDigest}};
}
// Existing operation recovery must not report a conversion success from a
// receipt alone. Immutable retired blank row must be present and consistent.
export async function verifyVariantTopologyReceipt(db,intent,result){
 if(intent?.type!=='variant_topology_convert')return true;
 if(result?.variantTopology!==true||result.id!==intent.id||result.productId!==intent.productId||result.sku!==intent.expectedSKU||result.approvalDigest!==intent.approvalDigest||result.metadataVersion!==intent.expectedMetadataVersion+1||!same(result.draftCounts,intent.colors?.map(r=>({productId:intent.productId,variantKey:r.name,counted:r.counted,expectedVersion:0}))))return false;
 try{
  if(await topologyNamespace(db)!=='installed')return false;
  const r=await db.prepare("SELECT product_id,variant_key,old_qty,old_version,old_body,metadata_version,colors,approval_digest FROM "+RETIRED+" WHERE op=?").bind(intent.id).first();
  return !!r&&r.product_id===intent.productId&&r.variant_key===''&&r.old_qty===0&&r.old_version===1&&r.metadata_version===intent.expectedMetadataVersion&&r.approval_digest===intent.approvalDigest&&JSON.parse(r.old_body).sku===intent.expectedSKU&&same(JSON.parse(r.colors),intent.colors);
 }catch{return false;}
}
