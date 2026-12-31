// Main-shaped quote rehearsal. No network access. The caller must supply a
// verified actor; member ownership is never inferred from typed phone/code.
// Unsupported or ambiguous legacy policy is rejected, not guessed.
import {BUSINESS_SCOPE,assertActor} from './release-gate.mjs';
import {legacyStockProjection} from './legacy-stock-projection.mjs';
import {isPrepaidOnly} from './payment-policy.mjs';
import {setSecondaryPhone} from './order-secondary-phone.mjs';
import {validMyanmarMobile} from '../../client/myanmar-phone.mjs';
import {unknownTownDelivery,isBusCarrier} from '../../client/delivery-fallback.mjs';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const arr=x=>Array.isArray(x)?x.filter(Boolean):obj(x)?Object.values(x).filter(Boolean):[];
const own=(o,k)=>obj(o)&&Object.hasOwn(o,k)?o[k]:undefined;
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const money=x=>Number.isSafeInteger(x)&&x>=0;
const require=(b,code)=>{if(!b)throw Object.assign(Error(code),{code});};
const norm=x=>String(x??'').normalize('NFC').trim();
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const pct=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const discount=(base,p)=>Math.round(base*p/100);
const amount=(n)=>{require(money(n),'invalid_amount');return n;};
const townKey=x=>norm(x).toLowerCase().replace(/(မြို့နယ်|မြို့)/g,'').trim();
function route(snapshot,shipping){
 require((exact(shipping,['carrierId','township'])||exact(shipping,['carrierId','township','gate']))&&safeId(shipping.carrierId)&&typeof shipping.township==='string'&&shipping.township.length<=150,'invalid_delivery');
 const matches=arr(snapshot.shop_delivery_config?.companies).filter(c=>c.id===shipping.carrierId);
 require(matches.length===1,'delivery_not_configured');
 const c=matches[0],list=Array.isArray(c.townDetails)?c.townDetails:arr(c.townships).map(t=>({name:t,fee:c.fee,cod:c.isCod}));
 const towns=list.filter(t=>townKey(typeof t==='string'?t:t.name)===townKey(shipping.township));
 require(townKey(shipping.township)&&towns.length<=1,'delivery_not_configured');
 // Unknown town may use only the single configured prepaid-only bus default.
 // The client cannot supply its own fee or change a known town's delivery policy.
 const fallback=towns.length===0?unknownTownDelivery(snapshot.shop_delivery_config?.companies,shipping.township):null;
 require(towns.length===1||fallback?.carrier?.id===shipping.carrierId,'delivery_not_configured');
 const t=towns[0],fee=fallback?fallback.town.fee:typeof t==='string'?c.fee:t.fee??c.fee,cod=fallback?false:typeof t==='string'?c.isCod:t.cod??c.isCod;
 require(money(fee)&&typeof cod==='boolean','invalid_delivery_config');
 const isBus=isBusCarrier(c),isTaxi=c.id==='yangon_taxi_express';
 let gate='';
 require(!isTaxi||(fee===0&&cod===false),'taxi_config_not_verified');
 if(isBus){
  const g=shipping.gate;
  require(obj(g)&&typeof g.kind==='string','bus_gate_required');
  if(exact(g,['kind'])&&g.kind==='auto')gate='ဆိုင်မှ အဆင်ပြေရာ ကားဂိတ်ဖြင့် ပို့ရန်';
  else if(exact(g,['kind','note'])&&g.kind==='custom'&&typeof g.note==='string'&&norm(g.note)&&g.note.length<=200)gate='အခြားကားဂိတ်: '+norm(g.note);
  else if(exact(g,['kind','id'])&&g.kind==='station'&&safeId(g.id)){
   const rows=arr(snapshot.shop_delivery_stations).filter(st=>st.id===g.id&&(!st.type||st.type==='bus'||String(st.type).includes('ကားဂိတ်')));
   require(rows.length===1,'bus_gate_not_configured');
   const st=rows[0],dest=Array.isArray(st.destinations)?st.destinations:Array.isArray(st.townships)?st.townships:String(st.destinations??st.township??'').split(/[,၊]/);
   require(typeof st.name==='string'&&norm(st.name)&&dest.some(x=>townKey(x)===townKey(shipping.township)),'bus_gate_not_configured');
   gate=norm(st.name)+' ကားဂိတ်';
  }else require(false,'bus_gate_not_configured');
 }else require(shipping.gate===undefined,'unexpected_bus_gate');
 return {fee,cod,name:String(c.name??c.id),township:norm(shipping.township),gate:fallback?'စာရင်းမပါသောမြို့ · '+gate:gate,isTaxi,fallback:!!fallback};
}
function member(snapshot,actor,request){
 if(request.memberCode===null){
  require(!request.useWallet&&!request.pointsUsed,'member_identity_required');
  return {discountPct:0,freeDelivery:false};
 }
 require(snapshot.shop_vip_config?.enabled===true&&safeId(request.memberCode)&&actor.memberCode===request.memberCode&&actor.memberOwnershipVerified===true,'member_identity_required');
 const m=own(snapshot.shop_members,request.memberCode);
 require(obj(m)&&money(m.totalSpent)&&money(m.orderCount)&&money(m.walletCredit)&&money(m.points),'invalid_member_ledger');
 const c=snapshot.shop_member_config;
 // Explicit config avoids disagreeing with frontend/server legacy defaults.
 require(obj(c)&&['silverPct','goldPct','platinumPct'].every(k=>pct(c[k]))&&['silverFreeDeli','goldFreeDeli','platinumFreeDeli'].every(k=>typeof c[k]==='boolean')&&['goldTarget','goldOrders','platinumTarget','platinumOrders'].every(k=>money(c[k]))&&money(c.pointRedeemKs)&&c.pointRedeemKs>0,'member_config_not_verified');
 const qualified=(t)=>m.manualTier===t||(c[t.toLowerCase()+'Target']>0&&m.totalSpent>=c[t.toLowerCase()+'Target'])||(c[t.toLowerCase()+'Orders']>0&&m.orderCount>=c[t.toLowerCase()+'Orders']);
 const tier=qualified('Platinum')?'platinum':qualified('Gold')?'gold':'silver';
 return {m,code:request.memberCode,tier,discountPct:c[tier+'Pct'],freeDelivery:c[tier+'FreeDeli'],pointRedeemKs:c.pointRedeemKs};
}
function coupon(snapshot,code,now){
 if(code===null)return null;
 require(typeof code==='string'&&/^[A-Z0-9_-]{1,48}$/.test(code),'invalid_coupon_code');
 const a=Object.entries(snapshot.promo_codes??{}).filter(([,p])=>p?.code===code);
 require(a.length===1,'coupon_not_available');
 const [key,p]=a[0],used=p.used??p.usedCount??0;
 require(safeId(key)&&p.paused!==true&&p.active!==false&&money(used)&&money(p.limit)&&(!p.limit||used<p.limit)&&(!p.expiry||(/^\d{4}-\d{2}-\d{2}$/.test(p.expiry)&&p.expiry>=new Date(now).toISOString().slice(0,10)))&&['percent','fixed'].includes(p.type)&&['discount','deli'].includes(p.category)&&((p.type==='percent'&&pct(p.val))||(p.type==='fixed'&&money(p.val)))&&!(p.used!==undefined&&p.usedCount!==undefined&&p.used!==p.usedCount),'coupon_not_available');
 return {key,p,used};
}
export function resolveLegacyCatalogQuote({snapshot,actor,command,now=Date.now()}){
 require(snapshot?.business_scope===BUSINESS_SCOPE&&assertActor(actor,'shopper'),'business_scope_required');
 const r=command.pricing;
 require(exact(r,['shipping','payment','memberCode','useWallet','pointsUsed','couponCode','giftId'])&&['COD','KBZPay','WavePay','CB Pay','AYA Pay','UAB Pay','Banking'].includes(r.payment)&&typeof r.useWallet==='boolean'&&money(r.pointsUsed),'invalid_pricing_request');
 require(Array.isArray(command.cart)&&command.cart.length>0&&command.cart.length<=50,'invalid_cart');
 const projection=legacyStockProjection(snapshot.shop_products);
 require(projection.ok,'invalid_catalog');
 const catalog=new Map(arr(snapshot.shop_products).map(p=>[p.id,p]));
 const demand=[],items=[];let sub=0,codBlocked=false;
 function product(id,color,units,{gift=false}={}){
  require(safeId(id)&&typeof color==='string'&&color.length<=120&&money(units)&&units>0&&units<=100000,'invalid_cart_line');
  const p=catalog.get(id),row=projection.rows.find(x=>x.productId===id&&x.variantKey===norm(color));
  require(p&&row&&p.stockArchived!==true&&(gift||p.isHidden!==true)&&money(p.price)&&(gift||p.price>0),'product_not_available');
  codBlocked ||= isPrepaidOnly(p);
  demand.push({productId:id,variantKey:row.variantKey,qty:units});
  return p;
 }
 for(const l of command.cart){
  if(exact(l,['id','color','qty'])){
   const p=product(l.id,l.color,l.qty);sub=amount(sub+amount(p.price*l.qty));items.push({id:p.id,name:p.name??'',sku:p.sku??'',color:norm(l.color),qty:l.qty,price:p.price});
  }else if(exact(l,['dealId','mainColor','bundleColor','qty'])){
   require(safeId(l.dealId),'invalid_combo');
   const deal=own(snapshot.combo_deals,l.dealId);
   require(obj(deal)&&deal.isActive!==false&&deal.mainProductId!==deal.bundleProductId&&pct(deal.discountPercent)&&deal.discountPercent>0&&deal.discountPercent<100,'invalid_combo');
   const main=product(deal.mainProductId,l.mainColor,l.qty),bundle=product(deal.bundleProductId,l.bundleColor,l.qty);
   const base=amount(main.price+bundle.price),price=base-discount(base,deal.discountPercent);
   require(price>0,'invalid_combo');sub=amount(sub+amount(price*l.qty));
   items.push({id:l.dealId,name:(main.name??'')+' + '+(bundle.name??''),qty:l.qty,price,isCombo:true,bundleItems:[{id:main.id,color:norm(l.mainColor)},{id:bundle.id,color:norm(l.bundleColor)}]});
  }else require(false,'invalid_cart_line');
 }
 const stockPolicy=snapshot.shop_stock_config;
 require(obj(stockPolicy)&&money(stockPolicy.minOrderAmount),'stock_policy_requires_review');
 require(sub>=stockPolicy.minOrderAmount,'minimum_order_not_met');
 const ship=route(snapshot,r.shipping),m=member(snapshot,actor,r),c=coupon(snapshot,r.couponCode,now);
 const vip=discount(sub,m.discountPct),vipDelivery=m.freeDelivery?ship.fee:0;
 const promoItems=c?.p.category==='discount'?Math.min(sub-vip,c.p.type==='percent'?discount(sub,c.p.val):c.p.val):0;
 const promoDelivery=c?.p.category==='deli'?Math.min(ship.fee-vipDelivery,c.p.type==='percent'?discount(ship.fee,c.p.val):c.p.val):0;
 const merch=sub-vip-promoItems;
 require(!r.pointsUsed||(m.m&&r.pointsUsed<=m.m.points&&amount(r.pointsUsed*m.pointRedeemKs)<=merch),'points_unavailable');
 const pointsDiscount=r.pointsUsed?amount(r.pointsUsed*m.pointRedeemKs):0;
 const walletUsed=r.useWallet?Math.min(m.m.walletCredit,merch-pointsDiscount):0;
 require(!r.useWallet||walletUsed>0,'wallet_unavailable');
 const delivery=ship.fee-vipDelivery-promoDelivery,total=amount(merch-pointsDiscount-walletUsed+delivery);
 let gift=null;const foc=snapshot.foc_campaign_settings;
 // Choice and automatic gift selection use only configured catalog-backed
 // gifts. Custom/manual gifts are not stock-backed and remain fenced.
 if(r.giftId!==null||foc?.enabled===true){
  require(foc?.enabled===true&&['choice','auto'].includes(foc.mode)&&money(foc.minSpend)&&money(foc.tier2MinSpend??0),'gift_config_unverified');
  const eligible=merch-pointsDiscount>=foc.minSpend&&(!c||foc.allowWithPromo===true);
  const tier=foc.tier2MinSpend>0&&merch-pointsDiscount>=foc.tier2MinSpend?2:1;
  const choices=arr(foc.gifts).filter(g=>Number(g.tier??1)===1||(tier===2&&Number(g.tier)===2));
  if(r.giftId!==null||(eligible&&foc.mode==='auto')){
   require(eligible,'gift_not_eligible');
   const g=r.giftId===null?choices.find(x=>x.type==='inventory'&&projection.rows.some(l=>l.productId===x.productId&&l.variantKey===norm(x.variant??'')&&l.recorded>demand.filter(d=>d.productId===l.productId&&d.variantKey===l.variantKey).reduce((n,d)=>n+d.qty,0))):choices.find(x=>x.id===r.giftId);
   require(g&&g.type!=='custom'&&safeId(g.productId),'gift_not_eligible');
   const p=product(g.productId,g.variant??'',1,{gift:true});gift={id:p.id,color:norm(g.variant??''),qty:1};
  }
 }
 require(r.payment!=='COD'||(ship.cod&&!codBlocked),'prepaid_required');
 let contact={};
 {
  const c=command.contact,hasSecondary=Object.hasOwn(c??{},'phone2');
  require(exact(c,['customer','phone','address','specialNote',...(hasSecondary?['phone2']:[])])&&Object.values(c).every(v=>typeof v==='string'&&v.length<=400)&&c.customer.trim()&&c.address.trim()&&validMyanmarMobile(c.phone)&&(!hasSecondary||c.phone2===''||validMyanmarMobile(c.phone2)&&c.phone2!==c.phone),'invalid_contact');
  const {phone2,...baseContact}=structuredClone(c);
  contact=baseContact;if(phone2)setSecondaryPhone(contact,phone2);
 }
 const combined=vip+promoItems+walletUsed+pointsDiscount;
 const finance={memberCode:m.code??null,walletUsed,pointsUsed:r.pointsUsed,couponKey:c?.key??null,couponUsedBefore:c?.used??null,couponCode:c?.p.code??null};
 return {order:{id:command.id,...contact,items,subTotal:sub,subtotal:sub,discount:combined,discountAmount:combined,deliveryFee:delivery,deliFee:delivery,deliveryService:ship.name,township:ship.township,...(ship.gate?{busGate:ship.gate,busGateDetails:ship.gate}:{}),...(ship.isTaxi?{taxiFeeAtDelivery:true}:{}),...(ship.fallback?{deliveryFallback:true}:{}),payment:r.payment,paymentState:r.payment==='COD'?'collect_on_delivery':'awaiting_verification',total,walletUsed,pointsUsed:r.pointsUsed,vipDiscount:vip,couponDiscount:promoItems,vipDelivery,couponDelivery:promoDelivery,couponCode:r.couponCode??'',focGift:gift,plainCodVerified:r.payment==='COD'&&!m.m&&!c&&!gift&&!items.some(i=>i.isCombo)},demand,finance};
}
