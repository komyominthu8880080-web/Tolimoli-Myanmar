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
    if(!r.ok)throw Error();
    const {idToken}=await r.json();
    if(typeof idToken!=='string')throw Error();
    const check=await fetch('/qa-session',{method:'POST',headers:{Authorization:'Bearer '+idToken},cache:'no-store',redirect:'error'});
    if(!check.ok||!(await check.json()).ok)throw Error();
    form.hidden=true;owner.hidden=false;say('');
  }catch{say('စမ်းသပ်ပိုင်ရှင်အကောင့် ဝင်လို့မရပါ။ အကောင့်နဲ့ ခွင့်ပြုချက် ပြန်စစ်ပါ။');}
  finally{button.disabled=false;}
});
document.getElementById('logout').addEventListener('click',()=>{owner.hidden=true;form.hidden=false;say('စမ်းသပ် Login မှ ထွက်ပြီးပါပြီ။');});
