import {installAdminOrderUi} from './existing-admin-order-ui.mjs';
import {installHistoryUi} from './existing-history-ui.mjs';
import {allowedDemoLocation,createFixture,TOKEN,ID1,ID2} from './fixture.mjs';
import {mountOrderNotificationUi} from './order-notification-ui.mjs';
import {waybillData,renderWaybillSheet,renderWaybillPages,waybillFilename,waybillCss} from './waybill-artwork.mjs';
import {fullOrderNotification} from './order-notification-format.mjs';
const by=id=>document.getElementById(id);
if(!allowedDemoLocation(location)){by('blocked').hidden=false;}else{
 const notice=s=>{by('demoNotice').textContent='TEST · '+s;};
 const activity=(type,id)=>{const row=document.createElement('li');row.textContent='SIMULATED · '+type+(id?' · '+id:'')+' · no production changes';by('demoEvents').prepend(row);};
 const events=new Map();
 // The exact reviewed production UI adapters receive an inert surrogate target,
 // never window itself. Their API transport, identity, storage and print are
 // synthetic and do not have access to browser persistence or real networking.
 const target={location:{origin:'https://www.tolimolimyanmar.com'},addEventListener:(name,fn)=>events.set(name,fn),print:()=>{activity('PRINT SUPPRESSED');notice('TEST Print/PDF သာ အတည်ပြုခဲ့ပါသည်။ Printer / PDF မဖွင့်ပါ။');events.get('afterprint')?.();events.delete('afterprint');}};
 const data=createFixture(activity),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const getIdToken=async()=>TOKEN,confirm=s=>window.confirm('TEST ONLY — စာမျက်နှာတွင်း နမူနာသာ\n'+s);
 const example=data.snapshot()[0];
 by('telegramSample').textContent=fullOrderNotification({canonicalId:example.order.id,displayId:example.displayId,atMs:example.order.serverVerifiedAt,order:example.order});
 const style=document.createElement('style');style.textContent=waybillCss;document.head.append(style);
 for(const prepaid of [false,true]){const sample=structuredClone(example);if(prepaid){sample.order.id=ID2;sample.order.displayId=sample.displayId='ORD-20261231-0002';sample.order.payment='KBZPay';sample.order.paymentState='prepaid_verified';sample.order.prepaidReceived=sample.order.total;sample.order.deliveryService='TEST Gate Deli';sample.order.busGate='TEST ကားဂိတ်';}
  const d=waybillData(sample),panel=document.createElement('section');panel.className='waybill-example';const h=document.createElement('h3');h.textContent=prepaid?'TEST · Prepaid / DO NOT COLLECT':'TEST · COD';panel.append(h);if(!d){panel.append('TEST နမူနာ အတည်မပြုနိုင်ပါ။');by('waybillExamples').append(panel);continue;}
  const paper=document.createElement('div');renderWaybillSheet(document,paper,d,{includeRemark:true});panel.append(paper);const b=document.createElement('button');b.textContent='TEST PNG သိမ်းမည်';b.type='button';b.onclick=async()=>{try{const pages=await renderWaybillPages(document,d,{includeRemark:true});for(const [index,page] of pages.entries()){const link=document.createElement('a'),url=URL.createObjectURL(page.blob);link.href=url;link.download='TEST-'+waybillFilename(d,index,pages.length);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}notice('TEST PNG ဖိုင်ကို ဆောင်ရွက်ပြီးပါသည်။ Production မချိတ်ပါ။');}catch{notice('PNG မထုတ်နိုင်သေးပါ။ Browser ပေါ်မှာ ပြန်စစ်ပါ။');}};panel.append(b);by('waybillExamples').append(panel);
 }

 const open=id=>{for(const name of ['adminOrderDetailModal','orderEditModal']){const e=by(name);e.hidden=name!==id;e.classList.toggle('active',name===id);}by(id)?.querySelector('.modal-close')?.focus();};
 const close=()=>{admin.clear();for(const name of ['adminOrderDetailModal','orderEditModal']){const e=by(name);e.hidden=true;e.classList.remove('active');}};
 const admin=installAdminOrderUi({target,doc:document,storage,locks:{request:(_key,fn)=>fn()},getIdToken,transport:data.transport,openModal:open,onNotice:notice,onConfirmed:()=>history.load(),confirm});
 const history=installHistoryUi({target,doc:document,getIdToken,transport:data.transport,onNotice:notice,confirmIdentity:confirm,onNewOrder:id=>admin.showDetail(id),onEditContact:id=>admin.editContact(id),onWaybill:id=>admin.showWaybill(id),onRecordedVoucher:id=>admin.showRecordedVoucher(id)});
 const notifications=mountOrderNotificationUi({root:by('orderNotifyPreview'),getIdToken,isReady:()=>true,fetcher:data.transport,confirm,onRows:(rows,options)=>history.updateNotificationRows(rows,options)});
 by('dtlOrderStatusSelect').onchange=()=>admin.preview(by('dtlOrderStatusSelect').value);
 by('btnSaveDetailVoucher').onclick=()=>admin.submit();
 document.querySelector('[data-tlm-action="owner-order-edit"]').onclick=()=>{const shown=by('invOrderId').textContent;const found=data.snapshot().find(x=>x.order.id===shown||x.displayId===shown);if(found)return target.openOrderEditModal(found.order.id);};
 document.querySelector('[data-tlm-action="owner-save-edit"]').onclick=()=>target.saveOrderEdits();
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=close;
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 by('resetDemo').onclick=async()=>{close();history.clear();data.reset();map.clear();by('demoEvents').replaceChildren();await history.load();await notifications.refresh();notice('နမူနာစာရင်း မူလအတိုင်း ပြန်ထားပါသည်။');};
 by('demo').hidden=false;await history.load();await notifications.refresh();
 window.addEventListener('pagehide',()=>{close();history.clear();notifications.clear();map.clear();});
}
