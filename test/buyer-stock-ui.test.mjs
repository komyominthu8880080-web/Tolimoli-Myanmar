import test from 'node:test';
import assert from 'node:assert/strict';
import {stockStatus,cardStockStatus,variantQty,availableToAdd,initialVariant,quantityControls} from '../client/buyer-stock.mjs';

test('customer stock presentation hides exact positive counts from five onward',()=>{
 for(const [qty,kind] of [[0,'empty'],[1,'low'],[4,'low'],[5,'available'],[6,'available'],[109,'available']]){
  const s=stockStatus(qty);assert.equal(s.kind,kind);
  assert.equal(s.label.includes(String(qty)),qty>0&&qty<5);
 }
 assert.match(stockStatus(0).label,/ပစ္စည်းကုန်/);
 assert.match(stockStatus(4).label,/အရေအတွက် 4 သာကျန်/);
 assert.equal(stockStatus(109).label,'Stock ရှိ');
 assert.equal(stockStatus(5,{locale:'en'}).label,'In stock');
 assert.equal(stockStatus(4,{locale:'en'}).label,'Low stock · Only 4 left');
 assert.equal(stockStatus(109,{browseOnly:true}).kind,'recount');
});
test('only sole stocked variant is automatically selected; others are explicit',()=>{
 const p={id:'P',stock:109,colorVariants:[{color:'Pink',qty:109}]};assert.equal(initialVariant(p),'Pink');assert.equal(variantQty(p,''),0);assert.equal(variantQty(p,'Pink'),109);
 p.colorVariants.push({color:'Blue',qty:0});assert.equal(initialVariant(p),'Pink');
 p.colorVariants[1].qty=4;assert.equal(initialVariant(p),'');assert.equal(variantQty(p,'Blue'),4);
 p.colorVariants=[{color:'Pink',qty:0}];assert.equal(initialVariant(p),'');assert.equal(variantQty(p,'Pink'),0);
});
test('cart draft quantity stays within actual selected variant and QA cap',()=>{
 const p={id:'P',stock:113,colorVariants:[{color:'Pink',qty:109},{color:'Blue',qty:4}]};
 const cart=[{id:'P',color:'Pink',qty:108},{id:'P',color:'Blue',qty:1}];assert.equal(availableToAdd(p,'Pink',{cart}),1);assert.equal(availableToAdd(p,'Blue',{cart}),3);assert.equal(availableToAdd(p,'',{cart}),0);assert.equal(availableToAdd(p,'Pink',{test:true}),2);
 assert.equal(availableToAdd({id:'B',stock:6,colorVariants:[]},'',{cart:[{id:'B',color:'',qty:2}]}),4);
 for(const [q,max,gate,want] of [[1,109,true,{minus:false,plus:true,add:true}],[2,109,true,{minus:true,plus:true,add:true}],[4,4,true,{minus:true,plus:false,add:true}],[1,0,true,{minus:false,plus:false,add:false}],[2,6,false,{minus:false,plus:false,add:false}],[2,1,true,{minus:true,plus:false,add:false}]]){
  assert.deepEqual(quantityControls(q,max,gate),want);
 }
});
import {readFile} from 'node:fs/promises';
import {installStorefrontCatalog} from '../client/existing-storefront-ui.mjs';

class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.className='';this.textContent='';this.disabled=false;this.style={};this.classList={toggle:(c,yes)=>{this.className=this.className.split(' ').filter(x=>x!==c).concat(yes?[c]:[]).join(' ');},add:c=>{this.className+=' '+c;}};}
 append(...children){for(const e of children){e.parentNode=this;this.children.push(e);}}
 before(e){e.parentNode=this;}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);}
 replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attributes[k]=v;}
 getAttribute(k){return this.attributes[k];}
 querySelectorAll(sel){return this.children.flatMap(e=>[...(sel===e.tagName||sel.startsWith('.')&&e.className.split(' ').includes(sel.slice(1))?[e]:[]),...e.querySelectorAll(sel)]);}
 querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
 addEventListener(){}
 click(){if(!this.disabled)this.onclick?.({stopPropagation(){}});}
}
test('catalog adapter renders low and sold-out cards without hiding details even when older policy says hide',async()=>{
 const grid=new Element('div'),doc={getElementById:id=>id==='productGrid'?grid:null,createElement:t=>new Element(t)};
 const fixtures=[0,1,4,5,6].map(stock=>({id:'QA'+stock,sku:'SKU'+stock,name:'Synthetic '+stock,price:1000,stock,colorVariants:[],categories:[],images:[]}));
 const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener(){},setTimeout(){}};
 let viewed=null;const catalogue=installStorefrontCatalog({target,doc,onAdd:()=>assert.fail('no order/cart action expected'),onProduct:p=>{viewed=p.id;},transport:async path=>({json:async()=>path.endsWith('/policy')?{ok:true,policy:{companies:[],stock:{minOrderAmount:0,stockOutMode:'hide'}}}:{ok:true,products:fixtures,next:null}})});
 assert.equal(await catalogue.load(),true);assert.equal(grid.children.length,fixtures.length);
 for(const p of fixtures){
  const card=grid.children.find(e=>e.querySelector('.shop-sku')?.textContent===p.sku);assert.ok(card);
  const state=card.querySelector('.shop-stock');assert.ok(state.className.includes(stockStatus(p.stock).kind));assert.equal(state.textContent,'● '+cardStockStatus(p.stock).label);
  assert.equal(card.querySelector('.tlm-card-cart').disabled,p.stock===0);
  card.querySelector('.shop-view').click();assert.equal(viewed,p.id);
 }
});

test('runtime quantity handlers auto-select the only variant, update price and bounds, do not bypass checkout',async()=>{
 const source=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8'),start=source.indexOf(' // A product with exactly one available color'),end=source.indexOf('\n}\n\nfunction renderGate(',start);
 assert.ok(start>0&&end>start);
 const section=source.slice(start,end);
 const args=['p','cart','test','policy','confirmed','stock','shopLocale','options','qtyRoot','colorRoot','footPrice','buy','chatBtn','add','button','fmt','stockStatus','variantQty','availableToAdd','initialVariant','quantityControls','stopDetailMedia','close','openShopChat','addLine','open'];
 const run=new Function(...args,section);
 function detail(p,{gate=true,cart=[],confirmed=null}={}){
  const nodes={stock:new Element('span'),options:new Element('section'),qtyRoot:new Element('div'),colorRoot:new Element('div'),footPrice:new Element('strong'),buy:new Element('button'),chatBtn:new Element('button')},actions=[];
  const add=(root,tag,text,cls)=>{const e=new Element(tag);e.textContent=text??'';e.className=cls??'';root.append(e);return e;};
  const button=(root,t,fn)=>{const e=add(root,'button',t);e.onclick=fn;return e;};
  run(p,cart,false,gate?{}:null,confirmed,nodes.stock,'my',nodes.options,nodes.qtyRoot,nodes.colorRoot,nodes.footPrice,nodes.buy,nodes.chatBtn,add,button,String,stockStatus,variantQty,availableToAdd,initialVariant,quantityControls,()=>{},()=>{},()=>{},(line)=>actions.push(line),()=>{});
  const [minus,plus]=nodes.qtyRoot.querySelectorAll('button'),num=nodes.qtyRoot.querySelectorAll('span')[1];return {...nodes,minus,plus,num,actions};
 }
 const p={id:'P1',stock:109,price:2500,colorVariants:[{color:'Pink',qty:109}]};
 const single=detail(p);assert.equal(single.colorRoot.children[0].getAttribute('aria-pressed'),'true');assert.doesNotMatch(single.colorRoot.children[0].textContent,/109/);assert.equal(single.plus.disabled,false);single.plus.click();assert.equal(single.num.textContent,'2');assert.equal(single.footPrice.textContent,'5000');single.minus.click();assert.equal(single.num.textContent,'1');single.buy.click();assert.deepEqual(single.actions,[{id:'P1',color:'Pink',qty:1}]);
 const paused=detail(p,{gate:false});assert.equal(paused.plus.disabled,true);paused.buy.onclick();assert.deepEqual(paused.actions,[]);
 const many=detail({id:'P2',price:2000,stock:10,colorVariants:[{color:'Gold',qty:4},{color:'White',qty:6},{color:'Red',qty:0}]});assert.equal(many.buy.disabled,true);assert.equal(many.plus.disabled,true);many.colorRoot.children[0].click();assert.equal(many.plus.disabled,false);assert.match(many.stock.textContent,/4 သာကျန်/);many.plus.click();many.plus.click();many.plus.click();assert.equal(many.plus.disabled,true);assert.equal(many.num.textContent,'4');many.colorRoot.children[1].click();assert.equal(many.num.textContent,'1');assert.equal(many.plus.disabled,false);assert.equal(many.colorRoot.children[2].disabled,true);
 const reserved=detail(p,{cart:[{id:'P1',color:'Pink',qty:108}]});assert.equal(reserved.plus.disabled,true);assert.equal(reserved.buy.disabled,false);
 const full=detail(p,{cart:[{id:'P1',color:'Pink',qty:109}]});assert.equal(full.buy.disabled,true);assert.equal(full.plus.disabled,true);assert.equal(full.colorRoot.children[0].getAttribute('aria-pressed'),'true');
 const zero=detail({id:'P3',stock:0,price:1000,colorVariants:[]});assert.equal(zero.buy.disabled,true);assert.equal(zero.plus.disabled,true);assert.match(zero.stock.textContent,/ပစ္စည်းကုန်/);
});

test('initial catalog shows first verified page without purchase or misleading totals until final page',async()=>{
 const grid=new Element('div'),count=new Element('span'),doc={getElementById:id=>id==='productGrid'?grid:id==='tlmCatalogCount'?count:null,createElement:t=>new Element(t)};
 const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener(){},setTimeout(){}};
 const sample=id=>({id,sku:id,name:'Synthetic '+id,price:1000,stock:8,colorVariants:[],categories:[],images:[]});
 let release,seenSecond;const secondStarted=new Promise(r=>seenSecond=r);let added=0,viewed=0,policies=0;
 const catalogue=installStorefrontCatalog({target,doc,onAdd:()=>added++,onProduct:()=>viewed++,onPolicy:()=>policies++,transport:async(path,opts)=>({json:async()=>{
  if(path.endsWith('/policy'))return {ok:true,policy:{companies:[],stock:{minOrderAmount:0}}};
  if(!JSON.parse(opts.body).after)return {ok:true,products:[sample('A')],next:'A'};
  seenSecond();return await new Promise(r=>release=r);
 }})});
 const work=catalogue.load();await secondStarted;
 assert.equal(grid.querySelector('.shop-sku').textContent,'A');assert.match(count.textContent,/ထပ်မံ/);assert.equal(policies,0);
 grid.querySelector('.tlm-card-cart').click();grid.querySelector('.shop-view').click();grid.querySelector('.product-card').click();assert.equal(added,0);assert.equal(viewed,0);
 release({ok:true,products:[sample('B')],next:null});assert.equal(await work,true);assert.equal(policies,1);assert.equal(count.textContent,'2 မျိုး');
 grid.querySelector('.tlm-card-cart').click();grid.querySelector('.shop-view').click();assert.equal(added,1);assert.equal(viewed,1);
});

test('failed final page clears partial catalog and keeps purchase disabled',async()=>{
 const grid=new Element('div'),doc={getElementById:id=>id==='productGrid'?grid:null,createElement:t=>new Element(t)};
 const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener(){},setTimeout(){}};
 const sample={id:'A',sku:'A',name:'Synthetic',price:1000,stock:8,colorVariants:[],categories:[],images:[]};
 let called=0;const catalogue=installStorefrontCatalog({target,doc,onAdd:()=>assert.fail('unexpected purchase'),onPolicy:()=>called++,transport:async(path,opts)=>({json:async()=>path.endsWith('/policy')?{ok:true,policy:{companies:[],stock:{minOrderAmount:0}}}:JSON.parse(opts.body).after?{ok:false}:{ok:true,products:[sample],next:'A'}})});
 assert.equal(await catalogue.load(),false);assert.equal(called,0);assert.equal(grid.querySelector('.product-card'),null);assert.ok(grid.querySelector('.tlm-catalog-state'));
});
