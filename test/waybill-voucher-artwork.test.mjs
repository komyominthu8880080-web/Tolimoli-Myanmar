import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {waybillData,displayOrderId,collectionText,waybillRows,renderWaybillSheet,planWaybillPages,renderWaybillPages,waybillFilename,WAYBILL_DOTS,waybillCss,verifiedWaybillDate} from '../client/waybill-artwork.mjs';
import {recordedOrderVoucher,renderRecordedOrder,installAdminOrderUi} from '../client/existing-admin-order-ui.mjs';
import {installReceiptUi} from '../client/existing-receipt-ui.mjs';
import {createCheckoutClient,validTrackedOrderId,receiptMatchesOrderId} from '../client/checkout-client.mjs';
const id='ORD-20261231-'+'a'.repeat(32),short='ORD-20261231-0007';
const order=(patch={})=>({id,displayId:short,customer:'TEST လက်ခံသူ',phone:'09000000000',address:'အမှတ် ၁၊ TEST လမ်း၊ စမ်းသပ်မြို့နယ်',township:'TEST မြို့နယ်',deliveryService:'TEST Deli',payment:'COD',paymentState:'collect_on_delivery',status:'Pending',serverVerifiedAt:1797976800000,subtotal:55000,discount:0,deliveryFee:6000,total:61000,specialNote:'ပစ္စည်းအမျိုးအစား လျှို့ဝှက်ထားပါ',items:[{name:'PRIVATE TEST SKU',sku:'NEVER PRINT WAYBILL',qty:1,price:55000}],paymentProof:'NEVER PRINT',...patch});
const response=(patch={},status='pending')=>({ok:true,version:3,orderStatus:status,order:order(patch)});
const ctx=()=>({measureText:s=>({width:[...s].length*12}),font:'',fillStyle:'',strokeStyle:'',ops:[],fillRect(...x){this.ops.push(['fillRect',...x])},strokeRect(...x){this.ops.push(['strokeRect',...x])},fillText(...x){this.ops.push(['text',...x])},beginPath(){},moveTo(){},lineTo(){},stroke(){}});
class Elm{
 constructor(tag,doc){this.tagName=tag;this.doc=doc;this.children=[];this.style={};this.dataset={};this.attrs={};this.className='';this.id='';this.value='';this.textContent='';this.checked=false;this.disabled=false;this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');}};if(tag==='canvas'){this.ctx=ctx();this.width=0;this.height=0;}}
 get parentElement(){return this.parentNode;}
 get isConnected(){return ['body','head'].includes(this.tagName)||!!this.parentNode?.isConnected;}
 append(...children){for(const c of children){c.remove();c.parentNode=this;this.children.push(c);}}
 before(e){const i=this.parentNode.children.indexOf(this);this.parentNode.children.splice(i,0,e);e.parentNode=this.parentNode;}
 after(e){const i=this.parentNode.children.indexOf(this);this.parentNode.children.splice(i+1,0,e);e.parentNode=this.parentNode;}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}}
 replaceChildren(){for(const e of this.children)e.parentNode=null;this.children=[];this.textContent='';}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 querySelectorAll(sel){return this.children.flatMap(e=>[...(e.tagName===sel||sel.startsWith('.')&&e.className.split(' ').includes(sel.slice(1))||sel.startsWith('#')&&e.id===sel.slice(1)?[e]:[]),...e.querySelectorAll(sel)]);}
 querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
 scrollIntoView(){}
 addEventListener(){}
 allText(){return [this.textContent,...this.children.map(e=>e.allText())].join(' ');}
 getContext(){return this.ctx;}
 toBlob(cb){cb(new Blob([JSON.stringify(this.ctx.ops)],{type:'image/png'}));}
 click(){if(this.tagName==='a')this.doc.downloads.push([this.href,this.download]);return this.onclick?.();}
}
function documentFixture(){
 const doc={fonts:{ready:Promise.resolve()},downloads:[]};doc.createElement=t=>new Elm(t,doc);doc.body=doc.createElement('body');doc.head=doc.createElement('head');
 doc.getElementById=id=>doc.body.querySelector('#'+id)??doc.head.querySelector('#'+id);
 doc.querySelector=s=>doc.body.querySelector(s);doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
 const add=(parent,tag,id)=>{const e=doc.createElement(tag);e.id=id;parent.append(e);return e;};
 const modal=add(doc.body,'div','adminOrderDetailModal'),content=add(modal,'div','');content.className='modal-content';
 for(const id of ['invOrderId','invDateTime','invCustName','invCustPhone','invCustAddress','invSpecialNoteRow','invPaymentMethod','invSubTotal','invDiscount','invDeliName','invDeliFee','invGrandTotal','statusChangeNotice','cancelRemarkBox'])add(content,'div',id);
 add(content,'tbody','invItemsBody');add(content,'select','dtlOrderStatusSelect');
 for(const id of ['dtlBusLine','dtlStationPhone','dtlStationAddress','dtlVoucherNo','dtlCancelRemark','dtlVoucherFile'])add(content,'input',id);
 for(const id of ['btnSaveDetailVoucher','tlmOrderWaybillButton','tlmOrderVoucherButton','tlmOrderWaybillPngButton'])add(content,'button',id);
 add(doc.body,'div','editOrderItemsList');const receipt=add(doc.body,'div','tlmReceiptModal');
 for(const id of ['tlmRcptItems','tlmRcptId','tlmRcptDeli','tlmRcptTotal','originalNextOrder'])add(receipt,'div',id);
 return doc;
}
test('short display ID accepted from returned record only; server committed day can differ; legacy remains full',()=>{
 assert.equal(displayOrderId(id,short),short);assert.equal(displayOrderId(id,'ORD-20261230-0007'),'ORD-20261230-0007');assert.equal(displayOrderId(id,'foo'),id);assert.equal(displayOrderId(id,'ORD-20261231-7'),id);assert.equal(displayOrderId(id,'ORD-20261231-10000'),'ORD-20261231-10000');
 const archive=recordedOrderVoucher({...response({date:'2026-12-31',voucherNo:'OLD-TEST'}),reviewedStatus:'closed'},{historical:true});assert.ok(archive);assert.equal(archive.displayId,id);const active=recordedOrderVoucher(response());assert.equal(active.displayId,short);assert.equal(active.id,id);
});
test('active owner label uses exact COD, collects zero only verified prepaid, no return/delivered/archive',()=>{
 const r=response(),d=waybillData(r);assert.equal(d.amount,61000);assert.equal(collectionText(d),'COD: 61,000 MMK');
 for(const p of [{payment:'KBZPay',paymentState:'awaiting_verification'},{payment:'KBZPay',paymentState:'prepaid_verified',prepaidReceived:1},{returnStatus:'partial'},{returnFinancialReview:true},{returnSellable:1},{codCollected:61000},{phone:''},{phone:'--------'},{payment:'Unknown',paymentState:'prepaid_verified',prepaidReceived:61000}])assert.equal(waybillData(response(p)),null);
 for(const st of ['cancelled','delivered','settled'])assert.equal(waybillData(response({},st)),null);assert.equal(waybillData({...r,historical:true}),null);
 const prepaid=waybillData(response({payment:'WavePay',paymentState:'prepaid_verified',prepaidReceived:61000}));assert.equal(collectionText(prepaid),'DO NOT COLLECT');assert.equal(prepaid.amount,0);
 assert.equal(waybillData(response({displayId:undefined})).displayId,id);
});
test('label DOM uses white thermal layout, short ID, exact recipient and discreet parcel only; optional Remark guarded',()=>{
 const doc=documentFixture(),p=doc.createElement('div'),d=waybillData(response());
 renderWaybillSheet(doc,p,d);
 const t=p.allText();assert.match(t,/PS ONLINE SHOP.*100% DISCREET.*ORD-20261231-0007.*COD: 61,000 MMK.*Name.*Contact.*Address.*Discreet Parcel.*Remark/);
 assert.ok(t.includes(d.address));assert.ok(t.includes(d.phone));assert.doesNotMatch(t,/PRIVATE TEST SKU|NEVER PRINT|ပစ္စည်းအမျိုးအစား|aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/);
 renderWaybillSheet(doc,p,d,{includeRemark:true});assert.ok(p.allText().includes(d.remark));
 assert.match(waybillCss,/width:72mm/);assert.match(waybillCss,/border:2px solid black/);assert.match(waybillCss,/body\.tlm-print-waybill-only> :not\(#tlmWaybillPrintSheet\)/);
 const bus=waybillData(response({payment:'WavePay',paymentState:'prepaid_verified',prepaidReceived:61000,busGate:'TEST Gate'}));renderWaybillSheet(doc,p,bus);assert.match(p.allText(),/DO NOT COLLECT.*ကားတန်ဆာခ/);
});
test('second contact is optional, exact, owner-reviewed, and displayed in both DOM and PNG; date comes from committed receipt',async()=>{
 const doc=documentFixture(),el=doc.createElement('div'),single=waybillData(response({serverVerifiedAt:Date.UTC(2026,11,31,4,30)}));
 assert.equal(single.orderDate,'31-12-2026 · 11:00 MMT');assert.equal(verifiedWaybillDate(Date.UTC(2026,11,31,21,0)),'01-01-2027 · 03:30 MMT');assert.equal(verifiedWaybillDate(undefined),'');
 assert.equal(waybillData(response({phone2:''})).phone2,'');assert.equal(waybillData(response({phone2:null})).phone2,'');
 for(const phone2 of ['bad','---------','09000000000 extra',123456789,'0'.repeat(41)])assert.equal(waybillData(response({phone2})),null);
 renderWaybillSheet(doc,el,single);assert.match(el.allText(),/PS ONLINE SHOP/);assert.doesNotMatch(el.allText(),/Contact 2|TOLIMOLI MYANMAR/);assert.match(el.allText(),/31-12-2026 · 11:00 MMT/);
 const two=waybillData(response({phone2:'09000000001',trackingNumber:'TEST-TRACK-2026'}));
 renderWaybillSheet(doc,el,two);assert.match(el.allText(),/Contact 1 09000000000\s+Contact 2 09000000001/);assert.match(el.allText(),/Tracking TEST-TRACK-2026/);
 const pages=await renderWaybillPages(doc,two),pngText=(await Promise.all(pages.map(v=>v.blob.text()))).join('');
 for(const value of [two.phone,two.phone2,'PS ONLINE SHOP','TEST-TRACK-2026'])assert.ok(pngText.includes(value));assert.doesNotMatch(pngText,/TOLIMOLI MYANMAR|PRIVATE TEST SKU|NEVER PRINT/);
});
test('raster uses 576 dots and adaptive length; continuation keeps every Myanmar grapheme, no duplicate collection',async()=>{
 const doc=documentFixture(),base=waybillData(response()),shortPlan=planWaybillPages(ctx(),base),longData={...base,address:'မြန်မာနိုင်ငံ၊ လမ်းအမှတ်၁၀၊ အိမ်နံပါတ်၂၃၄၊ '.repeat(18),remark:'ဖုန်းကြိုဆက်ပေးပါရန်၊ '.repeat(18)};
 assert.equal(shortPlan.pages.length,1);assert.equal(shortPlan.widthDots,WAYBILL_DOTS);const long=planWaybillPages(ctx(),longData,{includeRemark:true,maxHeightDots:1000});assert.ok(long.pages.length>1);
 const source=waybillRows(longData,{includeRemark:true}).map(x=>x[1]).join('');
 assert.equal(long.pages.flatMap(p=>p.rows.flatMap(r=>r.lines)).join(''),source);
 assert.ok(long.pages.every(x=>x.used+long.margin<=1000));
 const images=await renderWaybillPages(doc,longData,{includeRemark:true,maxHeightDots:1000});
 assert.ok(images.every(x=>x.width===576&&x.height<=1000&&x.blob.type==='image/png'));assert.ok((await images[0].blob.text()).includes('COD: 61,000 MMK'));
 for(const image of images.slice(1)){const text=await image.blob.text();assert.match(text,/CONTINUATION · SAME PARCEL/);assert.doesNotMatch(text,/COD: 61,000 MMK/);}
 assert.equal(waybillFilename(base,0,1),'PS-Online-Shop-Waybill-'+short+'.png');assert.equal(waybillFilename(base,1,2),'PS-Online-Shop-Waybill-'+short+'-2.png');
});
test('actual admin bridge fresh read, changed version refuses Print/PNG, opt-in remark and reprint record retain canonical request ID',async()=>{
 const doc=documentFixture(),notices=[],requests=[],listeners={},prints=[];let data=response(),token='fixture-token',confirmCount=0;
 const target={location:{origin:'https://www.tolimolimyanmar.com'},URL,File,navigator:{canShare:()=>false},addEventListener:(k,f)=>{listeners[k]=f;},print:()=>{prints.push(doc.getElementById('tlmWaybillPrintSheet')?.allText()??doc.getElementById('tlmOrderRecordPrintSheet')?.allText());listeners.afterprint?.();}};
 const admin=installAdminOrderUi({target,doc,storage:{getItem:()=>null,setItem:()=>assert.fail('order mutation'),removeItem:()=>assert.fail('order mutation')},locks:{request:()=>assert.fail('unexpected mutation')},getIdToken:async()=>token,transport:async(_url,opt)=>{const c=JSON.parse(opt.body);requests.push(c);assert.deepEqual(c,{type:'order_detail_view',orderId:id});return {json:async()=>structuredClone(data)}},openModal:()=>{},onNotice:x=>notices.push(x),confirm:async()=>{confirmCount++;return true;}});
 await admin.showWaybill(id);const panel=doc.getElementById('tlmWaybillPreview');assert.ok(panel);assert.equal(doc.getElementById('tlmOrderWaybillPngButton').disabled,false);const btn=x=>panel.querySelectorAll('button').find(b=>b.textContent===x);
 const print=btn('Print / PDF');data={...data,version:4};await print.onclick();assert.equal(prints.length,0);assert.match(notices.at(-1),/waybill_changed/);data=response();
 const checkbox=panel.querySelector('input');checkbox.checked=true;checkbox.onchange();await print.onclick();assert.equal(prints.length,1);assert.ok(prints[0].includes(order().specialNote));assert.doesNotMatch(prints[0],/PRIVATE TEST SKU/);assert.equal(doc.getElementById('tlmWaybillPrintSheet'),null);
 await btn('Waybill PNG / Share ပြင်ဆင်မည်').onclick();const output=doc.getElementById('tlmWaybillPngOutputs');const save=output.querySelectorAll('button').find(b=>b.textContent==='Save PNG');assert.ok(save);
 data={...data,version:4};await save.onclick();assert.equal(doc.downloads.length,0);data=response();await save.onclick();assert.equal(doc.downloads.length,1);assert.equal(doc.downloads[0][1],'PS-Online-Shop-Waybill-'+short+'.png');
 await admin.showRecordedVoucher(id);const v=doc.getElementById('tlmRecordedOrderPreview');assert.ok(v.allText().includes(short));assert.ok(v.allText().includes('PRIVATE TEST SKU'));await v.querySelectorAll('button').find(x=>x.textContent==='Print / PDF').onclick();assert.equal(prints.length,2);assert.ok(prints[1].includes(short));
 admin.clear();assert.equal(doc.getElementById('tlmRecordedOrderPreview'),null);assert.ok(requests.length>=6);
});
test('customer receipt displays/copies returned short ID but still resolves canonical receipt',async()=>{
 const doc=documentFixture(),copies=[],calls=[];const r={orderId:id,displayId:short,trackingNumber:'TEST-TRACK-007',status:'pending',customer:'TEST',phone:'09000000000',address:'TEST',township:'TEST',payment:'COD',paymentState:'collect_on_delivery',subtotal:55000,discount:0,walletUsed:0,deliveryFee:6000,total:61000,items:[{name:'TEST',color:'',qty:1,price:55000}]};
 const target={location:{origin:'https://www.tolimolimyanmar.com'},URL,navigator:{clipboard:{writeText:async v=>copies.push(v)}}};const ui=installReceiptUi({target,doc,client:{receipt:async()=>r,receiptById:async v=>{calls.push(v);return r;}}});
 await ui.show(id);assert.equal(doc.getElementById('tlmRcptId').textContent,short);assert.match(doc.getElementById('tlmRcptItems').allText(),/TEST-TRACK-007/);await target.tlmCopyOrderId();assert.deepEqual(copies,[short]);ui.clear();await ui.show(short,{tracked:true,allowNext:false});assert.deepEqual(calls,[short]);assert.equal(doc.getElementById('originalNextOrder').hidden,true);await target.tlmSaveReceiptNow();assert.equal(doc.downloads[0][1],'Tolimoli-'+short+'.png');ui.clear();
});
test('native M810 route and asset contracts remain unmodified in source; browser helper uses only guarded active order endpoint',async()=>{
 const source=await readFile(new URL('../client/existing-admin-order-ui.mjs',import.meta.url),'utf8');assert.match(source,/const fresh=await send\(\{type:'order_detail_view',orderId:d.id\}\)/);assert.match(source,/fresh.version!==r.version/);assert.match(source,/showRecordedVoucher:protectedAction/);
});

test('shopper read alias resolves only exact returned canonical + display ID, independent of client date; journal never rewritten',async()=>{
 const alias='ORD-20261230-0008',later='ORD-20261230-0009',binding='a'.repeat(64),response={orderId:id,displayId:alias,total:61000};const calls=[];let received=response;
 const c=createCheckoutClient({origin:'https://www.tolimolimyanmar.com',storage:{getItem:()=>null,setItem:()=>assert.fail('unexpected journal write'),removeItem:()=>assert.fail('unexpected journal write')},locks:{request:async(_key,_options,fn)=>fn()},transport:async(path,opt)=>{calls.push([path,JSON.parse(opt.body)]);if(path.endsWith('/identity'))return {status:200,json:async()=>({ok:true,binding})};return {status:200,json:async()=>({receipt:received})};}});
 assert.equal(validTrackedOrderId(alias),true);assert.equal(validTrackedOrderId(id),true);assert.equal(validTrackedOrderId('ORD-20261230-000'),false);assert.equal(validTrackedOrderId('ORD-20261230-1234567890'),false);
 assert.equal((await c.receiptById(alias)).orderId,id);assert.equal((await c.receiptById(id)).displayId,alias);assert.equal(receiptMatchesOrderId(received,alias),true);
 received={...response,displayId:later};await assert.rejects(c.receiptById(alias),/receipt_unconfirmed/);
 received={...response,orderId:'ORD-20261231-0001'};await assert.rejects(c.receiptById(alias),/receipt_unconfirmed/);
 received={...response,orderId:'ORD-20261231-'+'b'.repeat(32)};await assert.rejects(c.receiptById(id),/receipt_unconfirmed/);
 assert.ok(calls.every(x=>x[0].endsWith('/receipt')||x[0].endsWith('/identity')));
 const source=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8');assert.match(source,/await client.receiptById\(v\)/);assert.match(source,/await receipt.show\(r.orderId,\{tracked:true/);
});
