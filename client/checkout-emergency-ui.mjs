// TEST-only owner emergency checkout controls. No private credentials persisted.
const KEY='tlm-checkout-emergency-pending-v1';
const validState=x=>x?.ready===true&&typeof x.paused==='boolean'&&typeof x.physicalActivated==='boolean'&&Number.isSafeInteger(x.version)&&x.version>=0&&x.checkoutEnabled===(x.physicalActivated&&!x.paused);
const idOk=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
const validIntent=x=>x&&Object.keys(x).length===5&&x.type==='checkout_emergency_set'&&idOk(x.id)&&Number.isSafeInteger(x.expectedVersion)&&x.expectedVersion>=0&&typeof x.paused==='boolean'&&x.confirm===true;
export function buildEmergencyIntent(state,{paused,confirmed,newId}){
 if(!confirmed)return null;
 if(!validState(state)||typeof paused!=='boolean'||paused===state.paused||(!paused&&!state.physicalActivated))throw Error('checkout_emergency_unconfirmed');
 const id=newId();if(!idOk(id))throw Error('checkout_emergency_invalid_id');
 return {type:'checkout_emergency_set',id,expectedVersion:state.version,paused,confirm:true};
}
export function verifiedEmergencyReceipt(r,c){
 return r?.ok===true&&r.id===c.id&&r.appliedVersion===c.expectedVersion+1&&r.appliedPaused===c.paused&&validState(r)&&r.version>=r.appliedVersion;
}
export function mountEmergencyCheckoutUi({root,send,storage,locks,getIdentity,isReady,onNotice,confirm=msg=>window.confirm(msg),newId=()=> 'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')}){
 const doc=root.ownerDocument;const add=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;root.append(e);return e;};
 const title=add('h4','Checkout · အရေးပေါ် ပိတ်/ဖွင့်ရန်'),notice=add('p');notice.setAttribute('role','status');
 const button=(text,fn)=>{const b=add('button',text);b.className='btn-secondary';b.type='button';b.onclick=fn;return b;};
 let state=null,busy=false,epoch=0,pending=null,offer=null;
 const readJournal=()=>{const s=storage.getItem(KEY);if(!s)return null;const p=JSON.parse(s);if(!validIntent(p))throw Error('checkout_emergency_journal_unconfirmed');return p};
 const writeJournal=p=>{const s=JSON.stringify(p);storage.setItem(KEY,s);if(storage.getItem(KEY)!==s)throw Error('checkout_emergency_journal_unconfirmed')};
 const clearJournal=()=>{storage.removeItem(KEY);if(storage.getItem(KEY)!==null)throw Error('checkout_emergency_journal_unconfirmed')};
 const statusButton=button('Checkout အခြေအနေ ပြန်စစ်မည်',()=>run('status'));
 const installButton=button('Checkout အရေးပေါ်ပိတ် စနစ်သီးသန့် တပ်ဆင်မည် (Checkout OFF)',()=>run('install'));
 const changeButton=button('Checkout ပြင်မည်',()=>run('change'));
 const recoverButton=button('ရလဒ် မသေချာသည့် Checkout လုပ်ဆောင်ချက် ပြန်စစ်မည်',()=>run('recover'));
 const retryButton=button('ယခင် အတည်ပြုချက်အတိုင်း ပြန်ကြိုးစားမည်',()=>run('retry'));
 function render(){
  if(state&&validState(state)){notice.textContent=state.checkoutEnabled?'Checkout ON':'Checkout OFF';if(!state.physicalActivated)notice.textContent+=' · Stock ရေတွက်ချက် အတည်ပြုရန် လိုသည်။';changeButton.textContent=state.paused?'Checkout ဖွင့်မည်':'Checkout အရေးပေါ် ပိတ်မည်';}
  else notice.textContent='Checkout အခြေအနေ အတည်မပြုနိုင်သေးပါ။ အသစ်မဖွင့်ပါနှင့်။';
  if(pending)notice.textContent+=' · ယခင် လုပ်ဆောင်ချက် အတည်ပြုရန်ကျန်သည်။';
  installButton.hidden=!offer;installButton.disabled=busy||!offer;
  changeButton.disabled=busy||!validState(state)||!!pending||(!state.physicalActivated&&state.paused);
  recoverButton.hidden=retryButton.hidden=!pending;recoverButton.disabled=retryButton.disabled=busy;statusButton.disabled=busy;
 }
 function update(v,installOffer=null){state=validState(v)?v:null;offer=installOffer?.schemaReady===false&&typeof installOffer.approvalDigest==='string'&&/^[a-f0-9]{64}$/.test(installOffer.approvalDigest)?installOffer:null;try{pending=readJournal()}catch{state=null;onNotice('Checkout မှတ်တမ်း အတည်မပြုနိုင်ပါ။');}render();}
 function clear(){epoch++;state=null;busy=false;pending=null;offer=null;render();}
 async function run(kind){
  if(busy||!isReady())return;
  const identity=getIdentity(),e=epoch;if(!identity||!locks?.request){onNotice('Checkout အတည်ပြုချက် လုံခြုံမှု မရပါ။');return;}
  const current=()=>e===epoch&&identity===getIdentity()&&isReady();
  let approved=null,installDigest=null;
  if(kind==='change'){
   if(!validState(state)||changeButton.disabled)return;
   const paused=!state.paused;
   if(!confirm(paused?'Checkout ကို ယခု အရေးပေါ်ပိတ်မည်။ အော်ဒါအသစ်သာပိတ်မည်။ ရှိပြီးသားအော်ဒါနှင့် Stock မပြောင်းပါ။':'Stock နှင့် အပြီးသတ် စစ်ဆေးမှုများ အတည်ပြုပြီး Checkout ဖွင့်ရန် ခွင့်ပြုပါသလား။'))return;
   approved=buildEmergencyIntent(state,{paused,confirmed:true,newId});
  }else if(kind==='install'){if(!offer||!confirm('Checkout OFF အတိုင်း ထားပြီး သီးသန့် လုံခြုံရေးဇယား/စနစ်သာ တပ်ဆင်မည်။ Stock၊ အော်ဒါ၊ ငွေစာရင်း မပြောင်းပါ။ အတည်ပြုပါ။'))return;installDigest=offer.approvalDigest;}else if(kind==='retry'&&!confirm('ရလဒ်မသေချာသည့် ယခင် Checkout လုပ်ဆောင်ချက်ကို တူညီသည့် ID ဖြင့်သာ ပြန်စစ်/ကြိုးစားမည်။ အတည်ပြုပါ။'))return;
  busy=true;render();
  try{
   await locks.request(KEY,async()=>{
    if(!current())throw Error('owner_changed');
    pending=readJournal();
    if(kind==='status'){const r=await send({type:'stock_recount_status'});if(!current())throw Error('owner_changed');update(r?.emergency,r?.emergencyInstallOffer);return;}
    if(kind==='install'){if(!installDigest||pending)throw Error('checkout_emergency_install_unconfirmed');const r=await send({type:'checkout_emergency_install',approvalDigest:installDigest,confirmInstall:true});if(!current()||r?.ok!==true||r.schemaReady!==true||r.checkoutEnabled!==false)throw Error('checkout_emergency_install_unconfirmed');const v=await send({type:'checkout_emergency_status'});if(!current()||!validState(v)||v.checkoutEnabled||!v.paused)throw Error('checkout_emergency_install_unconfirmed');update(v);onNotice('Checkout OFF · သီးသန့် အရေးပေါ်ပိတ် စနစ် တပ်ဆင်ပြီး။');return;}
    if(kind==='change'){if(pending||!approved)throw Error('checkout_emergency_pending');writeJournal(approved);pending=approved;}
    if(!pending)throw Error('checkout_emergency_no_pending');
    const c=pending;
    const r=await send(kind==='recover'?{type:'checkout_emergency_recover',id:c.id,expectedVersion:c.expectedVersion,paused:c.paused}:c);
    if(!current())throw Error('owner_changed');
    if(verifiedEmergencyReceipt(r,c)){clearJournal();pending=null;update(r);onNotice(r.checkoutEnabled?'Checkout ON အတည်ပြုပြီး။':'Checkout OFF အတည်ပြုပြီး။');return;}
    if(kind==='recover'&&r?.code==='checkout_emergency_operation_not_found'){
     // No commit exists. Never silently retry/rebase. Re-read current state and
     // clear only if the operation ID still matches this journal.
     const s=await send({type:'checkout_emergency_status'});if(!current()||!validState(s)||readJournal()?.id!==c.id)throw Error('checkout_emergency_unconfirmed');
     clearJournal();pending=null;update(s);onNotice('ယခင် Checkout လုပ်ဆောင်ချက် မသိမ်းရသေးပါ။ အခြေအနေပြန်ကြည့်၍ လိုမှသာ ထပ်အတည်ပြုပါ။');return;
    }
    throw Error('checkout_emergency_unconfirmed');
   });
  }catch{if(current()){state=null;try{pending=readJournal()}catch{}onNotice('Checkout ရလဒ် မသေချာပါ။ ပြန်စစ်မည်ကို သုံးပါ၊ အလိုအလျောက် မလုပ်ပါ။');}}
  finally{if(e===epoch){busy=false;render();}}
 }
 render();return {update,clear};
}

