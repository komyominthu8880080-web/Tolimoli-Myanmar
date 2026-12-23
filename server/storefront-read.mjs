// Public product view and owned immutable receipt. Never serialize raw documents,
// private member rows, supplier cost, evidence, or guest identities.
const ID=/^[A-Za-z0-9_-]{1,120}$/;
const string=(x,max=500)=>typeof x==='string'&&x.length<=max?x:'';
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const image=x=>{if(typeof x!=='string'||x.length>1000)return '';try{const u=new URL(x,'https://tolimoli-business-rehearsal-20261223.pages.dev');return u.protocol==='https:'&&!u.username&&!u.password&&!/[<>"'\s]/.test(x)?u.href:'';}catch{return '';}};
const textArray=(x,max=20)=>Array.isArray(x)?x.slice(0,max).map(v=>string(v,120)).filter(Boolean):[];
export async function publicCatalog(db,after){
 if(typeof after!=='string'||(after&&!ID.test(after)))throw Error('invalid_catalog_cursor');
 // One statement provides an authoritative row snapshot without N+1 lookups.
 const rows=(await db.prepare("SELECT d.key,d.body,s.variant_key,s.qty FROM (SELECT key,body FROM bo_documents WHERE kind='product' AND key>? AND coalesce(json_extract(body,'$.isHidden'),0)<>1 AND coalesce(json_extract(body,'$.stockArchived'),0)<>1 ORDER BY key LIMIT 101) d LEFT JOIN bo_stock s ON s.product_id=d.key ORDER BY d.key,s.variant_key").bind(after).all()).results;
 const groups=new Map();for(const x of rows){if(!groups.has(x.key))groups.set(x.key,{body:JSON.parse(x.body),stock:[]});groups.get(x.key).stock.push(x);}
 const keys=[...groups.keys()].slice(0,100),products=[];
 for(const key of keys){
  const {body:p,stock}=groups.get(key);
  if(!ID.test(key)||p.id!==key||!string(p.name,300)||!integer(p.price)||p.price===0||stock.some(s=>!integer(s.qty)||typeof s.variant_key!=='string'))throw Error('catalog_mapping_unconfirmed');
  const colors=textArray(p.colors,100);
  if(colors.length?(colors.length!==stock.length||colors.some(c=>!stock.some(s=>s.variant_key===c.normalize('NFC')))):(stock.length!==1||stock[0].variant_key!==''))throw Error('catalog_mapping_unconfirmed');
  const safe={id:key,name:string(p.name,300),name_en:string(p.name_en,300),sku:string(p.sku,120),category:string(p.category,120),categories:textArray(p.categories),price:p.price,description:string(p.description,10000),images:(Array.isArray(p.images)?p.images.slice(0,12):[p.image]).map(image).filter(Boolean),stock:stock.reduce((n,s)=>n+s.qty,0),colors,colorVariants:colors.length?stock.map(s=>({color:s.variant_key,qty:s.qty})):[],isNonCod:p.isNonCod===true};
  if(integer(p.originalPrice))safe.originalPrice=p.originalPrice;
  if(integer(p.sortOrder))safe.sortOrder=p.sortOrder;
  products.push(safe);
 }
 return {products,next:groups.size>100?keys.at(-1):null};
}
export function ownedReceipt(saved,status,current=saved){
 // Explicit receipt/voucher fields only. This is the original saved order,
 // not a client-calculated total or the mutable local cart.
 const text=k=>string(saved[k],2000),num=k=>{if(!integer(saved[k]))throw Error('receipt_unconfirmed');return saved[k];};
 if(!Array.isArray(saved.items)||saved.items.length>51||current.id!==saved.id||!integer(current.total)||typeof current.paymentState!=='string')throw Error('receipt_unconfirmed');
 return {orderId:text('id'),status,customer:text('customer'),phone:text('phone'),address:text('address'),township:text('township'),deliveryService:text('deliveryService'),busGate:text('busGate'),payment:text('payment'),paymentState:string(current.paymentState,120),originalPaymentState:text('paymentState'),currentTotal:current.total,subtotal:num('subtotal'),deliveryFee:num('deliveryFee'),discount:num('discount'),walletUsed:num('walletUsed'),pointsUsed:num('pointsUsed'),total:num('total'),items:saved.items.map(i=>{if(!integer(i.qty)||!integer(i.price))throw Error('receipt_unconfirmed');return {name:string(i.name,300),color:string(i.color,120),qty:i.qty,price:i.price};})};
}
export async function publicPolicy(db){
 const keys=['shop_stock_config','shop_delivery_config','shop_vip_config','shop_member_config','foc_campaign_settings','shop_delivery_stations','shop_categories'];
 const rows=(await db.prepare("SELECT key,body FROM bo_documents WHERE kind='config' AND key IN (SELECT value FROM json_each(?))").bind(JSON.stringify(keys)).all()).results;
 const cfg=Object.fromEntries(rows.map(r=>[r.key,JSON.parse(r.body)]));
 const stock=cfg.shop_stock_config,delivery=cfg.shop_delivery_config;
 if(!integer(stock?.minOrderAmount)||!delivery?.companies)throw Error('public_policy_unconfirmed');
 const arr=x=>Array.isArray(x)?x:Object.values(x??{}),companies=arr(delivery.companies).map(c=>{
  if(!ID.test(c.id??'')||!string(c.name,300))throw Error('public_policy_unconfirmed');
  const raw=Array.isArray(c.townDetails)?c.townDetails:arr(c.townships).map(name=>({name,fee:c.fee,cod:c.isCod}));
  const townDetails=raw.map(t=>{const name=typeof t==='string'?t:t.name,fee=typeof t==='string'?c.fee:t.fee??c.fee,cod=typeof t==='string'?c.isCod:t.cod??c.isCod;if(!string(name,150)||!integer(fee)||typeof cod!=='boolean')throw Error('public_policy_unconfirmed');return {name,fee,cod};});
  return {id:c.id,name:c.name,townDetails,days:string(c.days,120),customerNotice:string(c.customerNotice,400)};
 });
 const stations=arr(cfg.shop_delivery_stations).filter(s=>ID.test(s.id??'')&&(!s.type||s.type==='bus'||String(s.type).includes('ကားဂိတ်'))).map(s=>({id:s.id,name:string(s.name,200),destinations:Array.isArray(s.destinations)?textArray(s.destinations,100):Array.isArray(s.townships)?textArray(s.townships,100):String(s.destinations??s.township??'').split(/[,၊]/).map(x=>x.trim()).filter(Boolean).slice(0,100),duration:string(s.duration,100)}));
 return {stock:{minOrderAmount:stock.minOrderAmount,stockOutMode:['hide','bottom'].includes(stock.stockOutMode)?stock.stockOutMode:'bottom'},companies,stations,categories:arr(cfg.shop_categories).map(c=>typeof c==='string'?string(c,120):string(c.name,120)).filter(Boolean)};
}
