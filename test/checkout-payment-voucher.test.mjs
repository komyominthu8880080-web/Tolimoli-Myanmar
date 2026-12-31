import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {availablePayment,firstMobilePayment,renderPaymentDetails} from '../client/payment-details-ui.mjs';
import {installReceiptUi,paymentStateLabel} from '../client/existing-receipt-ui.mjs';
import {createCheckoutClient} from '../client/checkout-client.mjs';
import {captureCheckout,captureCheckoutContact,installCheckoutButton} from '../client/existing-checkout-ui.mjs';
import {validateProof} from '../server/business/payment-proof.mjs';
import {legacyAccounts,validatedPublicPayments} from '../server/business/public-payment-accounts.mjs';
import {ownedReceipt} from '../server/business/storefront-read.mjs';
const origin='https://www.tolimolimyanmar.com',id='ORD-20261231-'+'a'.repeat(32),other='ORD-20261231-'+'b'.repeat(32);
class Element{
 constructor(tag,doc){this.tagName=tag;this.doc=doc;this.children=[];this.attrs={};this.style={};this.textContent='';this.className='';this.value='';this.hidden=false;this.events={};this.id='';this.classList={add:c=>{if(!this.classList.contains(c))this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(v=>v!==c).join(' ');},contains:c=>this.className.split(' ').includes(c)}}
 append(...children){for(const c of children){c.remove();c.parent=this;this.children.push(c);}}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null;}}
 replaceChildren(){for(const c of this.children)c.parent=null;this.children=[];this.textContent='';}
 setAttribute(k,v){this.attrs[k]=String(v);}
 querySelectorAll(sel){return this.children.flatMap(e=>[...(sel===e.tagName||sel==='#'+e.id?[e]:[]),...e.querySelectorAll(sel)]);}
 addEventListener(k,f){this.events[k]=f;}
 allText(){return [this.textContent,...this.children.map(e=>e.allText())].join(' ');}
 focus(){this.focused=true;}
 select(){this.selected=true;}
 click(){if(this.tagName==='a')this.doc.downloads.push([this.href,this.download]);return this.onclick?.();}
 getContext(){return {font:'',fillStyle:'',measureText:s=>({width:s.length*12}),fillRect(){},fillText:s=>this.doc.canvasText?.push(s)};}
 toBlob(fn){setTimeout(()=>fn(new Blob(['TEST receipt image'],{type:'image/png'})),0);}
}
function docFixture(){
 const doc={downloads:[],canvasText:[],fonts:{ready:Promise.resolve()}};
 doc.createElement=t=>new Element(t,doc);doc.body=doc.createElement('body');
 doc.getElementById=id=>doc.body.querySelectorAll('#'+id)[0];
 const add=(r,t,id)=>{const e=doc.createElement(t);e.id=id;r.append(e);return e;};
 const modal=add(doc.body,'div','tlmReceiptModal');for(const id of ['tlmRcptItems','tlmRcptId','tlmRcptDeli','tlmRcptTotal','tlmRcptDeliLabel','tlmRcptTotalLabel','tlmRcptBusFreightNotice','originalNextOrder'])add(modal,'div',id);
 add(doc.body,'div','paymentQrContainer');for(const id of ['custName','custPhone','custPhone2','custAddress','custSpecialNote','custTownshipInput','slipFileInput','slipTrxIdInput','chkUseMemberWallet','btnSubmitOrder'])add(doc.body,'input',id);
 return doc;
}
const payFixture=Object.fromEntries(['kpay','wave','cbpay','ayapay','uabpay'].map((key,i)=>[key,{title:'TEST '+key,name:'TEST ONLY',account:'0920000000'+i,qr:'/'+(key==='wave'?'wave':key)+'-qr.webp'}]));
const receiptFixture=()=>({orderId:id,customer:'QA buyer',phone:'09200000000',address:'QA address',payment:'KBZPay',paymentState:'awaiting_verification',status:'pending',subtotal:55000,discount:0,walletUsed:0,deliveryFee:6000,total:61000,currentTotal:61000,items:[{name:'QA fixture',qty:1,color:'Pink',price:55000}]});
const tick=()=>new Promise(r=>setTimeout(r,10));
test('five immutable QR assets still match the existing reviewed server payment policy',async()=>{
 const out=validatedPublicPayments({version:1,accounts:structuredClone(legacyAccounts)});assert.equal(Object.keys(out).length,5);
 for(const [key,a] of Object.entries(out)){assert.equal(availablePayment(out,key),a);const p=await readFile(new URL('..'+a.qr,import.meta.url));assert.equal(createHash('sha256').update(p).digest('hex'),legacyAccounts[key].sha);}
 const changed=structuredClone(legacyAccounts);changed.kpay.account='09200000000';assert.equal(validatedPublicPayments({version:1,accounts:changed}),null);
});
test('unapproved or absent config cannot show a QR or account; authoritative zero is not guessed',()=>{
 const doc=docFixture(),root=doc.getElementById('paymentQrContainer');
 const render=(selected,payments,quote)=>renderPaymentDetails({root,doc,selected,payments,quote});
 assert.equal(render('kpay',null,{total:61000}),false);assert.equal(root.children.length,0);
 assert.equal(render('kpay',{kpay:{...payFixture.kpay,qr:'https://evil.invalid/qr'}},{total:61000}),false);
 assert.equal(render('kpay',payFixture,{total:'61000'}),false);assert.equal(render('cod',payFixture,{total:61000}),false);
 assert.equal(firstMobilePayment({ayapay:payFixture.ayapay}),'ayapay');assert.equal(firstMobilePayment({}),null);
});
test('KBZPay, WavePay and mobile payment show exact approved recipient, QR and verified amount; copy raw amount',async()=>{
 const doc=docFixture(),root=doc.getElementById('paymentQrContainer'),copies=[],selected=[],notes=[];
 for(const key of Object.keys(payFixture)){
  assert.equal(renderPaymentDetails({root,doc,selected:key,payments:payFixture,quote:{total:61000},onSelect:k=>selected.push(k),onNotice:n=>notes.push(n),clipboard:{writeText:async v=>copies.push(v)}}),true);
  assert.match(root.allText(),/TEST ONLY/);assert.equal(root.querySelectorAll('img')[0].src,payFixture[key].qr);const vals=root.querySelectorAll('input').map(e=>e.value);assert.deepEqual(vals,[payFixture[key].account,'61,000 Ks']);
  const copy=root.querySelectorAll('button').filter(e=>e.textContent==='Copy');await copy[0].click();await copy[1].click();assert.deepEqual(copies.slice(-2),[payFixture[key].account,'61000']);
 }
 const bank=root.querySelectorAll('button').find(e=>e.textContent==='TEST cbpay');bank.click();assert.deepEqual(selected,['cbpay']);
 assert.equal(root.querySelectorAll('button').find(e=>e.textContent==='TEST uabpay').attrs['aria-pressed'],'true');
});
test('clipboard failure exposes manual selection and broken QR hides rather than guessing',async()=>{
 const doc=docFixture(),root=doc.getElementById('paymentQrContainer'),notes=[];
 renderPaymentDetails({root,doc,selected:'kpay',payments:payFixture,quote:{total:61000},onNotice:s=>notes.push(s),clipboard:{writeText:async()=>{throw Error('blocked')}}});
 await root.querySelectorAll('button')[0].click();assert.equal(root.querySelectorAll('input')[0].selected,true);root.querySelectorAll('img')[0].events.error();assert.equal(root.querySelectorAll('img')[0].hidden,true);assert.equal(notes.length,2);
});
test('server-confirmed receipt renders original amount/status, initiates one automatic download, supports manual/share/print and clears private DOM',async()=>{
 const doc=docFixture(),notes=[],copies=[],shares=[],prints=[],revokes=[];const target={location:{origin},URL:{createObjectURL:()=> 'blob:TEST',revokeObjectURL:v=>revokes.push(v)},File,navigator:{clipboard:{writeText:async v=>copies.push(v)},canShare:()=>true,share:async v=>shares.push(v)},print:()=>prints.push(doc.body.classList.contains('tlm-print-voucher'))};
 const client={receipt:async()=>receiptFixture(),receiptById:async v=>({...receiptFixture(),orderId:v})};const ui=installReceiptUi({target,doc,client,onNotice:v=>notes.push(v)});
 await ui.show(id,{autoDownload:true});await tick();
 assert.equal(doc.getElementById('tlmRcptId').textContent,id);assert.equal(doc.getElementById('tlmRcptTotal').textContent,'61,000 Ks');
 assert.match(doc.getElementById('tlmRcptItems').allText(),/ငွေလွှဲပြေစာ စစ်ဆေးရန်/);assert.equal(doc.downloads.length,1);assert.equal(doc.downloads[0][1],'Tolimoli-'+id+'.png');
 assert.match(notes.at(-1),/တောင်းဆို/);await target.tlmCopyOrderId();assert.deepEqual(copies,[id]);await target.tlmSaveReceiptNow();assert.equal(doc.downloads.length,2);
 await target.tlmShareReceipt();assert.equal(shares.length,1);assert.equal(shares[0].files[0].name,'Tolimoli-'+id+'.png');assert.equal(target.tlmPrintReceipt(),true);assert.deepEqual(prints,[true]);
 ui.clear();assert.equal(doc.getElementById('tlmRcptItems').allText().trim(),'');assert.equal(doc.getElementById('tlmRcptId').textContent,'');assert.equal(await target.tlmSaveReceiptNow(),false);assert.equal(revokes.length,1);
 await ui.show(other,{tracked:true,allowNext:false});await tick();assert.equal(doc.getElementById('originalNextOrder').hidden,true);assert.equal(doc.downloads.length,2);assert.equal(doc.getElementById('tlmRcptId').textContent,other);ui.clear();
});
test('receipt identity change / quick exit during pending blob or read clears everything; no background download/share',async()=>{
 const doc=docFixture();let resolve;const target={location:{origin},URL,navigator:{}};const client={receipt:()=>new Promise(r=>resolve=r)};
 const ui=installReceiptUi({target,doc,client});const pending=ui.show(id,{autoDownload:true});ui.clear();resolve(receiptFixture());await assert.rejects(pending,/receipt_identity_changed/);assert.equal(doc.downloads.length,0);assert.equal(doc.getElementById('tlmRcptId').textContent,'');
 client.receipt=async()=>receiptFixture();await ui.show(id,{autoDownload:true});ui.clear();await tick();assert.equal(doc.downloads.length,0);assert.equal(await target.tlmShareReceipt(),false);
});
test('receipt retrieval rejects mismatched ID; no download from unconfirmed server receipt',async()=>{
 const doc=docFixture(),target={location:{origin},URL,navigator:{}};
 const ui=installReceiptUi({target,doc,client:{receipt:async()=>({...receiptFixture(),orderId:other})}});
 await assert.rejects(ui.show(id,{autoDownload:true}),/receipt_unconfirmed/);assert.equal(doc.downloads.length,0);
});
test('checkout journal reuses durable id after lost response and prevents stock deduction/receipt replay',async()=>{
 let stock=2,receipts=0,lost=true,binding='a'.repeat(64),db=null;const m=new Map(),requests=[];
 const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const locks={request:async(_a,_b,fn)=>fn()};
 const transport=async(url,opt)=>{const key=url.split('/').at(-1),body=JSON.parse(opt.body);requests.push(key);
  let res;if(key==='guest')res={ok:true};else if(key==='identity')res={ok:true,binding};else if(key==='checkout'){
   if(!db){stock--;receipts++;db={orderId:body.id,total:body.expectedTotal,ok:true};}
   else assert.equal(body.id,db.orderId);
   if(lost){lost=false;throw Error('lost response');}res=db;
  }else if(key==='recover')res=db&&body.id===db.orderId?db:null;else if(key==='receipt')res=db&&body.id===db.orderId?{receipt:{...receiptFixture(),orderId:db.orderId}}:null;
  return {status:res?200:404,json:async()=>res??{ok:false}};};
 const client=createCheckoutClient({origin,storage,locks,transport});
 const input={cart:[{id:'QA',qty:1,color:'Pink'}],contact:{customer:'TEST'},pricing:{payment:'COD'},expectedTotal:61000};
 await assert.rejects(client.submit(input),/checkout_unconfirmed_retry_same_id/);assert.equal(stock,1);assert.equal(receipts,1);
 await assert.rejects(client.submit({...input,expectedTotal:61001}),/previous_order_review_required/);assert.equal(stock,1);
 const reloaded=createCheckoutClient({origin,storage,locks,transport});const rec=await reloaded.recover();assert.equal(rec.orderId,db.orderId);assert.equal((await reloaded.submit(input)).orderId,db.orderId);assert.equal(stock,1);assert.equal(receipts,1);
 assert.equal((await reloaded.receipt()).orderId,db.orderId);
 await reloaded.nextOrder(db.orderId);assert.equal((await reloaded.receiptById(db.orderId)).orderId,db.orderId);await assert.rejects(reloaded.receiptById('wrong'),/invalid_order_id/);
 assert.equal(requests.filter(k=>k==='checkout').length,1);
});
test('tracked voucher refuses identity switching during lookup',async()=>{
 let b='a'.repeat(64);const client=createCheckoutClient({origin,storage:{getItem:()=>null},locks:{request:async(_a,_b,fn)=>fn()},transport:async(p)=>{if(p.endsWith('/identity'))return {status:200,json:async()=>({ok:true,binding:b})};b='b'.repeat(64);return {status:200,json:async()=>({receipt:receiptFixture()})};}});
 await assert.rejects(client.receiptById(id),/receipt_unconfirmed/);
});
test('proof is accepted only for approved prepaid formats and never changes payment status to paid',async()=>{
 const doc=docFixture(),fill=(id,v)=>doc.getElementById(id).value=v;fill('custName','TEST');fill('custPhone','09200000000');fill('custAddress','TEST only');fill('custTownshipInput','TEST town');
 const pay=()=>({origin,doc,display:{grandTotal:61000},cart:[{id:'TEST',color:'Pink',qty:1}],deliveryConfig:{companies:[{name:'TEST carrier',id:'royal'}]},deliveryName:'TEST carrier',selectedPayment:'kpay',taxi:false});
 doc.getElementById('slipFileInput').files=[];assert.equal(captureCheckout(pay()).reason,'payment_proof_adapter_required');
 const content=Uint8Array.of(137,80,78,71,13,10,26,10,0,0,0,0);const file=new File([content],'test.png',{type:'image/png'});doc.getElementById('slipFileInput').files=[file];
 const state=pay();delete state.origin;delete state.doc;let input=null;
 const bridge=installCheckoutButton({target:{location:{origin}},doc,client:{submit:async x=>{input=x;return {ok:true,orderId:id,total:61000};}},getState:()=>state,onNotice:()=>{},onReceipt:()=>{}});
 assert.equal((await bridge.submit()).ok,true);const proof=await validateProof(input.pricing.payment,input.proof);assert.equal(proof.size,12);assert.equal(input.pricing.payment,'KBZPay');assert.equal(input.pricing.paymentState,undefined);
 await assert.rejects(validateProof('COD',input.proof),/unexpected_payment_proof/);
 const saved={id,items:[{name:'QA',color:'Pink',qty:1,price:55000}],customer:'QA',phone:'09200000000',address:'QA',township:'QA town',deliveryService:'QA',payment:'KBZPay',paymentState:'awaiting_verification',subtotal:55000,deliveryFee:6000,discount:0,walletUsed:0,pointsUsed:0,total:61000};assert.equal(ownedReceipt(saved,'pending').paymentState,'awaiting_verification');assert.match(paymentStateLabel('awaiting_verification'),/စစ်ဆေးရန်/);
});
test('actual browser entry HTML, runtime and print-only CSS contain the new actions, recovery before requote and approved policy only',async()=>{
 for(const file of ['../index.html','../original/index.html']){const html=await readFile(new URL(file,import.meta.url),'utf8');for(const action of ['voucher','voucher-share','voucher-print'])assert.ok(html.includes('data-tlm-action="'+action+'"'));assert.ok(html.includes('accept="image/png,image/jpeg,image/webp"'));assert.ok(html.includes('700 KB'));}
 const source=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8');assert.match(source,/onReceipt:async\(\{orderId\}\).*autoDownload:true/);assert.match(source,/const recovered=await client.recover\(\);if\(recovered\?\.ok\).*const old=quote\?\.total;if\(!await review\(\)\)return/);assert.match(source,/selectedSlipAmount!==quote.total\|\|selectedSlipMethod!==payment/);
 const css=await readFile(new URL('../original/css/luxury-theme.css',import.meta.url),'utf8');assert.match(css,/body\.tlm-print-voucher> :not\(#tlmReceiptModal\)/);
});

test('bus receipt separates Deli fee and freight on actual modal and generated PNG; non-bus tracking clears disclaimer',async()=>{
 const {BUS_DELI_LABEL,BUS_FREIGHT_NOTICE,BUS_COD_TOTAL_LABEL}=await import('../client/delivery-fallback.mjs');
 const doc=docFixture(),target={location:{origin},URL,navigator:{}};
 let r={...receiptFixture(),busGate:'TEST bus gate',deliveryFee:2500,total:57500,currentTotal:57500};
 const ui=installReceiptUi({target,doc,client:{receipt:async()=>r}});
 await ui.show(id);await tick();
 assert.equal(doc.getElementById('tlmRcptDeliLabel').textContent,BUS_DELI_LABEL);
 assert.equal(doc.getElementById('tlmRcptTotalLabel').textContent,BUS_COD_TOTAL_LABEL);
 assert.equal(doc.getElementById('tlmRcptDeli').textContent,'2,500 Ks');assert.equal(doc.getElementById('tlmRcptTotal').textContent,'57,500 Ks');
 assert.equal(doc.getElementById('tlmRcptBusFreightNotice').textContent,BUS_FREIGHT_NOTICE);assert.equal(doc.getElementById('tlmRcptBusFreightNotice').hidden,false);
 assert.ok(doc.canvasText.join('').includes(BUS_FREIGHT_NOTICE));assert.ok(doc.canvasText.join('').includes(BUS_DELI_LABEL+': 2,500 Ks'));
 r=receiptFixture();await ui.show(id);await tick();assert.equal(doc.getElementById('tlmRcptBusFreightNotice').hidden,true);assert.equal(doc.getElementById('tlmRcptBusFreightNotice').textContent,'');ui.clear();
});

test('separate optional checkout phone, exact shared packet and voucher PNG/modal display',async()=>{
 const doc=docFixture(),fill=(id,value)=>doc.getElementById(id).value=value;
 fill('custName','TEST');fill('custPhone','09200000000');fill('custAddress','TEST only');fill('custTownshipInput','TEST town');
 const info={origin,doc,display:{grandTotal:61000},cart:[{id:'TEST',color:'Pink',qty:1}],deliveryConfig:{companies:[{name:'TEST carrier',id:'royal'}]},deliveryName:'TEST carrier',selectedPayment:'cod',taxi:false};
 assert.equal(captureCheckout(info).ok,true);assert.equal(captureCheckoutContact(doc).contact.phone2,undefined);assert.equal(captureCheckout(info).input.contact.phone2,undefined);
 fill('custPhone2','   ');assert.equal(captureCheckout(info).input.contact.phone2,undefined);
 for(const input of ['123','09200000000','09200000001 / 09200000002','09'+'0'.repeat(11)]){
  fill('custPhone2',input);assert.equal(captureCheckout(info).reason,input==='09200000000'?'duplicate_phone':'secondary_phone_invalid');
 }
 fill('custPhone2',' 09200000002 ');const captured=captureCheckout(info).input.contact;assert.deepEqual(captured,captureCheckoutContact(doc).contact);assert.equal(captured.phone,'09200000000');assert.equal(captured.phone2,'09200000002');
 fill('custPhone','123');assert.equal(captureCheckout(info).reason,'primary_phone_invalid');
 const target={location:{origin},URL,navigator:{}},ui=installReceiptUi({target,doc,client:{receipt:async()=>({...receiptFixture(),phone2:'09200000002'})}});
 await ui.show(id);await tick();assert.match(doc.getElementById('tlmRcptItems').allText(),/09200000000.*09200000002/);assert.match(doc.canvasText.join(' '),/09200000000.*09200000002/);
 ui.clear();assert.doesNotMatch(doc.getElementById('tlmRcptItems').allText(),/09200000002/);
});
