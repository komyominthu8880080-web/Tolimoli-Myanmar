'use strict';
const form=document.getElementById('login'), pass=document.getElementById('password'),
  owner=document.getElementById('owner'), status=document.getElementById('status');
const say=message=>{status.textContent=message;};
let cfg=null;
(async()=>{
  try{
    const response=await fetch('/qa-config',{cache:'no-store',redirect:'error'});
    const data=await response.json();
    if(!response.ok||!data.ok||data.projectId!=='tolimoli-myanmar-test'||!/^AIza[\w-]{35}$/.test(data.apiKey||'')){
      say('ပိုင်ရှင် စမ်းသပ်အကောင့် ချိတ်ဆက်ရန် ကျန်ပါသေးတယ်။');return;
    }
    cfg=data; form.hidden=false; say('Test Firebase အကောင့်နဲ့ ဝင်ပါ။');
  }catch{say('Test login အခြေအနေ စစ်မရသေးပါ။ ပြန်ဖွင့်ပြီး စမ်းပါ။');}
})();
form.addEventListener('submit',async event=>{
  event.preventDefault();if(!cfg)return;
  const button=form.querySelector('button');if(button.disabled)return;
  button.disabled=true;say('အကောင့် စစ်နေပါတယ်…');
  try{
    const body=JSON.stringify({email:document.getElementById('email').value.trim(),password:pass.value,returnSecureToken:true});
    pass.value='';
    const endpoint=new URL('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword');
    endpoint.searchParams.set('key',cfg.apiKey);
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,cache:'no-store',redirect:'error'});
    if(!r.ok){
      const err=(await r.json().catch(()=>null))?.error;
      const code=typeof err?.message==='string'?err.message.split(' : ')[0]:'';
      const reasons=Array.isArray(err?.details)?err.details.map(detail=>detail?.reason):[];
      if(r.status===429||code==='TOO_MANY_ATTEMPTS_TRY_LATER')say('QA-04: အကြိမ်များသွားလို့ ခဏစောင့်ပြီး ထပ်စမ်းပါ။');
      else if(['INVALID_LOGIN_CREDENTIALS','INVALID_PASSWORD','EMAIL_NOT_FOUND','MISSING_PASSWORD','INVALID_EMAIL','INVALID_CREDENTIAL'].includes(code))say('QA-01: Firebase က အီးမေးလ်နဲ့ password ကို အတည်မပြုနိုင်ပါ။');
      else if(code==='USER_DISABLED')say('QA-05: စမ်းသပ်အကောင့်ကို ပိတ်ထားပါတယ်။');
      else if(r.status===403||reasons.some(reason=>typeof reason==='string'&&reason.startsWith('API_KEY_'))||['API_KEY_INVALID','OPERATION_NOT_ALLOWED','CONFIGURATION_NOT_FOUND'].includes(code))say('QA-02: Preview ရဲ့ Firebase ချိတ်ဆက်မှုကို စစ်ဖို့ လိုပါတယ်။');
      else say('QA-06: Firebase Login မအောင်မြင်ပါ။');
      return;
    }
    const {idToken}=await r.json();
    if(typeof idToken!=='string')throw Error();
    const check=await fetch('/qa-session',{method:'POST',headers:{Authorization:'Bearer '+idToken},cache:'no-store',redirect:'error'});
    const session=check.ok?await check.json():null;
    if(!session?.ok){
      say([401,403].includes(check.status)?'QA-03: Preview က ပိုင်ရှင်သုံးခွင့်ကို အတည်မပြုနိုင်ပါ။':'QA-07: Preview က အကောင့်ကို အတည်ပြုမပေးနိုင်သေးပါ။');
      return;
    }
    openDashboard(session); form.hidden=true;owner.hidden=false;say('');
  }catch{say('QA-08: Login ချိတ်ဆက်မှု မပြီးသေးပါ။');}
  finally{button.disabled=false;}
});
document.getElementById('logout').addEventListener('click',()=>{closeDashboard();owner.hidden=true;form.hidden=false;say('စမ်းသပ် Login မှ ထွက်ပြီးပါပြီ။');});

const el=id=>document.getElementById(id);
const states={pending:'ထုပ်ပိုးရန်',packed:'ထုပ်ပိုးပြီး',delivered:'ပို့ပြီး'};
const codStates={none:'ငွေချေပြီးသား၊ မကောက်ရန်',unsettled:'COD စာရင်းမပိတ်ရသေး',settled:'COD စာရင်းပိတ်ပြီး'};
const money=n=>new Intl.NumberFormat('en-US').format(n)+' Ks';
let rows=[],events=[];
function node(tag,content,cls){
  const n=document.createElement(tag);if(content!==null)n.textContent=content;if(cls)n.className=cls;return n;
}
function snapshot(row){return states[row.status]+' / '+codStates[row.cod]}
function openDashboard(session){
  if(session.role!=='owner'||session.mode!=='test-only'||!Array.isArray(session.orders))throw Error();
  rows=session.orders.map(row=>({...row})); events=[];
  el('action-status').textContent='';render();
  el('workspace').classList.add('wide');el('login-title').hidden=true;el('login-note').hidden=true;
}
function closeDashboard(){
  rows=[];events=[];
  for(const id of ['metrics','orders','audit'])el(id).replaceChildren();
  el('action-status').textContent='';el('workspace').classList.remove('wide');el('login-title').hidden=false;el('login-note').hidden=false;
}
function change(id,action){
  if(owner.hidden)return;
  const row=rows.find(x=>x.id===id);if(!row)return;
  const before=snapshot(row);
  if(action==='pack'&&row.status==='pending')row.status='packed';
  else if(action==='deliver'&&row.status==='packed')row.status='delivered';
  else if(action==='settle'&&row.status==='delivered'&&row.payment==='cod'&&row.cod==='unsettled')row.cod='settled';
  else return;
  events.unshift({id,before,after:snapshot(row),time:new Date().toLocaleTimeString()});
  render();
  const next=el('orders').querySelector('[data-order="'+id+'"] button');
  if(next)next.focus();else el('action-status').focus();
  el('action-status').textContent=id+' · '+snapshot(row);
}
function render(){
  const due=rows.filter(x=>x.status==='delivered'&&x.payment==='cod'&&x.cod==='unsettled');
  const entries=[['ထုပ်ပိုးရန်',rows.filter(x=>x.status==='pending').length],['ထုပ်ပြီး၊ ပို့ရန်',rows.filter(x=>x.status==='packed').length],['ပို့ပြီး၊ COD စာရင်းပိတ်ရန်',money(due.reduce((n,x)=>n+x.amount,0))]];
  el('metrics').replaceChildren(...entries.map(([label,amount])=>{const div=node('div',null,'metric');div.append(node('strong',amount),node('span',label));return div}));
  el('orders').replaceChildren(...rows.map(row=>{
    const card=node('article',null,'order');card.dataset.order=row.id;
    card.append(node('h3',row.id),node('p',snapshot(row)),node('p',money(row.amount)));
    const action=row.status==='pending'?['pack','ထုပ်ပိုးပြီး သတ်မှတ်မည်']:row.status==='packed'?['deliver','ပို့ပြီး သတ်မှတ်မည်']:row.payment==='cod'&&row.cod==='unsettled'?['settle','COD စာရင်းပိတ်မည်']:null;
    if(action){const b=node('button',action[1]);b.type='button';b.addEventListener('click',()=>change(row.id,action[0]));card.append(b);}
    return card;
  }));
  el('audit-empty').hidden=events.length>0;el('action-status').tabIndex=-1;
  el('audit').replaceChildren(...events.map(e=>node('li',e.time+' · စမ်းသပ်ပိုင်ရှင် · '+e.id+' · '+e.before+' → '+e.after)));
}