const LIVE='https://www.tolimolimyanmar.com',KEY='AIzaSyDu_fj1xYQ2Kg6zh59Ldiaxl0GyMDg-CTA';
const form=document.getElementById('verify'),result=document.getElementById('result'),email=document.getElementById('email'),pass=document.getElementById('password'),button=form.querySelector('button');
if(location.origin===LIVE){
 form.hidden=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(button.disabled)return;button.disabled=true;result.textContent='စစ်ဆေးနေပါသည်။';let secret=pass.value;const account=email.value.trim();pass.value='';
  try{
   const auth=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account,password:secret,returnSecureToken:true}),cache:'no-store',redirect:'error'});secret='';
   const j=await auth.json();if(!auth.ok||typeof j.idToken!=='string'){
    const code=String(j.error?.message||'');
    result.textContent=/API key not valid|API_KEY|CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED/i.test(code)?'Firebase ချိတ်ဆက်မှု ဆိုင်ဘက်မှ ပြန်စစ်ရန်လိုပါသည်။ Password မပြောင်းပါနှင့်။':/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|USER_DISABLED/i.test(code)?'Firebase က အကောင့်ဝင်ခွင့်ကို အတည်မပြုနိုင်ပါ။ Account နှင့် Password ကို စစ်ပါ။':/TOO_MANY_ATTEMPTS|TOO_MANY_REQUESTS/i.test(code)?'အကြိမ်များစွာ စမ်းထား၍ ခဏစောင့်ပြီး ပြန်ဝင်ပါ။':'Firebase အကောင့်ဝင်မှု အတည်မပြုနိုင်ပါ။ ဆိုင်ဘက်ကို အကြောင်းကြားပါ။';
    return;
   }
   const r=await fetch('/api/tolimoli-owner-preflight',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+j.idToken},body:'{}',cache:'no-store',redirect:'error',credentials:'same-origin'});j.idToken=null;j.refreshToken=null;
   const v=await r.json();if(!r.ok||v.ok!==true||v.ownerVerified!==true||v.sent!==false){result.textContent='Firebase အကောင့်ဝင်မှု အောင်ပါသည်။ Owner ချိတ်ဆက်မှုကို ဆိုင်ဘက်က ပြန်စစ်ရန်လိုပါသည်။ Password မပြောင်းပါနှင့်။';return;}
   result.textContent='Owner အကောင့်: အောင် ✓\nOrder Bot Private Chat: '+(v.orderVerified?'အောင် ✓':'မအောင်')+'\nLive Chat Group: '+(v.chatVerified?'အောင် ✓':'မအောင်')+'\nTelegram စာမပို့ခဲ့ပါ။ အော်ဒါ/Stock မပြောင်းခဲ့ပါ။';
  }catch{result.textContent='ကွန်ရက် သို့မဟုတ် ဆာဗာချိတ်ဆက်မှု အတည်မပြုရသေးပါ။ Password မပြောင်းပါနှင့်။';}finally{secret='';pass.value='';button.disabled=false;}
 });
}else result.textContent='Live Tolimoli Website တွင်သာ စစ်ဆေးနိုင်ပါသည်။ ဒီမှာ Password မထည့်ပါနှင့်။';
