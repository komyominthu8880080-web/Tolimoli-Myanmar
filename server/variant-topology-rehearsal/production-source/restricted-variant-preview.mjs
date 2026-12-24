// RESTRICTED PREVIEW CANDIDATE ONLY. Existing business-http never supplies the
// internal enable flag; schema must only be installed on synthetic fixtures.
// Conservative imported-zero/no-reference class, not a general conversion.
import {BUSINESS_SCOPE,assertActor} from './release-gate.mjs';
const MODE='qa_restricted_variant_v1',OWNER='synthetic-variant-owner';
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
const itemLine=a=>and(keysKnown(a,['id','sku','name','qty','color','price','cost','isCombo','bundleItems']),positive(a,'$.qty'),optional(a,'$.color',['text']),or(and("coalesce("+extract(a,'$.isCombo')+",0)=0",knownProduct(a,'$.id'),optionalSKU(a),optional(a,'$.bundleItems',[])),and(type(a,'$.isCombo')+"='true'",str(a,'$.id'),isArray(a,'$.bundleItems'),"json_array_length("+a+",'$.bundleItems')=2","(SELECT count(DISTINCT json_extract(value,'$.id')) FROM json_each("+a+",'$.bundleItems'))=2")));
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
const ORDER_KEYS=['id','customer','phone','address','specialNote','items','subTotal','subtotal','discount','discountAmount','deliveryFee','deliFee','deliveryService','township','busGate','busGateDetails','taxiFeeAtDelivery','payment','paymentState','total','walletUsed','pointsUsed','vipDiscount','couponDiscount','vipDelivery','couponDelivery','couponCode','focGift','plainCodVerified','status','serverVerifiedAt','paymentProof','codCollected','returnStatus','returnFinancialReview','returnSellable','returnDamaged','createdAt','updatedAt','date','timestamp','orderDate','note','deliveryNote'];
const validOrder=a=>and(type(a,'$')+"='object'",keysKnown(a,ORDER_KEYS),"NOT EXISTS(SELECT 1 FROM json_each("+a+") WHERE type IN ('object','array') AND key NOT IN ('items','focGift','busGate','busGateDetails','paymentProof'))",arrValid(a,'$.items',itemLine),"json_array_length("+a+",'$.items')>0",bundleRowsValid(a),or(optional(a,'$.focGift',[]),and(type(a,'$.focGift')+"='object'",gift(extract(a,'$.focGift')))));
const stockLine=a=>keysKnown(a,['productId','variantKey','delta','reason','expectedVersion'])+" AND "+knownProduct(a,'$.productId')+" AND "+variant(a)+" AND "+integer(a,'$.delta')+" AND "+str(a,'$.reason')+" AND "+optional(a,'$.expectedVersion',['integer']);
const variantAddLine=a=>knownProduct(a,'$.productId')+" AND "+variant(a);
const createLine=a=>knownProduct(a,'$.id');
const adminOrder=a=>keysKnown(a,['id','version','beforeStatus','status','body','received','newDemand'])+" AND "+type(a,'$.body')+"='object' AND "+isArray(a,'$.received')+" AND "+optional(a,'$.newDemand',['array']);
const legacyState=a=>keysKnown(a,['status','paymentReview','demand','received','returnStatus','returnFinancialReview','settledAmount','openingTreatment','at','evidence','historicalResolution','lastReturnReason'])+" AND "+arrValid(a,'$.demand',demandLine)+" AND "+arrValid(a,'$.received',receivedLine);
const active="(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='"+BUSINESS_SCOPE+"') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))";
const gate="EXISTS(SELECT 1 FROM qa_restricted_variant_scope WHERE singleton=1 AND marker='"+MODE+"' AND owner_uid='"+OWNER+"') AND "+active+" AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0)";
const targetRef=a=>"EXISTS(SELECT 1 FROM json_tree("+a+") j WHERE (j.type='text' AND lower(trim(j.atom)) IN (lower(t.pid),lower(t.sku))) OR (typeof(j.key)='text' AND lower(trim(j.key)) IN (lower(t.pid),lower(t.sku))))";
const compareTarget=a=>"lower(trim("+a+"))=lower(t.pid)";
// A single shared SQL guard reads bounded structural fields and emits booleans
// only; neither preflight nor conversion stores/returns unrelated order data.
const conditions={
 gate_unconfirmed:gate,
 catalog_unconfirmed:"EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key=t.pid AND d.version=t.mv AND d.body=t.oldBody AND json_extract(d.body,'$.id')=t.pid AND json_extract(d.body,'$.sku')=t.sku AND coalesce(json_extract(d.body,'$.stockArchived'),0)=0 AND "+['colors','variants','colorVariants'].map(k=>"("+optional('d.body','$.'+k,[])+" OR ("+isArray('d.body','$.'+k)+" AND json_array_length(d.body,'$."+k+"')=0))").join(' AND ')+") AND (SELECT count(*) FROM bo_documents d WHERE d.kind='product' AND lower(trim(json_extract(d.body,'$.sku')))=lower(t.sku))=1 AND NOT EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND (coalesce(json_type(d.body,'$.sku'),'missing') NOT IN ('missing','null','text') OR json_extract(d.body,'$.sku') GLOB '*[^A-Za-z0-9_-]*'))",
 original_blank_unconfirmed:"(SELECT count(*) FROM bo_stock WHERE product_id=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_stock WHERE product_id=t.pid AND variant_key='' AND qty=0 AND version=1 AND version=t.sv) AND EXISTS(SELECT 1 FROM bo_opening_movements WHERE product_id=t.pid AND variant_key='' AND opening_qty=0) AND (SELECT count(*) FROM bo_opening_movements WHERE product_id=t.pid)=1 AND (SELECT count(*) FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid)=1 AND EXISTS(SELECT 1 FROM bo_opening_receipt r,json_each(r.counts) c WHERE json_extract(c.value,'$.productId')=t.pid AND json_extract(c.value,'$.variantKey')='' AND json_type(c.value,'$.qty')='integer' AND json_extract(c.value,'$.qty')=0) AND NOT EXISTS(SELECT 1 FROM bo_stock_recount_confirmed WHERE product_id=t.pid) AND NOT EXISTS(SELECT 1 FROM qa_restricted_variant_retired WHERE product_id=t.pid)",
 prior_stock_evidence:"NOT EXISTS(SELECT 1 FROM bo_movements WHERE "+compareTarget('product_id')+") AND NOT EXISTS(SELECT 1 FROM bo_admin_movements WHERE "+compareTarget('product_id')+") AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE "+['stock','variantAdd','create'].map(k=>targetRef("json_extract(a.plan,'$."+k+"')")).join(' OR ')+" OR ((json_extract(a.intent,'$.type') IN ('adjust','count','create_product','variant_topology_convert') OR (json_extract(a.intent,'$.type')='catalog_edit' AND coalesce(json_array_length(a.intent,'$.counts'),0)>0)) AND "+targetRef('a.intent')+"))",
 reference_scan_shape_unconfirmed:"(SELECT count(*) FROM bo_orders)<=5000 AND (SELECT count(*) FROM bo_receipts)<=5000 AND (SELECT count(*) FROM bo_admin_receipts)<=20000 AND NOT EXISTS(SELECT 1 FROM bo_orders o WHERE length(o.body)>200000 OR NOT ("+validOrder('o.body')+")) AND NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE length(r.order_json)>200000 OR NOT ("+validOrder('r.order_json')+" AND "+arrValid("json_object('value',json(r.demand))",'$.value',demandLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_orders o WHERE historical=0 AND (NOT EXISTS(SELECT 1 FROM bo_receipts r WHERE r.id=o.id) OR NOT EXISTS(SELECT 1 FROM bo_order_state s WHERE s.id=o.id))) AND NOT EXISTS(SELECT 1 FROM bo_order_state s WHERE NOT ("+arrValid("json_object('value',json(s.received))",'$.value',receivedLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_order_demand_override o WHERE NOT ("+arrValid("json_object('value',json(o.demand))",'$.value',demandLine)+")) AND NOT EXISTS(SELECT 1 FROM bo_legacy_state l WHERE NOT ("+legacyState('l.state')+")) AND NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE length(a.plan)>500000 OR NOT ("+arrValid('a.plan','$.stock',stockLine)+" AND "+arrValid('a.plan','$.orders',adminOrder)+" AND "+arrValid('a.plan','$.variantAdd',variantAddLine)+" AND "+arrValid('a.plan','$.create',createLine)+" AND ("+optional('a.plan','$.legacy',[])+" OR ("+type('a.plan','$.legacy.state')+"='object'))))",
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
 parts.push(text.slice(start));if(parts.length!==10)throw Error('shape_query_generator_invalid');return parts;
}
const adminPlanRows="FROM bo_admin_receipts a,json_each(a.plan,'$.orders') p";
conditions.reference_scan_shape_unconfirmed=and(
 ...shapeConjuncts(conditions.reference_scan_shape_unconfirmed),
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE NOT ("+validOrder(extract('p.value','$.body'))+"))",
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE NOT ("+arrValid('p.value','$.received',receivedLine)+"))",
 "NOT EXISTS(SELECT 1 "+adminPlanRows+" WHERE "+type('p.value','$.newDemand')+"='array' AND NOT ("+arrValid('p.value','$.newDemand',demandLine)+"))",
 "NOT EXISTS(SELECT 1 FROM bo_admin_receipts a WHERE "+type('a.plan','$.legacy.state')+"='object' AND NOT ("+legacyState(extract('a.plan','$.legacy.state'))+"))"
);
const names=Object.keys(conditions);
const query=values=>"WITH t(pid,sku,mv,sv,oldBody) AS (SELECT "+values+") SELECT "+names.map(k=>"CASE WHEN "+conditions[k]+" THEN 1 ELSE 0 END AS "+k).join(',')+" FROM t";
const triggerQ=query(["json_extract(NEW.intent,'$.productId')","json_extract(NEW.intent,'$.expectedSKU')","json_extract(NEW.intent,'$.expectedMetadataVersion')","json_extract(NEW.intent,'$.expectedStockVersion')","json_extract(NEW.plan,'$.variantConversion.oldBody')"].join(','));
export const restrictedVariantPreviewSchema=[
 "CREATE TABLE qa_restricted_variant_scope(singleton INTEGER PRIMARY KEY CHECK(singleton=1),marker TEXT NOT NULL CHECK(marker='"+MODE+"'),owner_uid TEXT NOT NULL CHECK(owner_uid='"+OWNER+"'))",
 "CREATE TABLE qa_restricted_variant_retired(product_id TEXT PRIMARY KEY,variant_key TEXT NOT NULL CHECK(variant_key=''),old_qty INTEGER NOT NULL CHECK(old_qty=0),old_version INTEGER NOT NULL CHECK(old_version=1),old_body TEXT NOT NULL CHECK(json_valid(old_body)),op TEXT NOT NULL UNIQUE REFERENCES bo_admin_receipts(id),metadata_version INTEGER NOT NULL,colors TEXT NOT NULL CHECK(json_valid(colors)),at_ms INTEGER NOT NULL)",
 "CREATE TRIGGER qa_restricted_variant_guard BEFORE INSERT ON bo_admin_receipts WHEN json_extract(NEW.intent,'$.type')='variant_topology_convert' OR json_type(NEW.plan,'$.variantConversion') IS NOT NULL BEGIN "+
 "SELECT CASE WHEN NEW.uid<>'"+OWNER+"' OR coalesce(json_extract(NEW.intent,'$.type'),'')<>'variant_topology_convert' OR coalesce(json_extract(NEW.intent,'$.id'),'')<>NEW.id OR NOT ("+keysKnown('NEW.intent',['type','id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors','confirmNoHistoricalMapping','confirmPhysicalCounts'])+") OR coalesce(json_type(NEW.plan,'$.variantConversion'),'missing')<>'object' OR NOT ("+keysKnown('NEW.plan',['stock','docs','orders','create','guards','variantAdd','variantConversion'])+") OR NOT ("+keysKnown("json_extract(NEW.plan,'$.variantConversion')",['oldBody','colors'])+") OR coalesce(json_type(NEW.plan,'$.variantConversion.oldBody'),'missing')<>'text' OR coalesce(json_type(NEW.plan,'$.variantConversion.colors'),'missing')<>'array' OR coalesce(json_extract(NEW.intent,'$.confirmNoHistoricalMapping'),0)<>1 OR coalesce(json_extract(NEW.intent,'$.confirmPhysicalCounts'),0)<>1 OR coalesce(json_type(NEW.intent,'$.colors'),'missing')<>'array' OR json_array_length(NEW.intent,'$.colors') NOT BETWEEN 1 AND 20 OR json_extract(NEW.plan,'$.variantConversion.colors')<>json_extract(NEW.intent,'$.colors') OR EXISTS(SELECT 1 FROM json_each(NEW.intent,'$.colors') c WHERE c.type<>'object' OR NOT ("+keysKnown('c.value',['name','counted'])+") OR coalesce(json_type(c.value,'$.name'),'missing')<>'text' OR trim(json_extract(c.value,'$.name'))<>json_extract(c.value,'$.name') OR length(json_extract(c.value,'$.name')) NOT BETWEEN 1 AND 120 OR coalesce(json_type(c.value,'$.counted'),'missing')<>'integer' OR json_extract(c.value,'$.counted') NOT BETWEEN 0 AND 1000000) OR (SELECT count(DISTINCT lower(json_extract(value,'$.name'))) FROM json_each(NEW.intent,'$.colors'))<>json_array_length(NEW.intent,'$.colors') OR "+['stock','docs','orders','create','guards','variantAdd'].map(k=>"coalesce(json_array_length(NEW.plan,'$."+k+"'),-1)<>0").join(' OR ')+" THEN RAISE(ABORT,'restricted_variant_command_invalid') END; "+
 "SELECT CASE "+names.map(k=>"WHEN "+k+"<>1 THEN RAISE(ABORT,'"+k+"')").join(' ')+" END FROM ("+triggerQ+"); END",
 "CREATE TRIGGER qa_restricted_variant_apply AFTER INSERT ON bo_admin_receipts WHEN json_extract(NEW.intent,'$.type')='variant_topology_convert' BEGIN "+
 "INSERT INTO qa_restricted_variant_retired SELECT json_extract(NEW.intent,'$.productId'),'',0,1,json_extract(NEW.plan,'$.variantConversion.oldBody'),NEW.id,json_extract(NEW.intent,'$.expectedMetadataVersion'),json_extract(NEW.intent,'$.colors'),NEW.at_ms; "+
 "DELETE FROM bo_stock WHERE product_id=json_extract(NEW.intent,'$.productId') AND variant_key=''; "+
 "UPDATE bo_documents SET body=json_set(body,'$.colors',json((SELECT json_group_array(json_extract(value,'$.name')) FROM json_each(NEW.intent,'$.colors')))),version=version+1 WHERE kind='product' AND key=json_extract(NEW.intent,'$.productId'); "+
 "INSERT INTO bo_stock SELECT json_extract(NEW.intent,'$.productId'),json_extract(value,'$.name'),0,0 FROM json_each(NEW.intent,'$.colors'); END",
 ...['qa_restricted_variant_scope','qa_restricted_variant_retired'].flatMap(table=>['UPDATE','DELETE'].map(action=>"CREATE TRIGGER "+table+"_no_"+action.toLowerCase()+" BEFORE "+action+" ON "+table+" BEGIN SELECT RAISE(ABORT,'immutable_restricted_variant_evidence'); END"))
];
export const restrictedVariantPreviewMarker=MODE;
export const restrictedVariantErrorCodes=names.concat('restricted_variant_command_invalid');
export function restrictedVariantEnabled(actor,enabled){return enabled===true&&assertActor(actor,'owner')&&actor.uid===OWNER;}
async function inspect(db,c){
 if(!await db.prepare("SELECT 1 ready WHERE "+gate).first())return no(409,'gate_unconfirmed');
 const p=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='product' AND key=?").bind(c.productId).first();
 if(!p)return no(409,'catalog_unconfirmed');
 const body=JSON.parse(p.body);if(!sku(body.sku)||body.sku!==c.expectedSKU)return no(409,'catalog_unconfirmed');
 const s=await db.prepare("SELECT qty,version FROM bo_stock WHERE product_id=? AND variant_key=''").bind(c.productId).first();
 const mv=c.expectedMetadataVersion??p.version,sv=c.expectedStockVersion??s?.version??-1;
 const flags=await db.prepare(query('?,?,?,?,?')).bind(c.productId,c.expectedSKU,mv,sv,p.body).first();
 if(!flags)return no(503,'reference_scan_shape_unconfirmed');
 const blockers=names.filter(k=>flags[k]!==1);
 return {ok:true,status:200,eligible:blockers.length===0,blockers,productId:c.productId,sku:c.expectedSKU,metadataVersion:p.version,stockVersion:s?.version??null,blankQty:s?.qty??null,checkout:flags.gate_unconfirmed===1?'OFF':'UNCONFIRMED',oldBody:p.body};
}
export async function reviewRestrictedVariant({db,actor,enabled,command:c}){
 if(!restrictedVariantEnabled(actor,enabled))return no(403,'restricted_variant_preview_disabled');
 if(!exact(c,['type','productId','expectedSKU'])||c.type!=='variant_topology_review'||!id(c.productId)||!sku(c.expectedSKU))return no(400,'invalid_command');
 try{const r=await inspect(db,c);if(!r.ok)return r;const {oldBody,...safe}=r;return safe;}catch{return no(409,'reference_scan_shape_unconfirmed');}
}
export async function planRestrictedVariant({db,actor,enabled,command:c}){
 if(!restrictedVariantEnabled(actor,enabled))throw Error('restricted_variant_preview_disabled');
 if(!exact(c,['type','id','productId','expectedSKU','expectedMetadataVersion','expectedStockVersion','colors','confirmNoHistoricalMapping','confirmPhysicalCounts'])||c.type!=='variant_topology_convert'||!id(c.productId)||!sku(c.expectedSKU)||!int(c.expectedMetadataVersion)||c.expectedStockVersion!==1||c.confirmNoHistoricalMapping!==true||c.confirmPhysicalCounts!==true||!Array.isArray(c.colors)||c.colors.length<1||c.colors.length>20||!c.colors.every(x=>exact(x,['name','counted'])&&color(x.name)&&qty(x.counted))||new Set(c.colors.map(x=>x.name.toLocaleLowerCase('en-US'))).size!==c.colors.length)throw Error('restricted_variant_command_invalid');
 let r;try{r=await inspect(db,c)}catch{throw Error('reference_scan_shape_unconfirmed')}
 if(!r.ok||!r.eligible)throw Error(r.blockers?.[0]??r.code);
 return {plan:{stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],variantConversion:{oldBody:r.oldBody,colors:c.colors.map(x=>({counted:x.counted,name:x.name}))}},result:{id:c.id,productId:c.productId,sku:c.expectedSKU,metadataVersion:c.expectedMetadataVersion+1,draftCounts:c.colors.map(x=>({productId:c.productId,variantKey:x.name,counted:x.counted,expectedVersion:0})),recountRequired:true,checkout:'OFF',previewOnly:true}};
}
