import {installStorefrontCatalog} from './existing-storefront-ui.mjs';
import {stockStatus} from './buyer-stock.mjs';
import {codBadge,prepaidOnly,renderCodWarnings} from './buyer-cod-notice.mjs';
const by=id=>document.getElementById(id), photo=location.origin+'/cod-stock-v2-test/photo.svg';
const products=[
 {id:'QA-001',sku:'QA-001',name:'TEST Travel Case',price:14000,stock:8,isNonCod:false},
 {id:'QA-002',sku:'QA-002',name:'TEST Travel Bag',price:22000,stock:1,isNonCod:false},
 {id:'QA-003',sku:'QA-003',name:'TEST Storage Case',price:30000,stock:4,isNonCod:true},
 {id:'QA-004',sku:'QA-004',name:'TEST Utility Case',price:18000,stock:0,isNonCod:false}
].map(p=>({...p,images:[photo],colorVariants:[],categories:['TEST'],category:'TEST'}));
let items=[],step=0,delivery=null;
const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener:(...a)=>window.addEventListener(...a),setTimeout:(...a)=>window.setTimeout(...a)};
const draw=()=>{
 by('lines').replaceChildren();
 for(const x of items){const row=document.createElement('div');row.className='line';const left=document.createElement('div');const label=document.createElement('strong');label.textContent=x.product.name+' · '+x.product.sku;left.append(label);if(prepaidOnly(x.product)){const tag=document.createElement('span');tag.className='shop-cod-badge';tag.textContent=codBadge();left.append(tag);}const remove=document.createElement('button');remove.textContent='ဖယ်မည်';remove.onclick=()=>{items=items.filter(i=>i.id!==x.id);draw();};row.append(left,remove);by('lines').append(row);}
 by('cartOpen').textContent='🛒 ခြင်းတောင်း ('+items.length+')';by('payment').hidden=step!==2;by('stepTitle').textContent=step===2?'ငွေပေးချေမှု · TEST':'ခြင်းတောင်း / ပို့ဆောင်ရေး · TEST';
 by('selection').textContent='TEST Total: '+items.reduce((a,x)=>a+x.product.price,0).toLocaleString('en-US')+' Ks';
 const state=renderCodWarnings({cart:items,town:delivery,step,cartNotice:by('cartCod'),paymentNotice:by('payCod'),codCard:by('payMethod_cod')});
 // Native disabled is for this preview's actual <button>; production uses aria and guarded action.
 by('payMethod_cod').disabled=!state.allowed;
 by('next').disabled=!items.length||!delivery;by('next').hidden=step===2;
};
const add=p=>{if(p.stock<=0||items.some(x=>x.id===p.id))return;items.push({id:p.id,color:'',qty:1,product:p});step=0;draw();if(by('detail').open)by('detail').close();if(!by('cart').open)by('cart').showModal();};
const details=p=>{by('detailImage').src=p.images[0];by('detailSku').textContent=p.sku;by('detailName').textContent=p.name;by('detailPrice').textContent=p.price.toLocaleString('en-US')+' Ks';const s=stockStatus(p.stock);const st=by('detailStock');st.className='shop-stock '+s.kind;st.textContent='● '+s.label;by('detailCod').hidden=!prepaidOnly(p);by('detailCod').textContent=prepaidOnly(p)?codBadge():'';by('addDetail').disabled=p.stock===0;by('addDetail').onclick=()=>add(p);by('detail').showModal();};
const catalog=installStorefrontCatalog({target,doc:document,onAdd:(_line,p)=>add(p),onProduct:details,transport:async path=>({json:async()=>path.endsWith('/policy')?{ok:true,policy:{companies:[],stock:{minOrderAmount:0},categories:['TEST']}}:{ok:true,products,next:null}})});
by('closeDetail').onclick=()=>by('detail').close();by('cartOpen').onclick=()=>{step=0;draw();by('cart').showModal();};by('closeCart').onclick=()=>by('cart').close();by('town').onchange=()=>{delivery=by('town').value?{cod:by('town').value==='yes'}:null;draw();};by('next').onclick=()=>{if(items.length&&delivery){step=2;draw();}};for(const [id,label] of [['kp','KBZPay'],['wave','WavePay'],['payMethod_cod','COD']])by(id).onclick=()=>{by('selection').textContent='TEST: '+label+' ရွေးချယ်ထားပါသည်။ တကယ့်အော်ဒါ မတင်ပါ။';};
await catalog.load();
