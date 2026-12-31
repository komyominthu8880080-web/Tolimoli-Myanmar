import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {resolveLegacyCatalogQuote} from '../server/business/legacy-authoritative-quote.mjs';
import {BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {deliverySearchGroups,resolveConfiguredDelivery,townshipSearchKey,checkoutDeliveryEstimate,renderCheckoutEstimate,renderConfirmedDeliveryQuote,mountCheckoutDelivery} from '../client/checkout-delivery-ui.mjs';
const townName='ကျောက်ပန်းတောင်းမြို့';
const observed=[{id:'yangon',name:'TEST Yangon Deli',townDetails:[{name:'ရန်ကုန်',fee:3000,cod:true}]},{id:'royal',name:'TEST Royal Deli',days:'TEST 2 days',townDetails:[{name:townName,fee:6000,cod:true}]},{id:'bus',name:'TEST ကားဂိတ်ချ Deli',townDetails:[{name:'ကျောက်ပန်းတောင်း',fee:8000,cod:false}]},{id:'other',name:'TEST Other',townDetails:[{name:'Other Town',fee:9000,cod:true}]}];
const fakeCart=[{product:{price:55000},qty:1}],royal={carrier:observed[1],town:observed[1].townDetails[0]};
const exactKeys=groups=>groups.map(g=>[g.carrier.id,...g.towns.map(t=>t.name)]);
test('township partial keyword, suffix, unicode whitespace; all couriers and exact configured fee/name',()=>{
 for(const q of ['ကျောက်ပန်း','ကျောက်ပန်းတောင်း','ကျောက်ပန်းတောင်းမြို့','ကျောက်ပန်းတောင်းမြို့နယ်','ကျောက်ပန်း\u200bတောင်း ', 'ကျောက် ပန်းတောင်း']){
  const grouped=deliverySearchGroups(observed,q);assert.deepEqual(exactKeys(grouped),[['royal',townName],['bus','ကျောက်ပန်းတောင်း']]);assert.deepEqual(grouped.map(x=>x.towns[0].fee),[6000,8000]);
 }
 assert.equal(townshipSearchKey('ကျောက်ပန်းတောင်းမြို့နယ်'),'ကျောက်ပန်းတောင်း');assert.equal(townshipSearchKey('ဒဂုံမြို့သစ်'),'ဒဂုံမြို့သစ်');
 assert.deepEqual(deliverySearchGroups(observed,'မြို့'),[]);
 assert.deepEqual(exactKeys(deliverySearchGroups(observed,'','yangon')),[['yangon','ရန်ကုန်']]);
 assert.deepEqual(deliverySearchGroups(observed,'no configured place'),[]);
 assert.deepEqual(deliverySearchGroups(observed,''),[]);
 assert.deepEqual(resolveConfiguredDelivery(observed,'royal',townName),royal);
 assert.equal(resolveConfiguredDelivery(observed,'royal','ကျောက်ပန်းတောင်း'),null);
 assert.equal(resolveConfiguredDelivery([...observed,observed[1]],'royal',townName),null);
});
test('estimates of cart+exact delivery do not invent unavailable fees or unconfirmed discounts',()=>{
 assert.deepEqual(checkoutDeliveryEstimate({cart:fakeCart,...royal}),{subtotal:55000,deliveryFee:6000,discount:0,total:61000,taxi:false});
 assert.deepEqual(checkoutDeliveryEstimate({cart:fakeCart}),{subtotal:55000,deliveryFee:null,discount:0,total:55000,taxi:false});
 assert.deepEqual(checkoutDeliveryEstimate({cart:fakeCart,...royal,discountUnconfirmed:true}),{subtotal:55000,deliveryFee:6000,discount:null,total:61000,taxi:false});
 assert.equal(checkoutDeliveryEstimate({cart:[{product:{price:NaN},qty:1}],...royal}),null);
});
class Elem{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.textContent='';this.value='';this.style={};}
 setAttribute(k,v){this.attrs[k]=v;}
 replaceChildren(){this.children=[];this.textContent='';}
 append(e){this.children.push(e);}
 focus(){this.focused=true;}
 flatten(){return [this.textContent,...this.children.map(t=>t.flatten())].join(' ');}
 get options(){return this.children;}
}
function fixture(){
 const ids=['tlmDeliCompanyTabs','tlmTownshipSearch','tlmTownshipSearchClear','tlmTownshipResults','tlmDeliLiveSummary','cartSubTotal','cartDiscountText','cartDeliveryFeeText','cartTotalPrice','stickyCartTotalPrice','stickyDeliBadge','tlmRecapFee','tlmRecapSub','tlmRecapGrand','tlmRecapCompany','tlmRecapTown','tlmRecapEta','customerBusGateSection','checkoutBusGateSelect','customGateInputWrapper','customGateNoteInput','custTownshipInput','paymentQrContainer','chkUseMemberWallet'];
 const by=Object.fromEntries(ids.map(k=>[k,new Elem('div')])),doc={getElementById:id=>by[id]??null,createElement:tag=>new Elem(tag)};
 return {by,doc};
}
test('actual delivery UI search before selecting company; switch browse tab without discarding selection; exact route on click',()=>{
 const {by,doc}=fixture();let selected=null,clears=0,selectedCalls=0;
 const repaint=()=>renderCheckoutEstimate({doc,cart:fakeCart,...(selected??{})});
 const ui=mountCheckoutDelivery({doc,getCompanies:()=>observed,getSelection:()=>selected,onClear:()=>{clears++;selected=null;repaint();},onSelect:s=>{selectedCalls++;selected=s;repaint();}});
 ui.render();assert.equal(by.tlmTownshipSearchClear.hidden,true);assert.match(by.tlmTownshipResults.flatten(),/မြို့နယ် ရိုက်ရှာပါ/);
 by.tlmTownshipSearch.value='ကျောက်ပန်း';by.tlmTownshipSearch.oninput();
 assert.equal(by.tlmTownshipSearchClear.hidden,false);assert.equal(by.tlmTownshipResults.children.length,2);assert.match(by.tlmTownshipResults.flatten(),/TEST Royal Deli.*6,000 Ks.*TEST ကားဂိတ်ချ Deli.*8,000 Ks/u);
 by.tlmTownshipResults.children[0].children[1].onclick();
 assert.deepEqual(selected,royal);assert.equal(selectedCalls,1);assert.equal(by.tlmTownshipSearch.value,townName);assert.equal(by.tlmTownshipSearchClear.hidden,false);assert.equal(by.tlmDeliLiveSummary.hidden,false);
 assert.match(by.cartTotalPrice.textContent,/61,000 Ks/);assert.equal(by.stickyCartTotalPrice.textContent,'61,000 Ks');assert.equal(by.cartDeliveryFeeText.textContent,'6,000 Ks');
 const previousCount=clears;
 by.tlmDeliCompanyTabs.children[3].onclick(); // bus filter refinement
 assert.equal(clears,previousCount);assert.deepEqual(selected,royal);assert.equal(by.tlmTownshipSearch.value,townName);assert.equal(by.tlmTownshipResults.children.length,1);
 by.tlmTownshipResults.children[0].children[1].onclick();assert.equal(selected.carrier.id,'bus');assert.equal(by.stickyCartTotalPrice.textContent,'63,000 Ks');
 by.tlmTownshipSearch.value='unknown';by.tlmTownshipSearch.oninput();assert.equal(selected,null);assert.equal(by.tlmDeliLiveSummary.hidden,true);assert.match(by.tlmTownshipResults.flatten(),/မတွေ့ပါ/);assert.match(by.cartTotalPrice.textContent,/55,000 Ks \+ ပို့ခ/);assert.equal(by.tlmTownshipSearchClear.hidden,false);
 by.tlmTownshipSearchClear.onclick();assert.equal(by.tlmTownshipSearch.value,'');assert.equal(by.tlmTownshipSearchClear.hidden,true);assert.equal(by.tlmTownshipSearch.focused,true);
});
test('authoritative server quote replaces estimate and discount; invalidation removes stale payment totals',()=>{
 const {doc,by}=fixture();
 renderCheckoutEstimate({doc,cart:fakeCart,...royal,discountUnconfirmed:true});
 assert.equal(by.cartDiscountText.textContent,'အတည်ပြုရန်');assert.equal(by.tlmRecapGrand.textContent,'—');
 assert.equal(renderConfirmedDeliveryQuote({doc,...royal,quote:{subtotal:55000,discount:1000,deliveryFee:6000,total:60000},step:2}),true);
 assert.equal(by.stickyCartTotalPrice.textContent,'60,000 Ks');assert.equal(by.cartDiscountText.textContent,'- 1,000 Ks');assert.equal(by.tlmRecapGrand.textContent,'60,000 Ks');
 renderCheckoutEstimate({doc,cart:fakeCart,town:null,carrier:null,discountUnconfirmed:true,step:2});
 assert.equal(by.tlmRecapGrand.textContent,'—');assert.doesNotMatch(by.stickyCartTotalPrice.textContent,/60,000/);assert.match(by.stickyDeliBadge.textContent,/ငွေမလွှဲသေးပါနှင့်/);
});
const runtime=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8');
const middleware=await readFile(new URL('../functions/_middleware.js',import.meta.url),'utf8');
test('exact production runtime route render helper preserves bus gate on same policy refresh; changes invalidate and clear stale gate',()=>{
 const {by,doc}=fixture(),bus={carrier:observed[2],town:observed[2].townDetails[0]};let invalidated=0;
 const context=vm.createContext({
  by:id=>by[id],add:(root,tag,text)=>{const e=new Elem(tag);e.textContent=text;root.append(e);return e;},
  invalid:()=>{invalidated++;},policy:{companies:observed,stations:[{id:'station1',name:'TEST Station',destinations:[townName]}]},carrier:null,town:null,document:doc,mountCheckoutDelivery,resolveConfiguredDelivery
 });
 vm.runInContext(runtime.slice(runtime.indexOf('function renderGate({preserve'),runtime.indexOf('\nconst isBank=')),context);
 context.selectDeliveryChoice(bus); assert.equal(by.customerBusGateSection.style.display,'block');assert.ok(by.checkoutBusGateSelect.options.some(o=>o.value==='station1'));assert.equal(invalidated,1);
 by.checkoutBusGateSelect.value='CUSTOM_OTHER_GATE';by.checkoutBusGateSelect.onchange();by.customGateNoteInput.value='synthetic note';
 context.renderDelivery();assert.equal(by.checkoutBusGateSelect.value,'CUSTOM_OTHER_GATE');assert.equal(by.customGateNoteInput.value,'synthetic note');assert.equal(invalidated,2);
 context.policy={...context.policy,companies:context.policy.companies.map(c=>c.id!=='bus'?c:{...c,townDetails:[{...c.townDetails[0],fee:8500}]})};
 context.renderDelivery();assert.equal(context.town.fee,8500);assert.equal(by.checkoutBusGateSelect.value,'');assert.equal(by.customGateNoteInput.value,'');assert.equal(invalidated,3);
 context.selectDeliveryChoice(royal);assert.equal(by.customerBusGateSection.style.display,'none');assert.equal(by.custTownshipInput.value,townName);assert.equal(invalidated,4);
 context.policy=null;context.renderDelivery();assert.equal(context.town,null);assert.equal(by.custTownshipInput.value,'');assert.equal(invalidated,5);
});
test('production deployment allowlist and actual entrypoint preserve server-only quote and submit',()=>{
 assert.match(middleware,/"\/client\/checkout-delivery-ui\.mjs"/);
 assert.match(runtime,/import\s+\{mountCheckoutDelivery,resolveConfiguredDelivery,renderCheckoutEstimate,renderConfirmedDeliveryQuote\}/);
 assert.match(runtime,/display:\{grandTotal:quote\?\.total\?\?0\}/);
 assert.match(runtime,/if\(seq!==generation\)return false;const id=/);
 assert.match(runtime,/const r=await send\('quote',\{id,\.\.\.input\}\);if\(seq!==generation/);
 assert.match(runtime,/if\(step===1\)\{if\(await review\(\)\)renderStep\(2\);return;\}/);
 assert.match(runtime,/await bridge.submit\(\)/);
});

test('server validates exact route and quoted fee independently of browser estimate; coupon discount remains authoritative',()=>{
 const code='FIXTURE-ONLY',now=1797984000000,actor={scope:BUSINESS_SCOPE,identityVerified:true,role:'shopper',uid:'fixture-buyer'};
 const snapshot={business_scope:BUSINESS_SCOPE,shop_products:[{id:'P1',sku:'SKU1',name:'Synthetic item',price:55000,cost:2000,stock:10}],shop_delivery_config:{companies:observed},shop_stock_config:{minOrderAmount:0},shop_vip_config:{enabled:false},combo_deals:{},promo_codes:{[code]:{code,category:'discount',type:'fixed',val:1000,used:0,limit:1}},shop_members:{}};
 const input={id:'ORD-20261223-1234567890abcdef',cart:[{id:'P1',color:'',qty:1}],contact:{customer:'TEST Receiver',phone:'09200000000',address:'TEST address only',specialNote:''},pricing:{shipping:{carrierId:'royal',township:townName},payment:'COD',memberCode:null,useWallet:false,pointsUsed:0,couponCode:null,giftId:null},expectedTotal:61000};
 const q=(command,snap=snapshot)=>resolveLegacyCatalogQuote({snapshot:snap,actor,command,now}).order;
 const quoted=q(input);assert.equal(quoted.subtotal,55000);assert.equal(quoted.deliveryFee,6000);assert.equal(quoted.total,61000);assert.equal(quoted.discount,0);
 const couponQuote=q({...input,pricing:{...input.pricing,couponCode:code}});assert.equal(couponQuote.discount,1000);assert.equal(couponQuote.total,60000);
 assert.equal(q({...input,expectedTotal:1}).total,61000); // client cannot change server amount
 assert.throws(()=>q({...input,pricing:{...input.pricing,shipping:{carrierId:'royal',township:'UNCONFIGURED'}}}),/delivery_not_configured/);
 const changed={...snapshot,shop_delivery_config:{companies:observed.map(c=>c.id!=='royal'?c:{...c,townDetails:[{...c.townDetails[0],fee:6500}]})}};
 assert.equal(q(input,changed).total,61500);
});

test('unlisted town uses unique explicit bus default, never COD or guessed fee; known destinations and partial search never fall back',async()=>{
 const {unknownTownDelivery,configuredBusFallback,validUnlistedTown,UNLISTED_TOWN_NOTICE}=await import('../client/delivery-fallback.mjs');
 const raw=[...observed.slice(0,2),{id:'bus',name:'TEST ကားဂိတ်ချ Deli',isCod:false,fee:2500,townDetails:[{name:'မုံရွာ (ဂိတ်ချ)',fee:8000,cod:false}]}];
 const free='နမူနာမြို့သစ်';
 const expected=unknownTownDelivery(raw,free);assert.equal(expected.carrier.id,'bus');assert.deepEqual(expected.town,{name:free,fee:2500,cod:false,fallback:true});
 assert.equal(configuredBusFallback(raw).fee,2500);
 for(const q of ['ကျောက်ပန်း','ကျောက်ပန်းတောင်းမြို့နယ်','မုံရွာမြို့','မုံရွာ','မြို့','ရန်ကုန်','', '<script>','123456'])assert.equal(unknownTownDelivery(raw,q),null,q);
 assert.equal(validUnlistedTown('နမူနာမြို့သစ်'),true);
 for(const bad of [{...raw[2],fee:0},{...raw[2],fee:null},{...raw[2],fee:'2500'},{...raw[2],isCod:true},{...raw[2],isCod:undefined},{...raw[2],fee:0,fallbackFee:2500,fallbackPrepaidOnly:true}])assert.equal(unknownTownDelivery([...raw.slice(0,2),bad],free),null);
 assert.equal(unknownTownDelivery([...raw,{...raw[2],id:'bus2'}],free),null);
 const projected=[...raw.slice(0,2),{id:'bus',name:raw[2].name,townDetails:raw[2].townDetails,fallbackFee:2500,fallbackPrepaidOnly:true}];
 assert.deepEqual(resolveConfiguredDelivery(projected,'bus',free).town,expected.town);
 const {by,doc}=fixture();let chosen=null;
 const estimate=()=>renderCheckoutEstimate({doc,cart:fakeCart,...chosen});
 const ui=mountCheckoutDelivery({doc,getCompanies:()=>projected,getSelection:()=>chosen,onClear:()=>{chosen=null;estimate();},onSelect:x=>{chosen=x;estimate();}});
 ui.render();by.tlmTownshipSearch.value=free;by.tlmTownshipSearch.oninput();
 assert.match(by.tlmTownshipResults.flatten(),/ကြိုတင်ငွေလွှဲ/);assert.match(by.tlmTownshipResults.flatten(),/2,500 Ks/);
 assert.equal(chosen,null);by.tlmTownshipResults.children[1].onclick();
 assert.deepEqual(chosen.town,expected.town);assert.equal(by.stickyCartTotalPrice.textContent,'57,500 Ks');
 assert.match(by.tlmDeliLiveSummary.flatten(),new RegExp(UNLISTED_TOWN_NOTICE));
 by.tlmTownshipSearch.value='ကျောက်ပန်း';by.tlmTownshipSearch.oninput();assert.equal(chosen,null);assert.doesNotMatch(by.tlmTownshipResults.flatten(),/စာရင်းတွင် မပါဝင်သဖြင့်/);
});

test('bus freight separate from Deli fee on both checkout steps; non-bus route clears notice and no total changes',async()=>{
 const {BUS_FREIGHT_NOTICE,BUS_DELI_LABEL,BUS_TOTAL_LABEL}=await import('../client/delivery-fallback.mjs');
 const {doc,by}=fixture();
 for(const id of ['cartDeliveryFeeLabel','cartTotalPriceLabel','cartBusFreightNotice','tlmRecapFeeLabel','tlmRecapTotalLabel','tlmRecapBusFreightNotice'])by[id]=new Elem('div');
 const carrier=observed[2],town={name:'TEST Unlisted',fee:2500,cod:false,fallback:true};
 renderCheckoutEstimate({doc,cart:fakeCart,carrier,town,step:1,payment:'kpay'});
 assert.equal(by.cartDeliveryFeeLabel.textContent,BUS_DELI_LABEL);assert.equal(by.cartTotalPriceLabel.textContent,BUS_TOTAL_LABEL);assert.equal(by.cartBusFreightNotice.hidden,false);assert.equal(by.cartBusFreightNotice.textContent,BUS_FREIGHT_NOTICE);assert.equal(by.stickyCartTotalPrice.textContent,'57,500 Ks');
 renderConfirmedDeliveryQuote({doc,carrier,town,quote:{subtotal:55000,discount:0,deliveryFee:2500,total:57500},step:2,payment:'kpay'});
 assert.equal(by.tlmRecapFeeLabel.textContent,BUS_DELI_LABEL);assert.equal(by.tlmRecapTotalLabel.textContent,BUS_TOTAL_LABEL);assert.equal(by.tlmRecapBusFreightNotice.textContent,BUS_FREIGHT_NOTICE);assert.equal(by.tlmRecapGrand.textContent,'57,500 Ks');
 renderCheckoutEstimate({doc,cart:fakeCart,...royal,step:1,payment:'cod'});
 assert.equal(by.cartBusFreightNotice.hidden,true);assert.equal(by.tlmRecapBusFreightNotice.textContent,'');assert.equal(by.cartDeliveryFeeLabel.textContent,'ပို့ဆောင်ခ (Delivery Fee):');assert.equal(by.stickyCartTotalPrice.textContent,'61,000 Ks');
 renderCheckoutEstimate({doc,cart:fakeCart,carrier,town:carrier.townDetails[0],payment:'kpay'});
 assert.equal(by.cartBusFreightNotice.hidden,false);assert.equal(by.stickyCartTotalPrice.textContent,'63,000 Ks');
});
