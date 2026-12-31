import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {prepaidOnly,codBadge,codState,renderCodWarnings} from '../client/buyer-cod-notice.mjs';
import {stockStatus} from '../client/buyer-stock.mjs';
const row=(sku,only=false,color='')=>({id:sku,color,qty:1,product:{sku,name:'TEST '+sku,isNonCod:only}});
const yes={name:'TEST City',cod:true},no={name:'TEST Gate',cod:false},normal=row('NORMAL'),prepaid=row('PREPAID',true);
class El{constructor(id){this.id=id;this.hidden=true;this.style={};this.attrs={};this.classes=new Set();this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};}setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}}
test('COD availability: product, route, both and unknown delivery remain distinct',()=>{
 assert.equal(prepaidOnly(prepaid.product),true);assert.equal(prepaidOnly(normal.product),false);
 assert.match(codBadge(),/ငွေကြိုလွှဲ/);
 let r=codState([normal],null);assert.equal(r.allowed,false);assert.equal(r.reason,'');assert.equal(r.deliveryBlocked,false);
 r=codState([normal],yes);assert.equal(r.allowed,true);assert.equal(r.reason,'');
 r=codState([prepaid,normal],yes);assert.equal(r.allowed,false);assert.equal(r.productBlocked,true);assert.match(r.reason,/PREPAID/);assert.doesNotMatch(r.reason,/NORMAL/);assert.equal(r.deliveryBlocked,false);
 r=codState([normal],no);assert.equal(r.productBlocked,false);assert.equal(r.deliveryBlocked,true);assert.match(r.reason,/မြို့နယ်/);
 r=codState([normal,prepaid],no);assert.equal(r.productBlocked,true);assert.equal(r.deliveryBlocked,true);assert.match(r.reason,/PREPAID/);assert.match(r.reason,/မြို့နယ်/);
 assert.equal(codState([],yes).allowed,false);r=codState([normal],yes,'my',true);assert.equal(r.allowed,false);assert.match(r.reason,/လက်ရှိစာရင်း/);
});
test('cart step explains prepaid before city; payment step disables COD and provides accessible separate notice',()=>{
 const cartNotice=new El('cartNotice'),paymentNotice=new El('payNotice'),codCard=new El('cod');
 const draw=(cart,town,step)=>renderCodWarnings({cart,town,step,cartNotice,paymentNotice,codCard});
 draw([prepaid],null,0);assert.equal(cartNotice.hidden,false);assert.match(cartNotice.textContent,/PREPAID/);assert.equal(paymentNotice.hidden,true);assert.equal(codCard.attrs['aria-disabled'],'true');
 draw([prepaid,normal],yes,1);assert.equal(cartNotice.hidden,false);assert.equal(codCard.classes.has('shop-cod-disabled'),true);
 draw([prepaid,normal],yes,2);assert.equal(cartNotice.hidden,true);assert.equal(paymentNotice.hidden,false);assert.equal(codCard.attrs['aria-describedby'],'payNotice');assert.equal(codCard.style.opacity,'0.48');
 // User explicitly removes the prepaid line; existing delivery permits COD, no auto split.
 draw([normal],yes,2);assert.equal(paymentNotice.hidden,true);assert.equal(paymentNotice.textContent,'');assert.equal(codCard.attrs['aria-disabled'],'false');assert.equal(codCard.classes.has('shop-cod-disabled'),false);assert.equal(codCard.attrs['aria-describedby'],undefined);
 draw([normal],no,2);assert.equal(paymentNotice.hidden,false);assert.equal(codCard.attrs['aria-disabled'],'true');assert.match(paymentNotice.textContent,/မြို့နယ်/);
});
test('same SKU across colors is listed once; English labels and stock boundaries retain privacy',()=>{
 const s=codState([row('A',true,'Red'),row('A',true,'Blue'),row('B',true),row('C',true),row('D',true)],yes,'en');assert.match(s.reason,/A, B, C \+1/);assert.match(s.instruction,/Prepay/);
 for(const n of [0,1,4,5,109])assert.equal(stockStatus(n).label.includes(String(n)),n>0&&n<5);
 assert.equal(stockStatus(0,{browseOnly:true}).kind,'recount');
});
test('runtime wiring uses public product flags for image badges, detail and cart; unchanged authoritative server quote and submit',async()=>{
 const runtime=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8'),catalog=await readFile(new URL('../client/existing-storefront-ui.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../original/css/luxury-theme.css',import.meta.url),'utf8'),middleware=await readFile(new URL('../functions/_middleware.js',import.meta.url),'utf8');
 assert.match(catalog,/const badges=add\(meta,'div','shop-card-badges'\);/);assert.match(catalog,/shop-card-cod-ribbon/);assert.match(catalog,/shop-card-prepay/);
 assert.match(runtime,/detailCod.hidden=!prepaidOnly\(p\)/);
 assert.match(runtime,/if\(prepaidOnly\(item.product\)\)add\(copy/);
 assert.match(runtime,/function codAllowed\(\)\{return codState\(cart,town,shopLocale,serverCodBlocked\).allowed/);
 assert.match(runtime,/function renderStep\(n\)\{step=n;renderCodPresentation/);
 assert.match(runtime,/renderLocalEstimate\(\);renderCodPresentation\(\)/);assert.match(runtime,/await send\('quote',\{id,\.\.\.input\}\)/);assert.match(runtime,/await bridge.submit\(\)/);
 assert.match(css,/\.shop-card-badges/);assert.match(css,/\.shop-cod-disabled/);assert.match(css,/out-of-stock \.img-wrap>img/);assert.match(middleware,/"\/client\/buyer-cod-notice\.mjs"/);
});
