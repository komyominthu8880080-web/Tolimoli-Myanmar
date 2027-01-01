// Public catalog links only. No customer, checkout, session or financial fields.
export const SHOP_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const LOGO=SHOP_ORIGIN+'/catalog-share-test/care.png';
export const validShareKey=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=120&&!/[<>\u0000-\u001f\u007f]/u.test(v);
const oldCategories=new Map(Object.entries({
 all:'All',promotion:'Promotion',promo:'Promotion',deals:'Promotion',hot:'Promotion','no-cod':'COD မရပစ္စည်းများ',nocod:'COD မရပစ္စည်းများ',
 vibrator:'တုန်စက်',dildo:'ကျားတု',lube:'ချောဆီ',lubricant:'ချောဆီ',masturbator:'မတု',pump:'ကြီးရှည်ကျင့်ပြောင်း',condom:'စီလီကွန်အစွပ်',sleeve:'စီလီကွန်အစွပ်',bdsm:'BDSM ပစ္စည်းများ',anal:'နောက်ပေါက်သုံးပစ္စည်း',delay:'ကြာဆေး',enlarge:'ကြီးဆေး',female:'အမျိုးသမီးသုံးဖီးဆေး',ring:'သုတ်ထိန်းကွင်း','men-underwear':'Men Underwear',underwear:'Men Underwear'
}));
export function normalizedCategory(v){return String(v??'').trim().normalize('NFC').toLowerCase();}
export function resolveCategory(v,names=[]){
 if(!validShareKey(v))return null;
 const exact=names.find(n=>normalizedCategory(n)===normalizedCategory(v));if(exact)return exact;
 const mapped=oldCategories.get(normalizedCategory(v));
 if(mapped==='All')return mapped;
 if(normalizedCategory(v)==='pump')return names.find(n=>['ကြီးရှည်ကျင့်ပြောင်း','ကြီးရှည်ကျင့်ပြောင်း','ကြီးရှည်လေစုပ်ပြောင်း'].map(normalizedCategory).includes(normalizedCategory(n)))??mapped;
 return mapped?names.find(n=>normalizedCategory(n)===normalizedCategory(mapped))??mapped:v;
}
export function categoryContains(p,cat){
 if(cat==='All')return true;
 const norm=normalizedCategory(cat);
 if(norm==='promotion')return Number(p.originalPrice)>Number(p.price)||[p.category,...(p.categories??[])].some(c=>normalizedCategory(c)==='promotion');
 if(norm==='cod မရပစ္စည်းများ')return p.isNonCod===true;
 return [p.category,...(p.categories??[])].some(c=>normalizedCategory(c)===norm);
}
export function publicImage(x){
 if(typeof x!=='string'||!x.trim()||x.length>1000||/[<>\s"']/u.test(x))return '';
 try{const u=new URL(x,SHOP_ORIGIN);if(u.protocol!=='https:'||u.username||u.password||u.hash||[...u.searchParams.keys()].some(k=>/token|secret|password|signature|credential|authorization|^key$|^sig$|^x-amz-/i.test(k)))return '';return u.href;}catch{return '';}
}
export function productImages(p){return [...new Set([...(Array.isArray(p.images)?p.images:[]),p.image,p.imageUrl].map(publicImage).filter(Boolean))];}
export function shareMetadata(p){
 const photos=productImages(p),selected=publicImage(p.sharePreviewImage);
 const categoryCoverFor=Array.isArray(p.categoryCoverFor)?p.categoryCoverFor.filter(n=>validShareKey(n)&&categoryContains(p,n)&&n!=='All').slice(0,20):[];
 return {sharePreviewImage:photos.includes(selected)?selected:'',categoryCoverFor,categoryCoverUpdatedAt:Number.isSafeInteger(p.categoryCoverUpdatedAt)&&p.categoryCoverUpdatedAt>=0?p.categoryCoverUpdatedAt:0};
}
export function productImage(p){return shareMetadata(p).sharePreviewImage||productImages(p)[0]||'';}
export function categoryImage(rows,cat){
 const selected=p=>shareMetadata(p).categoryCoverFor.includes(cat);
 return [...rows].filter(p=>categoryContains(p,cat)).sort((a,b)=>Number(selected(b))-Number(selected(a))||(selected(a)&&selected(b)?shareMetadata(b).categoryCoverUpdatedAt-shareMetadata(a).categoryCoverUpdatedAt:0)||(a.sortOrder??9999)-(b.sortOrder??9999)||String(a.id).localeCompare(String(b.id),'en')).map(productImage).find(Boolean)||'';
}
export function publicShareUrl(kind,key){
 if(!['product','cat','article'].includes(kind)||!validShareKey(key))return '';
 const k=key.toLowerCase();if(!['product','cat'].includes(kind)||!['care','travel','all'].includes(k)||kind==='product'&&k==='all')return '';return SHOP_ORIGIN+'/catalog-share-test/'+kind+'-'+k;
}
export function parseLanding(hash){
 const p=new URLSearchParams(String(hash??'').replace(/^#/,''));if([...p].length!==1)return null;
 const [kind,key]=[...p][0];return ['product','cat','article'].includes(kind)&&validShareKey(key)?{kind,key}:null;
}
export function shareControls({doc,target=globalThis,root,kind,key,title,image='',notice=()=>{},compact=false}){
 const url=publicShareUrl(kind,key);if(!url)return;
 const holder=doc.createElement('div');holder.className='tlm-share-controls'+(compact?' compact':'');root.append(holder);
 const add=(label,aria,fn)=>{const b=doc.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',aria);b.title=aria;b.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();if(doc.body.classList.contains('tlm-privacy-blur')){notice('Privacy Blur ကို အရင်ပိတ်ပါ။');return;}fn();});holder.append(b);return b;};
 const status=doc.createElement('span');status.className='tlm-share-status';status.setAttribute('role','status');holder.append(status);
 const notify=s=>{status.textContent=s;notice(s);};
 function manual(){let input=holder.querySelector('input');if(!input){input=doc.createElement('input');input.readOnly=true;input.value=url;input.setAttribute('aria-label','Share link');input.addEventListener('click',e=>e.stopPropagation());holder.append(input);}input.focus();input.select();notify('Link ကို ရွေးပြီး Copy လုပ်နိုင်ပါသည်။');}
 async function copy(){try{if(!target.navigator.clipboard?.writeText)throw Error();await target.navigator.clipboard.writeText(url);notify('Link ကူးယူပြီးပါပြီ။');}catch{manual();}}
 add(compact?'Share':'Share','Share '+title,()=>{if(typeof target.navigator.share!=='function'){copy();return;}target.navigator.share({title,url}).catch(e=>{if(e?.name!=='AbortError')copy();});});
 add(compact?'Copy':'Copy Link','Copy link '+title,copy);
 // Explicit second gesture: the Web Share API requires activation after the
 // asynchronous image download. No proxy, credentials or third-party posting.
 if(!compact&&image&&typeof target.navigator.share==='function'&&typeof target.navigator.canShare==='function'){
  let file=null;const b=add('ပုံ + Link','Share image and link '+title,async()=>{
   if(file){try{await target.navigator.share({files:[file],title,url});notify('Share ပြီးပါပြီ။');}catch(e){if(e?.name!=='AbortError')notify('ပုံနှင့် Link တစ်ခါတည်း ပို့မရပါ။ Link ကို သီးခြား Share လုပ်ပါ။');}return;}
   b.disabled=true;try{const r=await target.fetch(image,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok||Number(r.headers.get('Content-Length'))>5_000_000)throw Error();const blob=await r.blob();const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[blob.type];if(!ext||blob.size>5_000_000||!blob.size)throw Error();file=new target.File([blob],'shop-photo.'+ext,{type:blob.type});if(!target.navigator.canShare({files:[file],title,url})){file=null;throw Error();}b.textContent='ပုံ + Link ပို့မည်';notify('ပုံ အဆင်သင့်ဖြစ်ပါပြီ။ ထပ်နှိပ်ပြီး Share ပါ။');}catch{notify('ပုံတွဲပို့ရန် မရပါ။ ပုံပါ Link Preview ကို Share လုပ်နိုင်ပါသည်။');}finally{b.disabled=false;}
  });
 }
 return holder;
}
