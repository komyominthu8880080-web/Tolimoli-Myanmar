// Test-only migration guard. This is not a deployed Firebase rules file.
// Never activate before all affected UI and server handlers are migrated.
export const PROTECTED_ROOTS=Object.freeze([
 'shop_products','products','shop_orders','orders','order_updates','shop_members','customer_points_adjustments',
 'promo_codes','shop_stock_v2','shop_stock_config','shop_settings','combo_deals','foc_campaign_settings',
 'shop_vip_config','shop_discounts','shop_delivery_config','delivery_rates','shop_member_config','loyalty_settings',
 'shop_min_order_presets','shop_coupon_categories','supplier_labels','shop_promo_status','shop_delivery_stations','shop_station_types','shop_categories','shop_discount_reason_presets','shop_auto_approve_comm'
]);
const roots=new Set(PROTECTED_ROOTS);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fail=code=>({ok:false,code});
const denies=x=>x===undefined||x===false||x==='false';
function anyWriteGrant(r){return object(r)&&(!denies(r['.write'])||Object.entries(r).some(([k,v])=>!k.startsWith('.')&&anyWriteGrant(v)));}
function stripWrites(r){
 if(!object(r))return {};
 const out={};
 for(const [key,value] of Object.entries(r)){
  if(key==='.write')continue;
  out[key]=key.startsWith('.')?structuredClone(value):stripWrites(value);
 }
 return out;
}
export function prepareFirebaseWriterFence(document){
 if(!object(document)||!object(document.rules))return fail('invalid_rules');
 const source=document.rules;
 // Firebase permissions cascade. A child deny cannot undo a parent grant.
 // Refuse broad ancestor or wildcard grants rather than silently rewriting
 // unrelated user/application access.
 if(!denies(source['.write']))return fail('ancestor_write_grant');
 if(Object.entries(source).some(([k,v])=>k.startsWith('$')&&anyWriteGrant(v)))return fail('wildcard_write_grant_requires_review');
 const next=structuredClone(document);
 for(const r of roots){next.rules[r]={...stripWrites(source[r]),'.write':false};}
 return {ok:true,document:next,protectedRoots:[...roots],emulatorVerified:false};
}
const oldApi=new Set(['/api/products','/api/orders','/api/admin-db','/api/members','/api/sms','/api/telegram-webhook','/api/upload']);
export const FENCE_TEST_ORIGIN='https://tolimoli-legacy-writer-fence.test.invalid';
export function guardedLegacyRoute(request,env){
 const u=new URL(request.url);
 // Do not accidentally change any real host's behavior merely by importing.
 if(u.origin!==FENCE_TEST_ORIGIN)return {applies:false};
 if(env?.APP_ENV!=='test'||env?.TLM_STOCK_FENCE_MODE!=='legacy-fence-rehearsal'||env?.FIREBASE_DB_URL||env?.FIREBASE_DB_SECRET)return {applies:true,status:503,code:'isolated_fence_required'};
 // Method/path allowlist deliberately blocks all legacy access, including
 // hidden GET routes and malformed path aliases; the test command route must
 // still authenticate its owner/shopper in the dedicated handler.
 if(u.pathname==='/api/stock-v2-command'&&!u.search&&request.method==='POST')return {applies:true,status:0,code:'authenticated_command_required'};
 if(oldApi.has(u.pathname))return {applies:true,status:410,code:'legacy_writer_disabled'};
 return {applies:true,status:404,code:'route_not_allowed_in_test'};
}
export function mayClientMutate(path){
 if(typeof path!=='string'||!path)return false;
 if(/[?#%\\]/u.test(path)||path.includes('//'))return false;
 const cleaned=path.replace(/^\/+|\/+$/g,'');
 if(!cleaned||cleaned.split('/').some(x=>x==='.'||x==='..'))return false;
 return !roots.has(cleaned.split('/')[0]);
}

// Use only in an offline release rehearsal. When cutover is approved,
// archive access must be authenticated through a deliberately scoped server
// channel; no cached storefront should keep reading raw stock/PII.
const privateArchiveRoots=['shop_orders','orders','shop_members','order_updates','customer_points_adjustments','admin_customer_notes','shop_admin_pin','shop_bot_config'];
const replacementRequiredRoots=['support_chats','chat_messages'];
function anyReadGrant(r){return object(r)&&(!denies(r['.read'])||Object.entries(r).some(([k,v])=>!k.startsWith('.')&&anyReadGrant(v)));}
function stripReads(r){if(!object(r))return {};const out={};for(const [k,v] of Object.entries(r)){if(k==='.read')continue;out[k]=k.startsWith('.')?structuredClone(v):stripReads(v);}return out;}
export function prepareFinalArchiveFence(document,{supportReplacementVerified=false}={}){
 const fence=prepareFirebaseWriterFence(document);if(!fence.ok)return fence;
 const old=document.rules;
 if(!denies(old['.read'])||Object.entries(old).some(([k,v])=>k.startsWith('$')&&anyReadGrant(v)))return fail('ancestor_read_grant_requires_review');
 const required=replacementRequiredRoots.filter(k=>anyReadGrant(old[k])||anyWriteGrant(old[k]));
 const next=fence.document;
 for(const k of new Set([...privateArchiveRoots,...PROTECTED_ROOTS])){
  next.rules[k]={...stripReads(stripWrites(old[k])),'.read':false,'.write':false};
 }
 if(supportReplacementVerified){
  for(const k of replacementRequiredRoots)next.rules[k]={...stripReads(stripWrites(old[k])),'.read':false,'.write':false};
 }
 return {ok:true,document:next,protectedRoots:[...new Set([...PROTECTED_ROOTS,...privateArchiveRoots,...(supportReplacementVerified?replacementRequiredRoots:[])])],supportReplacementRequired:!supportReplacementVerified&&required.length>0,blockedSupportRoots:!supportReplacementVerified?required:[],activationAllowed:false,requiresPrivilegedCredentialRevocation:true,emulatorVerified:false};
}
export function inspectObservedLegacyRisk(document){
 const r=document?.rules;if(!object(r))return fail('invalid_rules');
 return {ok:true,publicStockChildWrites:['shop_products','products'].filter(k=>anyWriteGrant(r[k])),
  customerPublicReads:['shop_members','order_updates','customer_points_adjustments','support_chats','chat_messages'].filter(k=>anyReadGrant(r[k])),
  supportBroadWrites:replacementRequiredRoots.filter(k=>anyWriteGrant(r[k]))};
}
