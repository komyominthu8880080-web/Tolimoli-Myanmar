import {mountM810AdminLink} from './m810-admin-link.mjs';
// Synthetic in-memory user interface demonstration only. No fetch or live
// native app request. All displayed credentials/tickets are nonfunctional.
const host=document.getElementById('controls'),result=document.getElementById('result');
const fakeOrigin='https://admin.tolimolimyanmar.com',demoOrder='ORD-20261231-TEST';
let mounted=null,rev=0;
function mount(){
 mounted?.clear();host.replaceChildren();const version=++rev;let issued=0;
 const target={location:{origin:fakeOrigin},navigator:{userAgent:'Android TEST simulator'},matchMedia:()=>({matches:true}),setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window)};
 const mock=async(_url,opts)=>{
  const action=opts.headers['x-m810-action'];
  if(action==='available')return Response.json({available:true});
  if(action==='issue'){issued=Date.now();return Response.json({token:'auth_'+issued+'_'+'b'.repeat(64),expires:issued+600000});}
  if(action==='pair')return Response.json({pairingCode:'M810-'+'c'.repeat(32),expires:Math.min(Date.now()+120000,issued+600000)});
  if(action==='prepare')return Response.json({ticket:'A'.repeat(120)});
  return Response.json({},{status:404});
 };
 mounted=mountM810AdminLink({target,doc:document,panel:host,orderId:demoOrder,getIdToken:async()=>'TEST_OWNER_NOT_REAL',isCurrent:()=>version===rev,freshWaybill:async()=>({token:'TEST_OWNER_NOT_REAL'}),confirm:async()=>true,transport:mock});
 const originalPrepare=mounted.prepare.onclick;mounted.prepare.onclick=async()=>{await originalPrepare();if(!mounted.link.hidden)mounted.link.href='#test-simulation';};
 mounted.link.addEventListener('click',e=>{e.preventDefault();result.textContent='TEST PASS · M810 App handoff ကို simulation ဖြင့် အတည်ပြုပြီးပါပြီ။ တကယ် M810 App မဖွင့်ပါ၊ စာရွက်မထွက်ပါ။';mounted.clear();});
}
document.getElementById('cod').onclick=()=>{document.getElementById('amount').textContent='COD: 61,000 MMK';result.textContent='TEST · COD နမူနာ';mount();};
document.getElementById('prepaid').onclick=()=>{document.getElementById('amount').textContent='DO NOT COLLECT';result.textContent='TEST · ငွေကြိုလွှဲ နမူနာ';mount();};
mount();
