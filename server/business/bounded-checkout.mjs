import {checkoutEnabled} from './zero-stock-opening.mjs';
// D1-compatible row-scoped checkout, synthetic candidate only. One receipt
// INSERT + SQL trigger commits order, stock, finance and movements together.
// Unrelated inventory, orders and member activity cannot invalidate the quote.
import {validateProof,proofMetadata} from './payment-proof.mjs';
import {resolveLegacyCatalogQuote} from './legacy-authoritative-quote.mjs';
import {BUSINESS_SCOPE, BUSINESS_ORIGIN,assertActor,releaseActive} from './release-gate.mjs';

const ok=(r,replayed=false)=>({ok:true,status:200,orderId:r.id,total:r.total,replayed});
const no=(status,code)=>({ok:false,status,code});
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>JSON.stringify(stable(x));
const configs=['shop_delivery_config','shop_stock_config','shop_vip_config','shop_member_config','foc_campaign_settings'];
const stockQuery="SELECT product_id,variant_key,qty FROM bo_stock WHERE product_id IN (SELECT value FROM json_each(?))";
const docQuery="SELECT kind,key,version,body FROM bo_documents WHERE (kind,key) IN (SELECT json_extract(value,'$.kind'),json_extract(value,'$.key') FROM json_each(?))";
function toKeys(command){
 const r=command?.pricing,cart=command?.cart;if(!r||!Array.isArray(cart)||!cart.length||cart.length>50)throw Error('invalid_cart');
 const keys=configs.map(key=>({kind:'config',key}));
 if(r.shipping?.gate!==undefined)keys.push({kind:'config',key:'shop_delivery_stations'});
 for(const item of cart){
  if(!item||!sid(item.id??item.dealId))throw Error('invalid_cart_line');
  if(item.dealId!==undefined)keys.push({kind:'combo',key:item.dealId});
 }
 if(r.memberCode!==null){if(!sid(r.memberCode))throw Error('invalid_member');keys.push({kind:'member',key:r.memberCode});}
 if(r.couponCode!==null){if(!sid(r.couponCode))throw Error('invalid_coupon');keys.push({kind:'coupon',key:r.couponCode});}
 return [...new Map(keys.map(x=>[x.kind+'/'+x.key,x])).values()];
}
export async function readBoundedQuote(db,actor,command,now){
 const keys=toKeys(command),r=await db.prepare(docQuery).bind(JSON.stringify(keys)).all();
 if(r.results.length!==keys.length)throw Error('quote_config_missing');
 const docs=r.results.map(row=>({...row,body:JSON.parse(row.body)}));
 const snapshot={business_scope:BUSINESS_SCOPE,shop_products:[],combo_deals:{},promo_codes:{},shop_members:{}};
 for(const d of docs){
  if(d.kind==='config')snapshot[d.key]=d.body;
  if(d.kind==='combo')snapshot.combo_deals[d.key]=d.body;
  if(d.kind==='member')snapshot.shop_members[d.key]=d.body;
  if(d.kind==='coupon')snapshot.promo_codes[d.key]=d.body;
 }
 const ids=new Set();
 for(const it of command.cart){
  if(it.dealId!==undefined){const x=snapshot.combo_deals[it.dealId];if(!x||!sid(x.mainProductId)||!sid(x.bundleProductId))throw Error('invalid_combo');ids.add(x.mainProductId);ids.add(x.bundleProductId);}
  else ids.add(it.id);
 }
 const gift= snapshot.foc_campaign_settings;
 if(gift?.enabled===true&&(command.pricing.giftId!==null||gift.mode==='auto')){
  const gifts=Array.isArray(gift.gifts)?gift.gifts:Object.values(gift.gifts??{});
  // Read only selected or configured auto-gift candidates. Bound the number.
  const candidates=command.pricing.giftId===null?gifts:gifts.filter(g=>g.id===command.pricing.giftId);
  if(candidates.length>50)throw Error('gift_config_too_large');
  for(const g of candidates)if(sid(g.productId))ids.add(g.productId);
 }
 if(ids.size>150)throw Error('cart_too_large');
 const idArray=[...ids],pkeys=idArray.map(key=>({kind:'product',key}));
 // D1 batch reads in one transaction, then commit guards detect metadata edits.
 const [pr,sr]=await db.batch([db.prepare(docQuery).bind(JSON.stringify(pkeys)),db.prepare(stockQuery).bind(JSON.stringify(idArray))]);
 if(pr.results.length!==ids.size)throw Error('product_not_available');
 for(const d of pr.results){
  const p=JSON.parse(d.body),lines=sr.results.filter(x=>x.product_id===d.key);
  if(p.id!==d.key||!lines.length)throw Error('stock_mapping_missing');
  const variants=Array.isArray(p.colors)&&p.colors.length;
  if(variants){
   if(lines.length!==p.colors.length||p.colors.some(c=>!lines.some(l=>l.variant_key===c.normalize('NFC'))))throw Error('stock_mapping_missing');
   p.colorVariants=lines.map(l=>({color:l.variant_key,qty:l.qty}));delete p.variants;
  }else if(lines.length!==1||lines[0].variant_key!=='')throw Error('stock_mapping_missing');
  p.stock=lines.reduce((n,l)=>n+l.qty,0);snapshot.shop_products.push(p);
 }
 const prepared=resolveLegacyCatalogQuote({snapshot,actor,command,now});
 const guards=[...docs,...pr.results].map(({kind,key,version})=>({kind,key,version}));
 const agg=new Map();
 for(const l of prepared.demand){const k=JSON.stringify([l.productId,l.variantKey]),prior=agg.get(k);const qty=(prior?.qty??0)+l.qty;if(!Number.isSafeInteger(qty)||qty<1||qty>1000000)throw Error('invalid_demand');agg.set(k,{...l,qty});}
 const demand=[...agg.values()];if(demand.length>100)throw Error('cart_too_large');
 return {prepared,guards,demand};
}
export async function boundedCheckout({db,origin,mode,actor,command,now=Date.now()}){
 if(origin!==BUSINESS_ORIGIN||mode!=='production-candidate'||!assertActor(actor,'shopper')||!sid(actor.uid)||!/^ORD-\d{8}-[A-Za-z0-9_-]{16,32}$/.test(command?.id||'')||!Number.isSafeInteger(command.expectedTotal)||command.expectedTotal<0)return no(403,'checkout_identity_required');
 if(!db?.prepare||!db?.batch)return no(503,'business_database_required');
 let proof;try{proof=await validateProof(command.pricing?.payment,command.proof);}catch(e){return no(400,e.message);}
 const {proof:unused,...packet}=command;const intent=canonical({...packet,...(proof?{proof:proofMetadata(proof)}:{})});if(intent.length>64000)return no(400,'request_too_large');
 const prior=async()=>db.prepare('SELECT uid,intent,order_json FROM bo_receipts WHERE id=?').bind(command.id).first();
 const recover=row=>row.uid===actor.uid&&row.intent===intent?ok(JSON.parse(row.order_json),true):no(409,'request_id_reused');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(!await checkoutEnabled(db))return no(503,'physical_recount_required');
  const previous=await prior();if(previous)return recover(previous);
  const {prepared,guards,demand}=await readBoundedQuote(db,actor,command,now);
  if(prepared.order.total!==command.expectedTotal)return no(409,'quote_changed');
  const order={...prepared.order,status:'အော်ဒါလက်ခံရရှိ (Pending)',serverVerifiedAt:now,...(proof?{paymentProof:proofMetadata(proof)}:{})};
  try{
   const result=await db.prepare('INSERT INTO bo_receipts(id,uid,intent,order_json,guards,demand,finance,at_ms,proof_data) VALUES(?,?,?,?,?,?,?,?,?)')
    .bind(command.id,actor.uid,intent,JSON.stringify(order),JSON.stringify(guards),JSON.stringify(demand),JSON.stringify(prepared.finance),now,proof?.data??null).run();
   if(result?.success!==true)throw Error('unknown_write');
   return ok(order);
  }catch(e){
   const saved=await prior();if(saved)return recover(saved);
   const code=String(e?.message??'');
   if(/\bcheckout_emergency_paused\b/.test(code))return no(503,'physical_recount_required');
   if(/bo_proof_(digest|reference)_unique|private_proof_capacity|payment_proof_required/.test(code))return no(409,'payment_proof_unavailable');
   if(/\b(stock_unavailable|quote_changed|balance_changed|coupon_changed|order_exists|release_not_active)\b/.test(code))return no(409,code.match(/\b(stock_unavailable|quote_changed|balance_changed|coupon_changed|order_exists|release_not_active)\b/)[1]);
   return no(503,'write_not_confirmed_retry_same_id');
  }
 }catch(e){return no(409,e?.code??'quote_not_confirmed');}
}
