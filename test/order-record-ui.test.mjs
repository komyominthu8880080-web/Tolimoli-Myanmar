import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installAdminOrderUi,orderStatusActions,recordedOrderVoucher,renderRecordedOrder,printRecordedOrder} from '../client/existing-admin-order-ui.mjs';
const fixture=(patch={},status='pending')=>({ok:true,version:4,orderStatus:status,order:{id:'QA-TEST-ORDER',serverVerifiedAt:1797984000000,customer:'Fixture Customer',phone:'09000000000',address:'Fixture address',township:'Fixture township',payment:'COD',paymentState:'collect_on_delivery',status:'Fixture Pending',subtotal:10000,subTotal:10000,discount:500,discountAmount:500,deliveryFee:2500,deliFee:2500,total:12000,items:[{id:'P1',sku:'QA-SKU',name:'Fixture product',color:'Blue',qty:2,price:5000}],...patch}});
const codes=r=>orderStatusActions(r).map(x=>x[0]);
const dispatch='ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး',deliver='ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး',settle='ငွေစာရင်းရှင်းပြီး (COD Settled)',cancel='ပစ္စည်းငြင်းပယ်/Cancel (Returned)';

test('status choices mirror authorized order transitions without exposing unsafe historical or premature actions',()=>{
 assert.deepEqual(codes(fixture()),[dispatch,cancel]);assert.deepEqual(codes(fixture({},'packed')),[dispatch,cancel]);
 assert.deepEqual(codes(fixture({},'dispatched')),[deliver,cancel]);assert.deepEqual(codes(fixture({},'delivered')),[settle,cancel]);
 assert.deepEqual(codes(fixture({paymentState:'cod_settled'},'settled')),[cancel]);assert.deepEqual(codes(fixture({},'cancelled')),[]);
 assert.deepEqual(codes(fixture({payment:'KBZPay',paymentState:'awaiting_verification'})),[]);
 assert.deepEqual(codes(fixture({payment:'KBZPay',paymentState:'prepaid_verified'})),[dispatch]);
 assert.deepEqual(codes(fixture({returnStatus:'partial',returnFinancialReview:true},'delivered')),[cancel]);
 assert.deepEqual(codes(fixture({returnComplete:true,returnStatus:'complete'},'delivered')),[]);
});
test('current record voucher preserves actual stored line quantities, fees and totals, not payment proof',()=>{
 const data=recordedOrderVoucher(fixture());assert.ok(data);assert.equal(data.items[0].total,10000);assert.equal(data.items[0].sku,'QA-SKU');assert.equal(data.items[0].color,'Blue');assert.equal(data.total,12000);assert.equal(data.paymentState,'collect_on_delivery');
 for(const patch of [{subtotal:5000},{total:1},{phone:''},{items:[]},{items:[{name:'fixture',qty:2,price:1}]},{serverVerifiedAt:undefined},{discount:'500'}])assert.equal(recordedOrderVoucher(fixture(patch)),null);
});
test('archive voucher requires original voucher number plus complete matching record; never claims collected payment',()=>{
 const archive=fixture({date:'2026-12-20',voucherNo:'ARCHIVE-FIXTURE-1',paymentState:'prepaid_verified'});archive.reviewedStatus='returned_closed';
 const record=recordedOrderVoucher(archive,{historical:true});assert.ok(record);assert.equal(record.voucherNo,'ARCHIVE-FIXTURE-1');assert.equal(record.historical,true);assert.match(record.paymentState,/အတည်မပြု/);assert.equal(record.reviewedStatus,'returned_closed');
 for(const patch of [{voucherNo:''},{voucherNo:undefined},{date:undefined},{total:9999},{deliveryFee:10},{items:[{name:'fixture',qty:2}]},{address:''}])assert.equal(recordedOrderVoucher({...archive,order:{...archive.order,...patch}},{historical:true}),null);
});

class Element{
 constructor(tag){this.tagName=tag;this.id='';this.textContent='';this.children=[];this.style={};this.dataset={};this.attrs={};this.value='';this.disabled=false;this.className='';this.classList={add:c=>{this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');}};}
 get parentElement(){return this.parentNode;}
 get isConnected(){return this.tagName==='body'||this.tagName==='head'||!!this.parentNode?.isConnected;}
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
}
function documentFixture(){
 const doc={body:new Element('body'),head:new Element('head'),createElement:t=>new Element(t)};
 doc.getElementById=id=>doc.body.querySelector('#'+id)??doc.head.querySelector('#'+id);
 doc.querySelector=s=>doc.body.querySelector(s);doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
 const add=(parent,tag,id)=>{const e=new Element(tag);e.id=id;parent.append(e);return e;};
 const modal=add(doc.body,'div','adminOrderDetailModal'),content=add(modal,'div','');content.className='modal-content';
 for(const id of ['invOrderId','invDateTime','invCustName','invCustPhone','invCustAddress','invSpecialNoteRow','invPaymentMethod','invSubTotal','invDiscount','invDeliName','invDeliFee','invGrandTotal','statusChangeNotice','cancelRemarkBox'])add(content,'div',id);
 add(content,'tbody','invItemsBody');add(content,'select','dtlOrderStatusSelect');
 for(const id of ['dtlBusLine','dtlStationPhone','dtlStationAddress','dtlVoucherNo','dtlCancelRemark','dtlVoucherFile'])add(content,'input',id);
 for(const id of ['btnSaveDetailVoucher','tlmOrderWaybillButton','tlmOrderVoucherButton'])add(content,'button',id);
 add(doc.body,'div','editOrderItemsList');
 return doc;
}
test('owner modal read-only details, enabled valid status, permanent actions, and fresh print guard',async()=>{
 const doc=documentFixture(),requests=[],notices=[],confirms=[];let response=fixture(),printCount=0;const listeners={};
 const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener:(k,f)=>{listeners[k]=f;},print:()=>{printCount++;listeners.afterprint?.();}};
 const ui=installAdminOrderUi({target,doc,storage:{getItem:()=>null,setItem:()=>assert.fail('unexpected write'),removeItem:()=>assert.fail('unexpected write')},locks:{request:()=>assert.fail('unexpected mutation')},getIdToken:async()=> 'fixture-owner-token',
  transport:async(_url,options)=>{const c=JSON.parse(options.body);requests.push(c.type);assert.equal(c.type,'order_detail_view');return {json:async()=>structuredClone(response)};},openModal:()=>{},onNotice:n=>notices.push(n),confirm:async n=>{confirms.push(n);return true;}});
 assert.ok((await ui.showDetail(response.order.id)).ok);assert.match(doc.getElementById('invItemsBody').allText(),/QA-SKU.*5,000.*10,000/);
 assert.equal(doc.getElementById('tlmOrderVoucherButton').disabled,false);assert.equal(doc.getElementById('tlmOrderWaybillButton').disabled,false);assert.deepEqual(doc.getElementById('dtlOrderStatusSelect').children.map(e=>e.value),['',dispatch,cancel]);assert.equal(doc.getElementById('btnSaveDetailVoucher').disabled,true);
 const actions=doc.getElementById('tlmOrderRecordActions');assert.ok(actions.allText().includes('ထုပ်ပိုးပြီး အတည်ပြုမည်'));
 doc.getElementById('dtlOrderStatusSelect').value=dispatch;await ui.preview(dispatch);assert.equal(doc.getElementById('btnSaveDetailVoucher').disabled,false);assert.ok(actions.allText().includes('ထုပ်ပိုးပြီး အတည်ပြုမည်'));
 await doc.getElementById('tlmOrderVoucherButton').onclick();const preview=doc.getElementById('tlmRecordedOrderPreview');assert.ok(preview?.allText().includes('ငွေလက်ခံပြေစာ / Waybill မဟုတ်'));
 const print=preview.querySelectorAll('button').find(e=>e.textContent==='Print / PDF');
 response={...response,version:5};await print.onclick();assert.equal(printCount,0);assert.equal(confirms.length,0);assert.match(notices.at(-1),/recorded_voucher_changed/);
 response={...response,version:4};await print.onclick();assert.equal(printCount,1);assert.equal(confirms.length,1);assert.equal(doc.getElementById('tlmOrderRecordPrintSheet'),null);
 response=fixture({payment:'KBZPay',paymentState:'awaiting_verification'});await ui.showDetail(response.order.id);assert.equal(doc.getElementById('dtlOrderStatusSelect').disabled,true);assert.equal(doc.getElementById('tlmOrderWaybillButton').disabled,true);assert.equal(doc.getElementById('tlmOrderVoucherButton').disabled,false);
 assert.ok(requests.every(x=>x==='order_detail_view'));ui.clear();assert.equal(doc.getElementById('tlmRecordedOrderPreview'),null);
});
test('archival print is visibly not a settlement or collection document and is transient',()=>{
 const r=recordedOrderVoucher(fixture({date:'2026-12-20',voucherNo:'FIXTURE-OLD'}),{historical:true}),doc=documentFixture(),sheet=doc.createElement('div');renderRecordedOrder(doc,sheet,r);
 assert.match(sheet.allText(),/ARCHIVE/);assert.match(sheet.allText(),/ငွေလက်ခံပြေစာ \/ ကောက်ခံရန် Waybill မဟုတ်/);assert.match(sheet.allText(),/FIXTURE-OLD/);
 let listener,printed=0;const target={addEventListener:(_k,f)=>listener=f,print:()=>{printed++;assert.ok(doc.getElementById('tlmOrderRecordPrintSheet'));listener();}};
 printRecordedOrder(doc,target,r);assert.equal(printed,1);assert.equal(doc.getElementById('tlmOrderRecordPrintSheet'),null);
});
test('archive detail uses read-only fresh check for print; exact evidence failure blocks printing',async()=>{
 const source=await readFile(new URL('../client/existing-history-ui.mjs',import.meta.url),'utf8');
 const begin=source.indexOf("const record=recordedOrderVoucher(d,{historical:true})"),end=source.indexOf("if(d.reviewDisposition",begin);assert.ok(begin>0&&end>begin);
 const code=source.slice(begin,end);assert.match(code,/type:'history_order_detail'/);assert.match(code,/readOnly:true/);assert.match(code,/fresh\.version!==d\.version/);assert.match(code,/confirmIdentity/);assert.doesNotMatch(code,/legacy_close_historical|operation_recover|edit_order_contact|payment-proof/);
});

test('new Admin bus voucher includes separate freight label and no invented price; archived records remain unchanged',async()=>{
 const {BUS_FREIGHT_NOTICE,BUS_DELI_LABEL}=await import('../client/delivery-fallback.mjs');
 const doc=documentFixture(),current=recordedOrderVoucher(fixture({busGate:'TEST gate'}));
 assert.equal(current.busFreightAtGate,true);assert.equal(current.total,12000);const sheet=doc.createElement('div');renderRecordedOrder(doc,sheet,current);assert.ok(sheet.allText().includes(BUS_DELI_LABEL));assert.ok(sheet.allText().includes(BUS_FREIGHT_NOTICE));
 const archived=recordedOrderVoucher(fixture({busGate:'OLD TEST gate',date:'2026-12-20',voucherNo:'QA-OLD'}),{historical:true});
 const previous=doc.createElement('div');renderRecordedOrder(doc,previous,archived);assert.equal(archived.busFreightAtGate,undefined);assert.doesNotMatch(previous.allText(),/ကားတန်ဆာခ မပါဝင်သေးပါ/);
});
