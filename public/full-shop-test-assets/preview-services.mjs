// FULL TEST ONLY. Synthetic catalog, no D1 reads, no contact/checkout/payment or production authority.
// The only remote requests are existing separately pinned independent TEST config/identity and canned TEST chat.
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
const PROJECT='tolimoli-shopper-auth-qa24',NUMBER='863659181413',APP='1:'+NUMBER+':web:002acb696520ac33de8d8c',PIN='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc';
if(location.origin!==ORIGIN||!['/full-shop-test','/full-shop-test.html'].includes(location.pathname)||location.search)throw Error('TEST_ONLY');
const sample=(i,id,sku,name,category,price,stock,colorVariants=[],extra={})=>Object.freeze({id,sku,name:'TEST ONLY '+name,name_en:'TEST ONLY '+name,category,categories:[category],price,stock,colorVariants,description:'TEST နမူနာပစ္စည်း · '+name+' · ပစ္စည်းအစစ်မဟုတ်ပါ။',images:[ORIGIN+'/full-shop-test-assets/media/product-'+i+'.svg'],isNonCod:false,sortOrder:i,...extra});
const products=Object.freeze([
 sample(1,'qa-care','QA-CARE-01','Care Kit','Care',15000,7,[{color:'Navy',qty:5},{color:'Gold',qty:2}],{originalPrice:18000,videos:[ORIGIN+'/full-shop-test-assets/media/sample.mp4'],videoOrientation:'9:16',specs:{width:'12 cm',weight:'TEST sample'}}),
 sample(2,'qa-case','QA-CASE-02','Travel Case','Accessories',22000,4,[{color:'Gold',qty:4},{color:'Black',qty:0}]),
 sample(3,'qa-pouch','QA-POUCH-03','Cotton Pouch','Accessories',9000,6),
 sample(4,'qa-notes','QA-NOTE-04','Notebook','Daily',8000,8,[],{videos:[ORIGIN+'/full-shop-test-assets/media/sample.mp4'],videoOrientation:'9:16'}),
 sample(5,'qa-round','QA-ROUND-05','Round Case','Accessories',12500,0),
 sample(6,'qa-cloth','QA-CLOTH-06','Soft Cloth','Care',6500,10,[{color:'Blue',qty:8},{color:'Silver',qty:2}],{isNonCod:true}),
 sample(7,'qa-bag','QA-BAG-07','Daily Bag','Daily',27000,3),
 sample(8,'qa-cover','QA-COVER-08','Cover Case','Accessories',11000,5)
]);
const policy=Object.freeze({companies:[{id:'test-delivery',name:'TEST Delivery',townDetails:[{name:'TEST Yangon',fee:3000,cod:true},{name:'TEST Mandalay',fee:4000,cod:false}]}],stations:[],stock:{minOrderAmount:0,stockOutMode:'bottom'},categories:['Care','Accessories','Daily'],payments:{},banners:{promoEnable:false,trustEnable:false,newsEnable:false},articles:[],priceFilters:{enabled:false}});
export async function previewFetch(path,options={}){
 const allowed=typeof path==='string'&&['/api/business/policy','/api/business/catalog','/api/business/browse','/api/business/delivery-info','/api/business/news'].includes(path);
 if(!allowed||options.method!=='POST')return Response.json({ok:false,code:'TEST_checkout_off'},{status:403});
 let body;try{body=JSON.parse(options.body||'{}');}catch{return Response.json({ok:false},{status:400});}
 if(path.endsWith('/policy'))return Response.json({ok:true,testOnly:true,policy});
 if(path.endsWith('/catalog')||path.endsWith('/browse'))return body.after===''?Response.json({ok:true,testOnly:true,products,next:null}):Response.json({ok:false},{status:400});
 if(path.endsWith('/delivery-info'))return Response.json({ok:true,testOnly:true,companies:policy.companies,stations:[]});
 return Response.json({ok:true,testOnly:true,news:{banners:policy.banners,articles:[]}});
}
export const chatProducts=new Set(['qa-care','qa-case','qa-pouch']);
export const questions=Object.freeze({availability:'TEST · ပစ္စည်းရရှိနိုင်မှု သိလိုပါသည်။',detail:'TEST · ပစ္စည်းအကြောင်း ပိုသိလိုပါသည်။',delivery:'TEST · ပို့ဆောင်မှု အကြောင်း မေးလိုပါသည်။'});
export function previewDraft(p,k,color=''){return p&&Object.hasOwn(questions,k)?['ပစ္စည်းအမည်: '+p.name,'SKU: '+p.sku,'ဈေးနှုန်း: '+p.price.toLocaleString('en-US')+' Ks',...(!chatProducts.has(p.id)&&color?['အရောင်: '+color]:[]),'',questions[k]].join('\n'):'';}
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let token=null,auth=null,sdk=null,preparing=null,epoch=0,busy=false;
const call=async(path,body={},candidate=token,config=false)=>{
 if(location.origin!==ORIGIN||location.search||!['config','identity','read','send'].includes(path)||config!==(path==='config'))throw Error('test_gate');
 const url=(config?'/api/independent-google-test/':'/api/independent-shop-test/')+path;
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(candidate?{Authorization:'Bearer '+candidate}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)});
 const j=await r.json();if(!r.ok||j.ok!==true||j.testOnly!==true)throw Error('test_unconfirmed');return j;
};
async function prepare(){
 if(auth&&sdk)return true;
 if(preparing)return preparing;
 preparing=(async()=>{const j=await call('config',{},null,true),c=j.config;if(!c||Object.keys(c).length!==5||c.projectId!==PROJECT||c.projectNumber!==NUMBER||c.authDomain!==PROJECT+'.firebaseapp.com'||c.appId!==APP||!/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey||'')||j.fingerprint!==PIN||await sha(JSON.stringify([c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey]))!==PIN)throw Error('pin_mismatch');
 const base='https://www.gstatic.com/firebasejs/13.5.1/';
 const [a,b]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
 const app=a.initializeApp({projectId:c.projectId,authDomain:c.authDomain,appId:c.appId,apiKey:c.apiKey},'full-shop-preview-test');
 try{const candidate=b.initializeAuth(app,{persistence:b.inMemoryPersistence,popupRedirectResolver:b.browserPopupRedirectResolver});await candidate.authStateReady();if(candidate.currentUser)await b.signOut(candidate);auth=candidate;sdk=b;return true;}catch(e){await a.deleteApp(app);throw e;}
 })().finally(()=>{preparing=null;});return preparing;
}
async function login(active){
 if(!auth||!sdk||token||busy||typeof active!=='function'||!active())return false;
 busy=true;const e=++epoch;let candidate=null,ok=false;
 try{const provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const r=await sdk.signInWithPopup(auth,provider);if(e!==epoch||!active()||r.providerId!=='google.com'||r.user?.emailVerified!==true)throw Error('test_cancelled');candidate=await r.user.getIdToken();if(typeof candidate!=='string'||!candidate||candidate.length>12000||e!==epoch||!active())throw Error('test_cancelled');
 const identity=await call('identity',{},candidate);if(e!==epoch||!active()||identity.accountVerified!==true||identity.memberLinked!==false)throw Error('test_identity_unconfirmed');ok=true;
 }catch{ok=false;}finally{try{await sdk.signOut(auth);if(auth.currentUser)ok=false;}catch{ok=false;auth=null;sdk=null;}if(ok&&epoch===e&&active()){token=candidate;}else ok=false;candidate=null;busy=false;}
 return ok;
}
async function logout(){epoch++;token=null;busy=false;if(auth&&sdk)try{await sdk.signOut(auth);}catch{}}
async function read(){const t=token,e=epoch;if(!t)throw Error('test_signin_required');const j=await call('read',{},t);if(token!==t||e!==epoch)throw Error('test_cancelled');return j;}
async function send(c){const t=token,e=epoch;if(!t||!c||!chatProducts.has(c.productId)||!Object.hasOwn(questions,c.kind)||!/^MSG-[a-f0-9]{32}$/.test(c.op)||Object.keys(c).sort().join(',')!=='kind,op,productId')throw Error('test_invalid');const j=await call('send',{productId:c.productId,kind:c.kind,op:c.op},t);if(token!==t||e!==epoch)throw Error('test_cancelled');return j;}
export const previewAuth=Object.freeze({prepare,login,logout,read,send,signedIn:()=>!!token});
