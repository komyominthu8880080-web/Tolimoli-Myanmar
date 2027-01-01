import {SHOP_ORIGIN,LOGO,validShareKey,resolveCategory,categoryContains,categoryImage,productImage,publicShareUrl,publicImage} from '../../client/catalog-share.mjs';
import {publicNews} from './storefront-read.mjs';
import {isPrepaidOnly} from './payment-policy.mjs';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src https:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const safeText=(v,n=300)=>typeof v==='string'&&v.trim()&&v.length<=n?v:'';
const visible="kind='product' AND coalesce(json_extract(body,'$.isHidden'),0)<>1 AND coalesce(json_extract(body,'$.stockArchived'),0)<>1";
const fields="key AS id,json_extract(body,'$.id') AS body_id,json_extract(body,'$.name') AS name,json_extract(body,'$.sku') AS sku,json_extract(body,'$.image') AS image,json_extract(body,'$.imageUrl') AS imageUrl,json_extract(body,'$.images') AS images,json_extract(body,'$.category') AS category,json_extract(body,'$.categories') AS categories,json_extract(body,'$.price') AS price,json_extract(body,'$.originalPrice') AS originalPrice,json_extract(body,'$.sortOrder') AS sortOrder,json_extract(body,'$.sharePreviewImage') AS sharePreviewImage,json_extract(body,'$.categoryCoverFor') AS categoryCoverFor,json_extract(body,'$.categoryCoverUpdatedAt') AS categoryCoverUpdatedAt,json_extract(body,'$.isNonCod') AS isNonCod,json_extract(body,'$.nonCod') AS nonCod,json_extract(body,'$.codDisabled') AS codDisabled,json_extract(body,'$.prepaidOnly') AS prepaidOnly";
const array=x=>{try{const a=JSON.parse(x??'[]');return Array.isArray(a)?a.filter(v=>typeof v==='string'):[];}catch{return [];}};
function projected(rows){return rows.filter(p=>p.id===p.body_id&&/^[A-Za-z0-9_-]{1,120}$/.test(p.id)&&safeText(p.name)).map(p=>{const q={...p,images:array(p.images),categories:array(p.categories),categoryCoverFor:array(p.categoryCoverFor)};for(const k of ['isNonCod','nonCod','codDisabled','prepaidOnly'])q[k]=q[k]===1;return {...q,isNonCod:isPrepaidOnly(q)};});}
export function shareRequest(u){
 if(!['/','/index.html','/api/share','/original/','/original/index.html'].includes(u.pathname))return null;
 const p=u.searchParams, keys=[...p.keys()];
 if(!u.search||keys.some(k=>!['product','cat','article','v'].includes(k))||new Set(keys).size!==keys.length||p.has('v')&&!/^\d{1,3}$/.test(p.get('v')))return null;
 const types=['product','cat','article'].filter(k=>p.has(k));if(types.length!==1)return null;
 const kind=types[0];let key=p.get(kind);
 // Old category code escaped twice for non-slug names.
 if(kind==='cat'&&/%[0-9A-F]{2}/i.test(key))try{key=decodeURIComponent(key);}catch{return null;}
 return validShareKey(key)?{kind,key}:null;
}
const NOT_FOUND=()=>new Response('Not available',{status:404,headers:{'Cache-Control':'no-store'}});
export async function catalogShareResponse(request,db){
 const u=new URL(request.url),input=shareRequest(u);
 if(u.origin!==SHOP_ORIGIN||!['GET','HEAD'].includes(request.method)||!input)return NOT_FOUND();
 let {kind,key}=input,title='',picture='',target=key;
 try{
  if(kind==='product'){
   const rows=projected((await db.prepare("SELECT "+fields+" FROM bo_documents WHERE "+visible+" AND (key=? OR json_extract(body,'$.sku')=?) ORDER BY key LIMIT 3").bind(key,key).all()).results);
   const exact=rows.find(x=>x.id===key);const hits=rows.filter(x=>x.sku===key);const p=exact??(hits.length===1?hits[0]:null);if(!p)return NOT_FOUND();
   target=p.id;title=p.name;picture=productImage(p);
  }else if(kind==='cat'){
   const cfg=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key='shop_categories'").first();
   const categories=cfg?Object.values(JSON.parse(cfg.body)).map(x=>typeof x==='string'?x:x?.name).filter(validShareKey):[];
   target=resolveCategory(key,categories);if(!target||target!=='All'&&!categories.includes(target))return NOT_FOUND();
   title=target==='All'?'ပစ္စည်းအားလုံး':target;
   if(target!=='All'){
    // One bounded read of public fields; matching is identical to the client.
    // Category cards never borrow an image from an unrelated category.
    const rows=(await db.prepare("SELECT "+fields+" FROM bo_documents WHERE "+visible+" ORDER BY coalesce(json_extract(body,'$.sortOrder'),9999),key LIMIT 1000").all()).results;
    picture=categoryImage(projected(rows),target);
   }
  }else{
   const news=await publicNews(db),a=news.articles.find(x=>x.id===key);if(!a)return NOT_FOUND();title=a.title;picture=publicImage(a.coverImage);
  }
 }catch{return new Response('Preview temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
 const image=picture||LOGO,canonical=publicShareUrl(kind,target),fragment=new URLSearchParams({[kind]:target}).toString(),destination='/#'+fragment;
 const t=escape(title+' · Tolimoli Myanmar'),img=escape(image),url=escape(canonical),link=escape(destination),desc='Tolimoli Myanmar · သက်ဆိုင်ရာ စာမျက်နှာတွင် အချက်အလက်အသစ်ကို ကြည့်ရှုနိုင်ပါသည်။';
 const html='<!doctype html><html lang="my"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+t+'</title><link rel="canonical" href="'+url+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Tolimoli Myanmar"><meta property="og:title" content="'+t+'"><meta property="og:description" content="'+desc+'"><meta property="og:image" content="'+img+'"><meta property="og:image:secure_url" content="'+img+'"><meta property="og:image:alt" content="'+t+'"><meta property="og:url" content="'+url+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+t+'"><meta name="twitter:description" content="'+desc+'"><meta name="twitter:image" content="'+img+'"><style>body{background:#0b1c39;color:#eed4a4;font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:440px;padding:20px;text-align:center}img{width:100%;max-height:320px;object-fit:contain;background:#fff;border-radius:12px}a{display:block;padding:14px;background:#dec18a;color:#0b1c39;border-radius:10px;text-decoration:none}</style></head><body><main><img src="'+img+'" alt="'+t+'"><h1>'+t+'</h1><a id="catalogShareTarget" href="'+link+'">ဆိုင်တွင် ကြည့်ရန်</a></main><script type="module" src="/client/share-landing.mjs"></script></body></html>';
 return new Response(request.method==='HEAD'?null:html,{headers});
}
