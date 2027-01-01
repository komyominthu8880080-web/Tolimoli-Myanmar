import {shareMetadata} from '../../client/catalog-share.mjs';
import {readSecondaryPhone} from './order-secondary-phone.mjs';
import {configuredBusFallback} from '../../client/delivery-fallback.mjs';
import {validatedPublicPayments} from './public-payment-accounts.mjs';
import {isPrepaidOnly} from './payment-policy.mjs';
// Public product view and owned immutable receipt. Never serialize raw documents,
// private member rows, supplier cost, evidence, or guest identities.
const ID=/^[A-Za-z0-9_-]{1,120}$/;
const string=(x,max=500)=>typeof x==='string'&&x.length<=max?x:'';
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const image=x=>{if(typeof x!=='string'||x.length>1000)return '';try{const u=new URL(x,'https://www.tolimolimyanmar.com');return u.protocol==='https:'&&!u.username&&!u.password&&!/[<>"'\s]/.test(x)?u.href:'';}catch{return '';}};
// Owner-saved public media links. Older Firebase products stored portrait
// orientation as #vertical, YouTube aliases, and complete iframe snippets.
// Parse only a single inert iframe wrapper and project only a validated URL;
// never forward markup, arbitrary fragments, signed or credential query keys.
const videoFrameAttrs=new Set(['src','title','width','height','style','frameborder','loading','allow','allowfullscreen','webkitallowfullscreen','mozallowfullscreen','referrerpolicy','sandbox']);
function legacyVideoSource(value){
 if(typeof value!=='string'||value.length>4000)return '';
 const s=value.trim();if(!s.startsWith('<'))return s;
 const match=s.match(/^<iframe\b([^<>]*)>\s*<\/iframe\s*>$/i);if(!match)return '';
 let attrs=match[1],src='';const seen=new Set();
 while(attrs.trim()){
  const a=attrs.match(/^\s+([a-z][a-z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/i);if(!a)return '';
  const name=a[1].toLowerCase(),v=a[2]??a[3];
  if(!videoFrameAttrs.has(name)||seen.has(name)||v===undefined&&!['allowfullscreen','webkitallowfullscreen','mozallowfullscreen'].includes(name))return '';
  seen.add(name);if(name==='src')src=(v??'').replace(/&amp;/gi,'&');attrs=attrs.slice(a[0].length);
 }
 return src;
}
function videoUrl(value){
 const x=legacyVideoSource(value);if(!x||x.length>2000||/[<>"'\s]/u.test(x))return null;
 try{
  const u=new URL(x);if(u.protocol!=='https:'||u.username||u.password)return null;
  const legacyPortrait=u.hash.toLowerCase()==='#vertical';if(u.hash&&!legacyPortrait)return null;
  u.hash='';
  const youtube=['www.youtube.com','youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(u.hostname.toLowerCase());
  const boolKeys=new Set(['autoplay','muted','loop','preload','responsive','rel','controls']);
  const seen=new Set();
  for(const [k,v] of [...u.searchParams]){
   if(seen.has(k))return null;seen.add(k);
   // These are nonessential sharing/tracking values and never leave the server.
   if(youtube&&['si','feature'].includes(k)){u.searchParams.delete(k);continue;}
   if(k==='v'){if(!youtube||!/^[A-Za-z0-9_-]{11}$/.test(v))return null;}
   else if(k==='t'){if(!/^(?:\d{1,9}|(?:\d{1,4}h)?(?:\d{1,4}m)?\d{1,4}s|\d{1,4}m)$/.test(v))return null;}
   else if(k==='start'){if(!/^\d{1,9}$/.test(v))return null;}
   else if(!boolKeys.has(k)||!/^(?:0|1|true|false)$/i.test(v))return null;
  }
  return {url:u.href,portrait:legacyPortrait||youtube&&/^\/shorts\//.test(u.pathname)};
 }catch{return null;}
}
function legacyVideoList(value){
 if(Array.isArray(value))return value.slice(0,50);
 // Sparse numeric Firebase arrays can round-trip as objects.
 if(value&&typeof value==='object'){
  const keys=Object.keys(value);
  if(keys.length<=50&&keys.every(k=>/^(?:0|[1-9]\d{0,3})$/.test(k)))return keys.sort((a,b)=>Number(a)-Number(b)).map(k=>value[k]);
 }
 return [];
}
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
  const safe={id:key,name:string(p.name,300),name_en:string(p.name_en,300),sku:string(p.sku,120),category:string(p.category,120),categories:textArray(p.categories),price:p.price,description:string(p.description||p.desc,10000),images:(Array.isArray(p.images)?p.images.slice(0,12):[p.image]).map(image).filter(Boolean),stock:stock.reduce((n,s)=>n+s.qty,0),colors,colorVariants:colors.length?stock.map(s=>({color:s.variant_key,qty:s.qty})):[],isNonCod:isPrepaidOnly(p)};
  Object.assign(safe,shareMetadata({...p,...safe}));
  const parsed=[p.video,...legacyVideoList(p.videos),p.youtube,p.yt,p.pYtLink,p.ytLink].map(videoUrl).filter(Boolean),videos=[...new Set(parsed.map(v=>v.url))].slice(0,12);
  if(videos.length){safe.videos=videos;safe.videoOrientation=['16:9','9:16'].includes(p.videoOrientation)?p.videoOrientation:parsed[0].portrait?'9:16':'16:9';}
  const specs={};for(const key of ['length','width','girth','weight']){const v=string(p[key],120).trim();if(v&&v!=='-'&&v!=='—')specs[key]=v;}if(Object.keys(specs).length)safe.specs=specs;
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
 return {orderId:text('id'),status,customer:text('customer'),phone:text('phone'),...(readSecondaryPhone(saved)?{phone2:readSecondaryPhone(saved)}:{}),address:text('address'),township:text('township'),deliveryService:text('deliveryService'),busGate:text('busGate'),payment:text('payment'),paymentState:string(current.paymentState,120),originalPaymentState:text('paymentState'),currentTotal:current.total,subtotal:num('subtotal'),deliveryFee:num('deliveryFee'),discount:num('discount'),walletUsed:num('walletUsed'),pointsUsed:num('pointsUsed'),total:num('total'),items:saved.items.map(i=>{if(!integer(i.qty)||!integer(i.price))throw Error('receipt_unconfirmed');return {name:string(i.name,300),color:string(i.color,120),qty:i.qty,price:i.price};})};
}
// Explicit public projection for the legacy price-filter configuration.
export function validatedPriceFilters(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.enabled!=='boolean'||typeof v.showCod!=='boolean'||!Array.isArray(v.items)||v.items.length>100)return null;
 const items=[],ids=new Set();
 for(const item of v.items){
  if(!item||typeof item!=='object'||!ID.test(item.id??'')||['all','cod_only','constructor','prototype','__proto__'].includes(item.id)||ids.has(item.id)||typeof item.label!=='string'||!item.label.trim()||item.label.length>120||!integer(item.min)||(item.max!=null&&(!integer(item.max)||item.max<item.min)))return null;
  ids.add(item.id);items.push({id:item.id,label:item.label,min:item.min,max:item.max??null});
 }
 return {enabled:v.enabled,showCod:v.showCod,items};
}
// Articles: public data only after explicit status and bounded field
// validation. Render markup through known DOM nodes, never innerHTML.
const articleText=(v,max)=>typeof v==='string'&&v.length<=max;
const articleUrl=v=>v===''?true:typeof v==='string'&&v.length<=2000&&/^https:\/\//.test(v)&&!/[<>"'\s]/.test(v)&&(()=>{try{const u=new URL(v);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}})();
export const articleFields=['title','type','category','status','relatedProduct','coverImage','directVideo','summary','content','socialLinks','isPinned'];
export function validatedArticle(id,r){
 if(!ID.test(id??'')||['constructor','prototype','__proto__'].includes(id)||!r||typeof r!=='object'||Array.isArray(r))return null;
 const article={id};for(const k of ['title','type','category','relatedProduct','summary','content','coverImage','directVideo']){const v=r[k]??'',max=k==='content'?20000:k==='summary'?1000:['coverImage','directVideo'].includes(k)?2000:300;if(!articleText(v,max))return null;article[k]=v;}
 if(!article.title.trim()||!['published','draft'].includes(r.status)||typeof r.isPinned!=='boolean'||!integer(r.updatedAt)||!articleUrl(article.coverImage)||!articleUrl(article.directVideo))return null;
 // Only harmless formatting tags without attributes; unknown markup is
 // rejected instead of executing or silently altering published content.
 if((article.content.match(/<[^>]*>/g)??[]).some(t=>!/^<\/?(?:b|strong|i|em|h3|ul|ol|li|p)>$|^<br\s*\/?>$/i.test(t)))return null;
 const links=r.socialLinks??[];if(!Array.isArray(links)||links.length>20)return null;
 article.socialLinks=[];for(const l of links){if(!l||typeof l!=='object'||!articleText(l.platform,40)||!l.url||!articleUrl(l.url)||!articleText(l.label??'',120))return null;article.socialLinks.push({platform:l.platform,url:l.url,label:l.label??''});}
 return {...article,status:r.status,isPinned:r.isPinned,updatedAt:r.updatedAt};
}
export function validatedArticleCollection(v){
 if(!v||typeof v!=='object'||!Array.isArray(v.items)||v.items.length>100)return null;
 const items=[],ids=new Set();for(const r of v.items){const item=validatedArticle(r?.id,r);if(!item||ids.has(item.id))return null;ids.add(item.id);items.push(item);}
 if(JSON.stringify(items).length>250000)return null;return {items};
}
export const bannerFields=['newsTitle','newsBody','newsEnable','promoText','promoEnable','trustEnable','trustItems'];
export const defaultTrustItems=['၁၀၀% လျှို့ဝှက်ထုပ်ပိုးမှု','ရန်ကုန် (24hr အတွင်း)','နယ် COD (3/4 ရက်အတွင်း)'];
export function validatedBanners(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||!articleText(v.newsTitle,300)||!articleText(v.newsBody,5000)||!articleText(v.promoText,500)||typeof v.newsEnable!=='boolean'||typeof v.promoEnable!=='boolean'||typeof v.trustEnable!=='boolean'||!Array.isArray(v.trustItems)||v.trustItems.length>12||v.trustItems.some(x=>!articleText(x,120)||!x.trim())||v.newsEnable&&!v.newsTitle.trim()||v.promoEnable&&!v.promoText.trim())return null;
 return Object.fromEntries(bannerFields.map(k=>[k,v[k]]));
}
// Read-only published news remains available during physical stock recount.
// Never expose unpublished drafts, legacy browser contents or other configs.
export async function publicNews(db){
 const rows=(await db.prepare("SELECT key,body FROM bo_documents WHERE kind='config' AND key IN('shop_articles','shop_public_banners')").all()).results;
 const docs=Object.fromEntries(rows.map(r=>[r.key,JSON.parse(r.body)])),articles=validatedArticleCollection(docs.shop_articles),b=validatedBanners(docs.shop_public_banners);
 return {banners:b?{newsEnable:b.newsEnable,newsTitle:b.newsEnable?b.newsTitle:'',newsBody:b.newsEnable?b.newsBody:'',promoEnable:b.promoEnable,promoText:b.promoEnable?b.promoText:'',trustEnable:b.trustEnable,trustItems:b.trustEnable?b.trustItems:[]}:null,articles:articles?articles.items.filter(a=>a.status==='published').sort((a,b)=>Number(b.isPinned)-Number(a.isPinned)||b.updatedAt-a.updatedAt):[]};
}
// Publish only an address explicitly saved and approved as a public BUSINESS
// location. Never infer approval from legacy address/phone/note or station type.
export function publicStationAddress(s){
 const v=s?.publicAddress;
 return s?.publicAddressApproved===true&&typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=300&&!/[<>\u0000-\u001f\u007f]/u.test(v)&&!/https?:\/\/|www\.|\b[^ ]+@[^ ]+\.[^ ]+\b/i.test(v)?v:'';
}
export async function publicPolicy(db,{directory=false}={}){
 const keys=['shop_stock_config','shop_delivery_config','shop_vip_config','shop_member_config','foc_campaign_settings','shop_delivery_stations','shop_categories','shop_public_payment_accounts','shop_price_filter_config','shop_articles','shop_public_banners'];
 const rows=(await db.prepare("SELECT key,body FROM bo_documents WHERE kind='config' AND key IN (SELECT value FROM json_each(?))").bind(JSON.stringify(keys)).all()).results;
 const cfg=Object.fromEntries(rows.map(r=>[r.key,JSON.parse(r.body)]));
 const stock=cfg.shop_stock_config,delivery=cfg.shop_delivery_config;
 if(!integer(stock?.minOrderAmount)||!delivery?.companies)throw Error('public_policy_unconfirmed');
 const arr=x=>Array.isArray(x)?x:Object.values(x??{}),busFallback=configuredBusFallback(delivery.companies),companies=arr(delivery.companies).map(c=>{
  if(!ID.test(c.id??'')||!string(c.name,300))throw Error('public_policy_unconfirmed');
  const raw=Array.isArray(c.townDetails)?c.townDetails:arr(c.townships).map(name=>({name,fee:c.fee,cod:c.isCod}));
  const townDetails=raw.map(t=>{const name=typeof t==='string'?t:t.name,fee=typeof t==='string'?c.fee:t.fee??c.fee,cod=typeof t==='string'?c.isCod:t.cod??c.isCod;if(!string(name,150)||!integer(fee)||typeof cod!=='boolean')throw Error('public_policy_unconfirmed');return {name,fee,cod};});
  return {id:c.id,name:c.name,townDetails,days:string(c.days,120),customerNotice:string(c.customerNotice,400),...(busFallback?.carrier===c?{fallbackFee:busFallback.fee,fallbackPrepaidOnly:true}:{})};
 });
 const isBus=s=>!s.type||s.type==='bus'||String(s.type).includes('ကားဂိတ်');
 const sourceStations=arr(cfg.shop_delivery_stations).filter(s=>s&&ID.test(s.id??''));
 const stationProjection=s=>({id:s.id,name:string(s.name,200),destinations:Array.isArray(s.destinations)?textArray(s.destinations,100):Array.isArray(s.townships)?textArray(s.townships,100):String(s.destinations??s.township??'').split(/[,၊]/).map(x=>x.trim()).filter(Boolean).slice(0,100),duration:string(s.duration,100)});
 const directoryMeta=s=>({publicAddress:publicStationAddress(s),fee:integer(s.deliFee)&&s.deliFee<=100000000?s.deliFee:null});
 const stations=sourceStations.filter(isBus).map(s=>({...stationProjection(s),...(directory?directoryMeta(s):{})}));
 // Non-bus station names and addresses were not public in the previous API:
 // expose only explicitly approved branch records. Do not add them to checkout.
 const branches=directory?sourceStations.filter(s=>!isBus(s)&&publicStationAddress(s)).map(s=>({...stationProjection(s),...directoryMeta(s)})):[];
 const articles=validatedArticleCollection(cfg.shop_articles);
 const b=validatedBanners(cfg.shop_public_banners);
 return {banners:b?{newsEnable:b.newsEnable,newsTitle:b.newsEnable?b.newsTitle:'',newsBody:b.newsEnable?b.newsBody:'',promoEnable:b.promoEnable,promoText:b.promoEnable?b.promoText:'',trustEnable:b.trustEnable,trustItems:b.trustEnable?b.trustItems:[]}:null,articles:articles?articles.items.filter(a=>a.status==='published').sort((a,b)=>Number(b.isPinned)-Number(a.isPinned)||b.updatedAt-a.updatedAt):[],priceFilters:validatedPriceFilters(cfg.shop_price_filter_config),stock:{minOrderAmount:stock.minOrderAmount,stockOutMode:['hide','bottom'].includes(stock.stockOutMode)?stock.stockOutMode:'bottom'},companies,stations,...(directory?{branches}:{}),payments:validatedPublicPayments(cfg.shop_public_payment_accounts),categories:arr(cfg.shop_categories).map(c=>typeof c==='string'?string(c,120):string(c.name,120)).filter(Boolean)};
}
