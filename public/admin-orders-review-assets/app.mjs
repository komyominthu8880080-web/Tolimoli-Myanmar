import {installAdminOrderUi} from './existing-admin-order-ui.mjs';
import {installHistoryUi} from './existing-history-ui.mjs';
import {allowedDemoLocation,createFixture,TOKEN} from './fixture.mjs';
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
 const open=id=>{for(const name of ['adminOrderDetailModal','orderEditModal']){const e=by(name);e.hidden=name!==id;e.classList.toggle('active',name===id);}by(id)?.querySelector('.modal-close')?.focus();};
 const close=()=>{admin.clear();for(const name of ['adminOrderDetailModal','orderEditModal']){const e=by(name);e.hidden=true;e.classList.remove('active');}};
 const admin=installAdminOrderUi({target,doc:document,storage,locks:{request:(_key,fn)=>fn()},getIdToken,transport:data.transport,openModal:open,onNotice:notice,onConfirmed:()=>history.load(),confirm});
 const history=installHistoryUi({target,doc:document,getIdToken,transport:data.transport,onNotice:notice,confirmIdentity:confirm,onNewOrder:id=>admin.showDetail(id),onEditContact:id=>admin.editContact(id),onWaybill:id=>admin.showWaybill(id)});
 by('dtlOrderStatusSelect').onchange=()=>admin.preview(by('dtlOrderStatusSelect').value);
 by('btnSaveDetailVoucher').onclick=()=>admin.submit();
 document.querySelector('[data-tlm-action="owner-order-edit"]').onclick=()=>target.openOrderEditModal(by('invOrderId').textContent);
 document.querySelector('[data-tlm-action="owner-save-edit"]').onclick=()=>target.saveOrderEdits();
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=close;
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 by('resetDemo').onclick=async()=>{close();history.clear();data.reset();map.clear();by('demoEvents').replaceChildren();await history.load();notice('နမူနာစာရင်း မူလအတိုင်း ပြန်ထားပါသည်။');};
 by('demo').hidden=false;await history.load();
 window.addEventListener('pagehide',()=>{close();history.clear();map.clear();});
}
