import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installHistoryUi,shownOrderId,trackingValid,hasTracking,paymentGroup,orderSearchMatches,ordersLayoutCss} from '../client/existing-history-ui.mjs';
const cid='ORD-20261231-1234567890abcdef1234567890abcdef';
const second='ORD-20261231-abcdef0123456789abcdef0123456789';
const archived='ORD-20261222-0009';
const alias='ORD-20261231-0001',alias2='ORD-20261231-0002';
const base={orderId:cid,displayId:alias,historical:false,category:'pending',activeStatus:'pending',total:15000,received:0,refunded:0,payment:'COD',paymentState:'collect_on_delivery',name:'TEST Customer A',phone:'09000000000',township:'TEST Township',deliveryService:'TEST Deli',timestamp:1798675200000,date:'',trackingNumber:'TEST-TRACK-1',trackingVersion:2,trackingReady:true};
class El{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this._text='';this.id='';this.className='';this.dataset={};this.style={};this.value='';this.disabled=false;this.hidden=false;this.classList={add:c=>{this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');}};}
 get parentElement(){return this.parentNode;}get isConnected(){return ['BODY','HEAD'].includes(this.tagName)||!!this.parentNode?.isConnected;}
 get textContent(){return this._text+this.children.map(e=>e.textContent).join(' ');}set textContent(v){this._text=String(v??'');for(const c of this.children)c.parentNode=null;this.children=[];}
 append(...nodes){for(const e of nodes){e.remove();e.parentNode=this;this.children.push(e);}}
 prepend(...nodes){for(const e of nodes.reverse()){e.remove();e.parentNode=this;this.children.unshift(e);}}
 before(e){const n=this.parentNode.children.indexOf(this);e.remove();e.parentNode=this.parentNode;this.parentNode.children.splice(n,0,e);}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}}
 replaceChildren(){for(const e of this.children)e.parentNode=null;this.children=[];this._text='';}
 setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}
 addEventListener(name,fn){this['_'+name]=fn;}scrollIntoView(){}focus(){}
 matches(s){if(s.startsWith('.'))return this.className.split(' ').includes(s.slice(1));if(s.startsWith('#'))return this.id===s.slice(1);const m=/^\[data-([a-z-]+)\]$/.exec(s);if(m)return Object.hasOwn(this.dataset,m[1].replace(/-([a-z])/g,(_,x)=>x.toUpperCase()));return this.tagName===s.toUpperCase();}
 querySelectorAll(s){return this.children.flatMap(e=>[...(e.matches(s)?[e]:[]),...e.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]??null;}
}
function fixture({ready=true,mode='ok',origin='https://www.tolimolimyanmar.com'}={}){
 const doc={body:new El('body'),head:new El('head'),createElement:t=>new El(t)};doc.getElementById=id=>doc.body.querySelector('#'+id)??doc.head.querySelector('#'+id);doc.querySelector=s=>doc.body.querySelector(s);doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
 function append(p,tag,id){const x=new El(tag);x.id=id;p.append(x);return x;}
 const tab=append(doc.body,'section','ordersTab'),search=append(tab,'input','adminOrderSearchInput'),orders=append(tab,'div','adminOrdersContainer');append(doc.body,'div','adminMembersListContainer');
 let owner='SYNTHETIC-NON-AUTH',approved=true,confirmHook=null,trackingNumber=base.trackingNumber,trackingVersion=base.trackingVersion,didLose=false;
 const commands=[],actions=[],notices=[];const response=(j,status=200)=>Response.json(j,{status});
 const fresh=()=>({...base,trackingNumber,trackingVersion:ready?trackingVersion:null,trackingReady:ready});
 const rows=()=>[fresh(),{...base,orderId:second,displayId:alias2,name:'TEST Customer B',phone:'09000000001',payment:'KBZPay',paymentState:'awaiting_verification',trackingNumber:'',trackingVersion:0,trackingReady:ready},{...base,historical:true,orderId:archived,displayId:'ORD-20261222-1234',paymentState:null,trackingReady:false,trackingVersion:null,name:'TEST Archive C'}];
 const target={location:{origin},addEventListener(){}};
 const ui=installHistoryUi({target,doc,getIdToken:async()=>owner,onNotice:s=>notices.push(s),confirmIdentity:async()=>{confirmHook?.();return approved;},onNewOrder:id=>actions.push(['view',id]),onEditContact:id=>actions.push(['contact',id]),onWaybill:id=>actions.push(['waybill',id]),onRecordedVoucher:id=>actions.push(['voucher',id]),transport:async(url,options)=>{
  assert.equal(url,'/api/business/admin');assert.equal(options.headers.Authorization,'Bearer SYNTHETIC-NON-AUTH');const c=JSON.parse(options.body);commands.push(c);
  if(c.type==='history_orders')return response({ok:true,rows:[{orderId:archived,historicalStatus:'Pending'}],next:null});if(c.type==='history_members')return response({ok:true,rows:[],next:null});if(c.type==='sales_report_rows')return response({ok:true,rows:rows(),next:null});
  if(c.type==='order_detail_view'){assert.equal(c.orderId,cid);return response({ok:true,order:{id:cid},...fresh()});}
  if(c.type==='edit_order_tracking'){
   assert.equal(c.orderId,cid);assert.equal(c.expectedTrackingVersion,trackingVersion);assert.equal(c.confirm,true);assert.match(c.id,/^OP-[a-f0-9]{32}$/);assert.deepEqual(Object.keys(c).sort(),['confirm','expectedTrackingVersion','id','orderId','trackingNumber','type']);
   if(mode==='stale'){trackingVersion++;trackingNumber='TEST-OTHER';return response({ok:false},409);}
   assert.ok(trackingValid(c.trackingNumber));trackingNumber=c.trackingNumber;trackingVersion++;if(mode==='lost'&&!didLose){didLose=true;throw Error('synthetic lost response');}
   return response({ok:true,id:c.id,orderId:cid,...fresh(),events:[]});
  }
  throw Error('unexpected '+c.type);
 }});
 const allButtons=()=>orders.querySelectorAll('button');const click=async(label,root=orders)=>{const b=root.querySelectorAll('button').find(x=>x.textContent===label);assert.ok(b,label);assert.equal(b.disabled,false,label);return b.onclick();};
 const searchFor=q=>{search.value=q;search._input();};const selectPayment=value=>{const s=doc.getElementById('verifiedOrdersTools').querySelectorAll('select').find(x=>x.attrs['aria-label']==='ငွေချေမှု အခြေအနေ စစ်ထုတ်ရန်');assert.ok(s);s.value=value;s.onchange();};
 return {ui,doc,orders,commands,actions,notices,searchFor,selectPayment,click,allButtons,setOwner:v=>owner=v,approve:v=>approved=v,onConfirm:f=>confirmHook=f,tracking:()=>({trackingNumber,trackingVersion})};
}
test('display alias only when server supplies valid short ID; search both IDs, customer, phone, delivery, tracking',()=>{
 assert.equal(shownOrderId(base),alias);assert.equal(shownOrderId({...base,displayId:'bad'}),cid);assert.equal(shownOrderId({...base,historical:true}),cid);
 for(const q of [alias,cid,'customer a','09000000000','test deli','test-track-1','TEST TOWNSHIP',''])assert.ok(orderSearchMatches(base,q),q);assert.equal(orderSearchMatches(base,'other'),false);
 for(const v of ['','Q-12_34/5.6','A','a'.repeat(80)])assert.equal(trackingValid(v),true);for(const v of ['x'.repeat(81),' x','<script>','/a','12 34',null])assert.equal(trackingValid(v),false);
 assert.equal(hasTracking(base),true);assert.equal(hasTracking({...base,trackingVersion:null}),false);assert.equal(hasTracking({...base,historical:true}),false);
});
test('payment state categories never infer archive money received and unknown state remains unknown',()=>{
 assert.equal(paymentGroup(base),'cod_unpaid');for(const [state,group] of [['cod_settled','cod_paid'],['awaiting_verification','prepaid_pending'],['prepaid_verified','prepaid_paid'],['prepaid_refund_recorded','returned'],['cancelled','returned'],['unknown','unknown']])assert.equal(paymentGroup({...base,paymentState:state}),group);
 assert.equal(paymentGroup({...base,historical:true,paymentState:'prepaid_verified'}),'archive');
});
test('actual mounted Orders UI renders readable IDs, retains all canonical actions, and payment/search filters combine',async()=>{
 const f=fixture();assert.equal(await f.ui.load(),true);assert.match(f.orders.textContent,new RegExp(alias));assert.match(f.orders.textContent,new RegExp(archived));assert.doesNotMatch(f.orders.textContent,new RegExp(cid));assert.match(f.orders.textContent,/TEST-TRACK-1/);
 f.searchFor(cid);assert.match(f.orders.textContent,new RegExp(alias));assert.doesNotMatch(f.orders.textContent,/Customer B/);for(const label of ['အခြေအနေ / အသေးစိတ်','ဝယ်သူ ပြင်မည်','Waybill ပြန်ထုတ်','ဘောင်ချာ ပြန်ထုတ်'])await f.click(label);assert.deepEqual(f.actions,[['view',cid],['contact',cid],['waybill',cid],['voucher',cid]]);
 f.searchFor(alias2);assert.match(f.orders.textContent,/Customer B/);assert.equal(f.allButtons().some(b=>b.textContent==='Waybill ပြန်ထုတ်'),false);
 f.searchFor('');f.selectPayment('prepaid_pending');assert.match(f.orders.textContent,/Customer B/);assert.doesNotMatch(f.orders.textContent,/Customer A|Archive C/);f.selectPayment('archive');assert.match(f.orders.textContent,/Archive C/);assert.deepEqual(f.allButtons().map(b=>b.textContent),['အသေးစိတ် / ပြန်စစ်']);
 f.selectPayment('all');f.searchFor('test-track-1');assert.match(f.orders.textContent,/Customer A/);f.ui.clear();assert.equal(f.orders.textContent,'');assert.ok(f.doc.getElementById('tlmOrdersLayoutStyles'));
});
test('notification callback does not call Telegram transport and badges clearly distinguish pending, uncertain, sent, and partial/missing state',async()=>{
 const f=fixture();await f.ui.load();const n=f.commands.length;f.ui.updateNotificationRows([{id:cid,status:'queued'},{id:second,status:'uncertain'}],{ready:true,hasMore:false});assert.deepEqual(f.orders.querySelectorAll('.tlm-order-telegram').map(e=>e.dataset.state).sort(),['queued','uncertain']);
 f.ui.updateNotificationRows([{id:cid,status:'sent'}],{ready:true,hasMore:true});assert.deepEqual(f.orders.querySelectorAll('.tlm-order-telegram').map(e=>e.dataset.state).sort(),['sent','unknown']);
 f.ui.updateNotificationRows([],{ready:true,hasMore:false});assert.deepEqual(f.orders.querySelectorAll('.tlm-order-telegram').map(e=>e.dataset.state),['missing','missing']);f.ui.updateNotificationRows([],{ready:false});assert.deepEqual(f.orders.querySelectorAll('.tlm-order-telegram').map(e=>e.dataset.state),['unknown','unknown']);assert.equal(f.commands.length,n);
});
test('tracking reads exact canonical owner record, validates input, requires explicit confirmation, then updates visible row from exact response',async()=>{
 const f=fixture();await f.ui.load();f.searchFor(alias);await f.click('Deli Tracking');let panel=f.orders.querySelector('[data-tracking-editor]');assert.ok(panel);const input=panel.querySelector('input');assert.equal(input.value,'TEST-TRACK-1');input.value='BAD VALUE';await f.click('Tracking သိမ်းမည်',panel);assert.equal(f.commands.filter(c=>c.type==='edit_order_tracking').length,0);
 input.value='TEST-TRACK-2';f.approve(false);await f.click('Tracking သိမ်းမည်',panel);assert.equal(f.commands.filter(c=>c.type==='edit_order_tracking').length,0);
 f.approve(true);await f.click('Tracking သိမ်းမည်',panel);assert.equal(f.commands.filter(c=>c.type==='edit_order_tracking').length,1);assert.deepEqual(f.tracking(),{trackingNumber:'TEST-TRACK-2',trackingVersion:3});assert.match(f.orders.textContent,/TEST-TRACK-2/);assert.equal(f.orders.querySelector('[data-tracking-editor]'),null);f.searchFor('TEST-TRACK-2');assert.match(f.orders.textContent,/Customer A/);
});
test('tracking lost response never blindly retries, stale version requires review, logout prevents mutation',async()=>{
 for(const mode of ['lost','stale']){const f=fixture({mode});await f.ui.load();f.searchFor(alias);await f.click('Deli Tracking');const panel=f.orders.querySelector('[data-tracking-editor]');panel.querySelector('input').value='TEST-TRACK-3';await f.click('Tracking သိမ်းမည်',panel);assert.equal(f.commands.filter(c=>c.type==='edit_order_tracking').length,1);assert.equal(f.commands.filter(c=>c.type==='order_detail_view').length,2);assert.match(f.orders.textContent,mode==='lost'?/TEST-TRACK-3/:/TEST-OTHER/);}
 const f=fixture();await f.ui.load();f.searchFor(alias);await f.click('Deli Tracking');const panel=f.orders.querySelector('[data-tracking-editor]');panel.querySelector('input').value='TEST-TRACK-4';f.onConfirm(()=>{f.setOwner(null);f.ui.clear();});await f.click('Tracking သိမ်းမည်',panel);assert.equal(f.commands.filter(c=>c.type==='edit_order_tracking').length,0);assert.equal(f.orders.textContent,'');
});
test('when metadata installer is absent, tracking edit unavailable but checkout-facing order management remains usable',async()=>{const f=fixture({ready:false});assert.equal(await f.ui.load(),true);f.searchFor(alias);assert.equal(f.allButtons().some(b=>b.textContent==='Deli Tracking'),false);await f.click('အခြေအနေ / အသေးစိတ်');assert.deepEqual(f.actions,[['view',cid]]);});
test('actual runtime wires the existing owner methods and excludes responsive order table from the horizontal-scroll wrapper; exact CSS is injected',async()=>{const runtime=await readFile(new URL('../original/admin-runtime.mjs',import.meta.url),'utf-8');assert.match(runtime,/onRows:\(rows,meta\)=>history\?\.updateNotificationRows\(rows,meta\)/);assert.match(runtime,/onRecordedVoucher:id=>admin\.showRecordedVoucher\(id\)/);assert.match(runtime,/if\(table\.classList\.contains\('tlm-orders-table'\)\)continue/);assert.match(ordersLayoutCss,/min-width:0!important;max-width:100%!important;table-layout:fixed!important/);assert.match(ordersLayoutCss,/@media\(max-width:1180px\)/);assert.match(ordersLayoutCss,/@media\(max-width:740px\)/);assert.doesNotMatch(ordersLayoutCss,/text-overflow:ellipsis/);const f=fixture();assert.equal(f.doc.getElementById('tlmOrdersLayoutStyles').textContent,ordersLayoutCss);});

test('owner order search finds either primary or secondary contact number; never changes ID or tracking',()=>{
 const row={...base,phone2:'09000000002'};
 assert.equal(orderSearchMatches(row,'09000000000'),true);
 assert.equal(orderSearchMatches(row,'09000000002'),true);
 assert.equal(orderSearchMatches(row,'09000000003'),false);
 assert.equal(shownOrderId(row),alias);assert.equal(hasTracking(row),true);
});

test('independent Admin origin mounts actual order history, searches, and preserves canonical actions',async()=>{
 const f=fixture({origin:'https://admin.tolimolimyanmar.com'});assert.equal(await f.ui.load(),true);f.searchFor(alias);assert.match(f.orders.textContent,new RegExp(alias));await f.click('Waybill ပြန်ထုတ်');assert.deepEqual(f.actions,[['waybill',cid]]);
 const no=fixture({origin:'https://admin.tolimolimyanmar.com.invalid'});assert.equal(no.ui,null);assert.equal(no.commands.length,0);
});
