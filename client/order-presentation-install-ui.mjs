// Optional verified-owner installer. Neither opening the Admin panel nor
// checking status changes anything. A reviewed temporary manifest plus a
// second explicit on-screen confirmation is required before any install.
const KEY='tlm-order-presentation-install-v1';
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const offerOf=r=>r?.ok===true&&r.schemaReady===false&&typeof r.approvalDigest==='string'&&/^[a-f0-9]{64}$/.test(r.approvalDigest)&&integer(r.expectedReceipts)&&r.expectedReceipts<=1000?{digest:r.approvalDigest,count:r.expectedReceipts}:null;
const installed=r=>r?.ok===true&&r.schemaReady===true&&integer(r.aliases)&&integer(r.missing);
export function mountOrderPresentationInstallUi({root,send,getIdentity,isReady,locks,confirm=msg=>window.confirm(msg),onNotice=()=>{},onInstalled=()=>{}}){
 const doc=root.ownerDocument,add=(tag,text)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;root.append(el);return el;};
 let offer=null,busy=false,epoch=0;
 add('h4','Order ID နှင့် Deli Tracking · တပ်ဆင်မှု');
 const state=add('p','သီးခြား Order ID/Tracking တပ်ဆင်မှု အခြေအနေ စစ်ပါ။');state.setAttribute('role','status');state.setAttribute('aria-live','polite');
 const button=(text,fn)=>{const b=add('button',text);b.type='button';b.className='btn-secondary';b.onclick=fn;return b;};
 const check=button('Order ID/Tracking အခြေအနေ စစ်မည်',()=>run('status'));
 const apply=button('Order ID/Tracking တပ်ဆင်မည်',()=>run('install'));
 function render(){check.disabled=busy;apply.hidden=!offer;apply.disabled=busy||!offer;}
 function clear(){epoch++;busy=false;offer=null;state.textContent='သီးခြား Order ID/Tracking တပ်ဆင်မှု အခြေအနေ စစ်ပါ။';render();}
 function show(r){
  offer=offerOf(r);
  if(installed(r))state.textContent='Order ID/Tracking အဆင်သင့် · ID '+r.aliases+' ခု · အတည်ပြုရန်ကျန် '+r.missing+' ခု။';
  else if(offer)state.textContent='သီးခြားဇယားများနှင့် ယခင် Live အော်ဒါ '+offer.count+' ခု၏ ID အတို တပ်ဆင်ရန် ခွင့်ပြုချက် ရရှိထားသည်။ အော်ဒါ၊ Stock၊ ငွေစာရင်း မပြောင်းပါ။';
  else state.textContent=r?.code==='order_presentation_install_disabled'?'တပ်ဆင်ရန် ခွင့်ပြုချက် မဖွင့်ရသေးပါ။':'တပ်ဆင်မှု အတည်မပြုနိုင်သေးပါ။ အရင်ပြန်စစ်ပါ။';
  render();
 }
 async function run(kind){
  if(busy||!isReady()||!getIdentity())return;
  const identity=getIdentity(),e=epoch,current=()=>e===epoch&&identity===getIdentity()&&isReady();
  const approved=offer;
  if(kind==='install'){
   if(!approved||!locks?.request){onNotice('တပ်ဆင်ရန် လုံခြုံသော Owner ချိတ်ဆက်မှု မရသေးပါ။');return;}
   if(!confirm('ယခင် Live အော်ဒါ '+approved.count+' ခုအတွက် သီးခြား ID အတိုနှင့် Deli Tracking ဇယားများကို တပ်ဆင်မည်။ မူလ Order ID၊ အော်ဒါ၊ Stock၊ ငွေစာရင်းနှင့် Checkout အခြေအနေ မပြောင်းပါ။ အတည်ပြုပါ။'))return;
  }
  busy=true;render();
  try{
   if(kind==='status'){const r=await send({type:'order_presentation_install_status'});if(current())show(r);return;}
   await locks.request(KEY,async()=>{
    if(!current())return;
    const before=await send({type:'order_presentation_install_status'});if(!current())return;
    if(installed(before)){show(before);return;}
    const fresh=offerOf(before);if(!fresh||fresh.digest!==approved.digest||fresh.count!==approved.count){show(before);onNotice('တပ်ဆင်ခွင့် သို့မဟုတ် အော်ဒါအရေအတွက် ပြောင်းလဲသွားပါသည်။ ပြန်အတည်ပြုရန် လိုပါသည်။');return;}
    const r=await send({type:'order_presentation_install',approvalDigest:approved.digest,confirmInstall:true});
    if(!current())return;if(!installed(r))throw Error('order_presentation_install_unconfirmed');
    const done=await send({type:'order_presentation_install_status'});if(!current())return;if(!installed(done)||done.aliases<approved.count)throw Error('order_presentation_install_unconfirmed');
    show(done);onNotice('Order ID/Tracking ဇယားများ တပ်ဆင်ပြီး ပြန်စစ်၍ အတည်ပြုပါပြီ။');
    try{await onInstalled(done);}catch{/* Installation readback already confirmed. */}
   });
  }catch{if(current()){offer=null;state.textContent='တပ်ဆင်မှုရလဒ် မသေချာပါ။ အခြေအနေ ပြန်စစ်ပါ။ အလိုအလျောက် မလုပ်ပါ။';onNotice(state.textContent);}}
  finally{if(e===epoch){busy=false;render();}}
 }
 render();return {clear,refresh:()=>run('status')};
}
