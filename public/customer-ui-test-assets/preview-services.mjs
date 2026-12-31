// Combined customer TEST-only preview. No network request or session, and no data writes.
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
if(location.origin!==ORIGIN||!['/customer-ui-test','/customer-ui-test.html'].includes(location.pathname)||location.search)throw Error('TEST_ONLY');
const sample=(i,id,sku,name,category,price,stock,colorVariants=[],extra={})=>Object.freeze({id,sku,name:'TEST ONLY '+name,name_en:'TEST ONLY '+name,category,categories:[category],price,stock,colorVariants,description:'TEST နမူနာပစ္စည်း · '+name+' · ပစ္စည်းအစစ်မဟုတ်ပါ။',images:[ORIGIN+'/full-shop-test-assets/media/product-'+i+'.svg'],isNonCod:false,sortOrder:i,...extra});
const products=Object.freeze([
 sample(1,'qa-care','QA-CARE-01','Care Kit','Care',15000,7,[{color:'Navy',qty:5},{color:'Gold',qty:2}],{originalPrice:18000,videos:[ORIGIN+'/full-shop-test-assets/media/sample.mp4',ORIGIN+'/customer-ui-test-assets/provider-test'],videoOrientation:'9:16',specs:{width:'12 cm',weight:'TEST sample'}}),
 sample(2,'qa-case','QA-CASE-02','Travel Case','Accessories',22000,4,[{color:'Gold',qty:4},{color:'Black',qty:0}]),
 sample(3,'qa-pouch','QA-POUCH-03','Cotton Pouch','Accessories',9000,6),
 sample(4,'qa-notes','QA-NOTE-04','Notebook','Daily',8000,8,[],{images:[ORIGIN+'/full-shop-test-assets/media/product-4.svg',ORIGIN+'/full-shop-test-assets/media/product-8.svg'],videos:[ORIGIN+'/full-shop-test-assets/media/sample.mp4'],videoOrientation:'9:16'}),
 sample(5,'qa-round','QA-ROUND-05','Round Case','Accessories',12500,0),
 sample(6,'qa-cloth','QA-CLOTH-06','Soft Cloth','Care',6500,10,[{color:'Blue',qty:8},{color:'Silver',qty:2}],{isNonCod:true}),
 sample(7,'qa-bag','QA-BAG-07','Daily Bag','Daily',27000,3),
 sample(8,'qa-cover','QA-COVER-08','Cover Case','Accessories',11000,5)
]);
const branches=[{id:'qa-branch-1',name:'TEST Delivery Office',publicAddress:'TEST အမှတ် ၁ · နမူနာ လမ်း (လိပ်စာအစစ် မဟုတ်ပါ)',fee:1500,duration:'TEST 1 day',destinations:['TEST Yangon']}];
const stations=[{id:'qa-station-1',name:'TEST Bus Gate',publicAddress:'TEST အမှတ် ၂ · နမူနာ ဂိတ်လမ်း (လိပ်စာအစစ် မဟုတ်ပါ)',fee:2000,duration:'TEST 2 days',destinations:['TEST Mandalay']},{id:'qa-station-2',name:'TEST Unconfirmed Gate',destinations:['TEST Bago']}];
const policy=Object.freeze({companies:[{id:'test-delivery',name:'TEST Delivery',townDetails:[{name:'TEST Yangon',fee:3000,cod:true},{name:'TEST Mandalay',fee:4000,cod:false}]}],stations,stock:{minOrderAmount:0,stockOutMode:'bottom'},categories:['Care','Accessories','Daily'],payments:{},banners:{promoEnable:false,trustEnable:false,newsEnable:false},articles:[],priceFilters:{enabled:false}});
export async function previewFetch(path,options={}){
 const allowed=typeof path==='string'&&['/api/business/policy','/api/business/catalog','/api/business/browse','/api/business/delivery-info','/api/business/news'].includes(path);
 if(!allowed||options.method!=='POST')return Response.json({ok:false,code:'TEST_checkout_off'},{status:403});
 let body;try{body=JSON.parse(options.body||'{}');}catch{return Response.json({ok:false},{status:400});}
 if(path.endsWith('/policy'))return Response.json({ok:true,testOnly:true,policy});
 if(path.endsWith('/catalog')||path.endsWith('/browse'))return body.after===''?Response.json({ok:true,testOnly:true,products,next:null}):Response.json({ok:false},{status:400});
 if(path.endsWith('/delivery-info'))return Response.json({ok:true,testOnly:true,companies:policy.companies,stations,branches});
 return Response.json({ok:true,testOnly:true,news:{banners:policy.banners,articles:[]}});
}
export const chatProducts=new Set(['qa-care','qa-case','qa-pouch']);
export const questions=Object.freeze({availability:'TEST · ပစ္စည်းရရှိနိုင်မှု သိလိုပါသည်။',detail:'TEST · ပစ္စည်းအကြောင်း ပိုသိလိုပါသည်။',delivery:'TEST · ပို့ဆောင်မှု အကြောင်း မေးလိုပါသည်။'});
export function previewDraft(p,k,color=''){return p&&Object.hasOwn(questions,k)?['ပစ္စည်းအမည်: '+p.name,'SKU: '+p.sku,'ဈေးနှုန်း: '+p.price.toLocaleString('en-US')+' Ks',...(!chatProducts.has(p.id)&&color?['အရောင်: '+color]:[]),'',questions[k]].join('\n'):'';}

let mockSignedIn=false;export const previewAuth=Object.freeze({signedIn:()=>mockSignedIn,mockSignIn:()=>{mockSignedIn=true;},logout:async()=>{mockSignedIn=false;},read:async()=>({ready:false,enabled:false,readOnly:true,messages:[]}),send:async()=>{throw Error('TEST_CHAT_OFF');}});
