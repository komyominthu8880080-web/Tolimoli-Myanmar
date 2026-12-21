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
    if(!check.ok||!(await check.json()).ok){
      say([401,403].includes(check.status)?'QA-03: Preview က ပိုင်ရှင်သုံးခွင့်ကို အတည်မပြုနိုင်ပါ။':'QA-07: Preview က အကောင့်ကို အတည်ပြုမပေးနိုင်သေးပါ။');
      return;
    }
    form.hidden=true;owner.hidden=false;say('');
  }catch{say('QA-08: Login ချိတ်ဆက်မှု မပြီးသေးပါ။');}
  finally{button.disabled=false;}
});
document.getElementById('logout').addEventListener('click',()=>{owner.hidden=true;form.hidden=false;say('စမ်းသပ် Login မှ ထွက်ပြီးပါပြီ။');});
