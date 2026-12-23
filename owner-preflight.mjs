const LIVE='https://www.tolimolimyanmar.com',KEY='AIzaSyDu_fj1xyQ2Kg6zh59Ldiaxl0GyMdg-CTA';
const form=document.getElementById('verify'),result=document.getElementById('result'),email=document.getElementById('email'),pass=document.getElementById('password'),button=form.querySelector('button');
if(location.origin===LIVE){
 form.hidden=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(button.disabled)return;button.disabled=true;result.textContent='စစ်ဆေးနေပါသည်။';let secret=pass.value;const account=email.value.trim();pass.value='';
  try{
   const auth=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account,password:secret,returnSecureToken:true}),cache:'no-store',redirect:'error'});secret='';
   const j=await auth.json();if(!auth.ok||typeof j.idToken!=='string')throw Error();
   const r=await fetch('/api/tolimoli-owner-preflight',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+j.idToken},body:'{}',cache:'no-store',redirect:'error',credentials:'same-origin'});j.idToken=null;j.refreshToken=null;
   const v=await r.json();if(!r.ok||v.ok!==true||v.ownerVerified!==true||v.sent!==false)throw Error();
   result.textContent='Owner အကောင့်: အောင် ✓\nOrder Bot Private Chat: '+(v.orderVerified?'အောင် ✓':'မအောင်')+'\nLive Chat Group: '+(v.chatVerified?'အောင် ✓':'မအောင်')+'\nTelegram စာမပို့ခဲ့ပါ။ အော်ဒါ/Stock မပြောင်းခဲ့ပါ။';
  }catch{result.textContent='အကောင့် သို့မဟုတ် ချိတ်ဆက်မှုကို အတည်မပြုရသေးပါ။ Password ကို ပြန်စစ်ပါ။';}finally{secret='';pass.value='';button.disabled=false;}
 });
}else result.textContent='Live Tolimoli Website တွင်သာ စစ်ဆေးနိုင်ပါသည်။ ဒီမှာ Password မထည့်ပါနှင့်။';
