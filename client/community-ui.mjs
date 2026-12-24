// Shared Group Chat panel; no tokens/content persisted and no coupling to private Chat.
export function communityPanel({doc=document,fetcher=fetch,getToken,owner=false}){
 let epoch=0,root=null,busy=false,pending=null,after=0,mode='feed';
 const append=(p,tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;p.append(e);return e;};
 const button=(p,text,fn)=>{const b=append(p,'button',text);b.type='button';b.onclick=fn;return b;};
 const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const clear=()=>{epoch++;root?.replaceChildren();root=null;pending=null;busy=false;after=0;};
 async function call(c,e){
  const t=getToken();if(!t||e!==epoch)throw Error('identity_required');
  const r=await fetcher('/api/business/community',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(c),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
  const j=await r.json();if(e!==epoch||getToken()!==t)throw Error('identity_changed');
  if(!r.ok||j?.ok!==true)throw Error(j?.code||'community_unconfirmed');return j;
 }
 function output(e,msg){if(e===epoch&&root)append(root,'p',msg);}
 async function mutate(c,e){
  if(busy||e!==epoch)return;
  busy=true;for(const b of root.querySelectorAll('button'))b.disabled=true;
  const fingerprint=JSON.stringify(c);const command=pending?.fingerprint===fingerprint?pending.command:{...c,op:'OP-'+code()};pending={fingerprint,command};
  try{await call(command,e);pending=null;after=0;await render(e);}
  catch(err){if(e!==epoch)return;if(['community_inactive','version_changed','moderation_changed'].includes(err?.message)){pending=null;after=0;try{await render(e);}catch{}output(e,'စနစ်အခြေအနေ ပြောင်းလဲသွားပါသည်။ ပြန်စစ်ပါ။');return;}output(e,'လုပ်ဆောင်မှု အတည်မပြုနိုင်သေးပါ။ ပြန်စစ်ပြီး တူညီသည့်ခလုတ်ကို ထပ်နှိပ်ပါ။');if(!String(err.message).includes('unconfirmed')&&!/fetch|timeout|network|abort/i.test(err.message))pending=null;}
  finally{if(e===epoch&&root){busy=false;for(const b of root.querySelectorAll('button'))b.disabled=false;}}
 }
 function postBox(p,e,approvalEnabled){
  const d=append(root,'article');d.style.cssText='border:1px solid #456085;padding:12px;border-radius:12px;margin:8px 0;overflow-wrap:anywhere';
  append(d,'strong',p.alias+' · '+p.state);append(d,'p',p.text);
  if(owner){
   if(p.state==='pending'){if(approvalEnabled)button(d,'အတည်ပြုမည်',()=>mutate({type:'moderate',post:p.id,version:p.version,decision:'approved'},e));button(d,'ငြင်းပယ်မည်',()=>mutate({type:'moderate',post:p.id,version:p.version,decision:'rejected'},e));}
   if(p.state==='approved')button(d,'စာဖယ်ရှားမည်',()=>mutate({type:'moderate',post:p.id,version:p.version,decision:'removed'},e));
   append(d,'span',' Report: '+p.reports);
   button(d,'ဝယ်သူကိုပိတ်ပင်မည်',()=>{if(doc.defaultView.confirm('ဤအဖွဲ့ဝင်၏ Group Chat စာများ ဖယ်ရှားပြီး ပိတ်ပင်မည်။'))mutate({type:'ban',post:p.id,version:p.version},e);});
  }else if(mode==='feed'){
   const select=append(d,'select');for(const [v,label] of [['privacy','ကိုယ်ရေးလုံခြုံမှု'],['abuse','မသင့်လျော်မှု'],['other','အခြား']]){const o=append(select,'option',label);o.value=v;}
   button(d,'တိုင်ကြားရန်',()=>mutate({type:'report',post:p.id,reason:select.value},e));
  }
 }
 async function render(e){
  if(e!==epoch||!root)return;root.replaceChildren();append(root,'h3',owner?'Group Chat စီမံရန်':'သီးသန့် Group Chat');
  button(root,'ပြန်ကြည့်မည်',()=>{if(busy||e!==epoch)return;after=0;const n=++epoch;render(n).catch(()=>output(n,'စနစ် အတည်မပြုနိုင်ပါ။'));});
  let approvalEnabled=false;
  if(owner){
   const cfg=await call({type:'config'},e);if(e!==epoch)return;approvalEnabled=cfg.enabled===1;
   append(root,'p',cfg.enabled?'Group Chat ဖွင့်ထားသည်။':'Group Chat ပိတ်ထားသည်။');
   button(root,cfg.enabled?'Group Chat ပိတ်မည်':'Group Chat ဖွင့်မည်',()=>{if(doc.defaultView.confirm(cfg.enabled?'Group Chat ယာယီပိတ်မည်။':'Group Chat ဖွင့်မည်။ အတည်ပြုပြီးစာများသာ မြင်နိုင်ပါသည်။'))mutate({type:'configure',enabled:!cfg.enabled,version:cfg.version},e);});
   const req=await call({type:'requests'},e);if(e!==epoch)return;append(root,'h4','ဖိတ်ကြားချက် တောင်းဆိုသူများ');
   for(const q of req.rows){const p=append(root,'div');append(p,'span','Request-'+q.id.slice(0,12)+' · '+q.state+' ');if(q.state==='pending'&&cfg.enabled)button(p,'ဖိတ်ကြားမည်',()=>mutate({type:'invite',request:q.id},e));button(p,'ငြင်းပယ်မည်',()=>mutate({type:'deny',request:q.id},e));}
  }else{
   const s=await call({type:'status'},e);if(e!==epoch)return;
   append(root,'p',s.enabled?'Group Chat ဖွင့်ထားသည်။':'Group Chat ယာယီပိတ်ထားသည်။');
   if(s.member||['pending','invited'].includes(s.request))button(root,s.member?'Group Chat မှ ထွက်မည်':'ဖိတ်ကြားချက် ပယ်ဖျက်မည်',()=>{if(doc.defaultView.confirm('ထွက်ပါက Group Chat တွင် သင့်စာများ ဖယ်ရှားပါမည်။'))mutate({type:'leave'},e);});
   if(!s.enabled||s.banned)return;
   if(!s.member){
    append(root,'p','အတည်ပြုထားသော အကောင့်သာ ဝင်နိုင်ပါသည်။ အမည်ရင်း၊ ဖုန်း၊ Email၊ လိပ်စာ၊ ငွေကြေးနှင့် အော်ဒါအချက်အလက် မရေးပါနှင့်။ Link များ မပို့ပါနှင့်။ Admin အတည်ပြုပြီးမှ အဖွဲ့ဝင်များမြင်ရပါမည်။ အမည်စား Alias သာသုံးပါမည်။ ထွက်လျှင် စာများဖယ်ရှားပြီး လုံခြုံရေးမှတ်တမ်းအနည်းငယ် ကျန်နိုင်ပါသည်။');
    if(s.request==='invited'){const l=append(root,'label'),box=append(l,'input');box.type='checkbox';append(l,'span','စည်းမျဉ်းများကို သဘောတူပါသည်။');button(root,'သဘောတူ၍ ဝင်မည်',()=>{if(box.checked)mutate({type:'join',consent:s.policy},e);});}
    else if(s.request==='pending')append(root,'p','Admin ဖိတ်ကြားချက် စောင့်ဆိုင်းနေပါသည်။ Request-'+s.requestReference);
    else button(root,'ဖိတ်ကြားချက် တောင်းဆိုမည်',()=>mutate({type:'request'},e));return;
   }
   append(root,'p',s.alias);
   const input=append(root,'textarea');input.maxLength=500;input.rows=4;input.placeholder='မေးမြန်းလိုသောစာ ရေးပါ';input.style.width='100%';
   button(root,'Admin စစ်ဆေးရန် ပို့မည်',()=>mutate({type:'submit',text:input.value.trim()},e));
   button(root,mode==='feed'?'ကျွန်ုပ်၏စာများ':'အတည်ပြုပြီးစာများ',()=>{mode=mode==='feed'?'my_posts':'feed';after=0;const n=++epoch;render(n).catch(()=>output(n,'ပြန်စစ်၍ စမ်းပါ။'));});
  }
  const page=await call({type:owner?'moderation':mode,after,limit:25},e);if(e!==epoch)return;
  append(root,'h4','စာများ');for(const p of page.rows)postBox(p,e,approvalEnabled);
  if(page.next!==null)button(root,'နောက်ထပ်ကြည့်မည်',()=>{after=page.next;const n=++epoch;render(n).catch(()=>output(n,'ပြန်စစ်၍ စမ်းပါ။'));});
 }
 function open(p){clear();root=p;const e=epoch;render(e).catch(()=>output(e,'Group Chat မရရှိသေးပါ။ အကောင့်နှင့် စနစ်အခြေအနေ ပြန်စစ်ပါ။'));}
 return {open,clear};
}
