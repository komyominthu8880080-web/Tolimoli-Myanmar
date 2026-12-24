
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const button=document.getElementById('google'),result=document.getElementById('result');
const status=s=>{result.textContent=s;};
const config=Object.freeze({apiKey:'AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',projectId:'tolimoli-myanmar-test',authDomain:'tolimoli-myanmar-test.firebaseapp.com',appId:'1:335018722434:web:48aa96dbf87ea83bf0a09b'});
// The authorized test UID hash must be set explicitly from the approved TEST fixture before deployment.
const expectedUidHash='d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c';
const expectedBindingHash='d99f9a2cc7829f2eff2d2f36c5c21a3bb3cea39cfbf80700f3e23b5fa2c6e8b6';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
if(location.origin===origin&&/^[a-f0-9]{64}$/.test(expectedUidHash)){
 try{
  const sdk='https://www.gstatic.com/firebasejs/13.5.1/';
  const [a,b]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]);
  const app=a.initializeApp(config,'tolimoli-qa-google-verification');
  const auth=b.initializeAuth(app,{persistence:b.inMemoryPersistence,popupRedirectResolver:b.browserPopupRedirectResolver});
  await auth.authStateReady();if(auth.currentUser)await b.signOut(auth);
  status('TEST အကောင့်ကို ရွေးချယ်ရန် အသင့်ဖြစ်ပါပြီ။');button.disabled=false;
  button.addEventListener('click',async()=>{
   button.disabled=true;status('Google အကောင့်ရွေးချယ်မှု စောင့်နေပါသည်။');
   let message='TEST အကောင့်ကို အတည်မပြုနိုင်ပါ။';
   try{const provider=new b.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const r=await b.signInWithPopup(auth,provider);
    if(r.providerId==='google.com'&&r.user?.emailVerified===true&&await sha(r.user.uid)===expectedUidHash&&typeof r.user.email==='string'&&await sha(r.user.uid+'\\0'+r.user.email.trim().toLowerCase())===expectedBindingHash){
      message='PASS · Google provider နှင့် သတ်မှတ် TEST account ကို အတည်ပြုပြီးပါပြီ။';
    }else message='ရွေးထားသောအကောင့်သည် အတည်ပြုထားသော TEST account မဟုတ်ပါ။';
   }catch(e){const allowed={'auth/popup-closed-by-user':'Popup ပိတ်ထားပါသည်။','auth/popup-blocked':'Popup ဖွင့်ခွင့်ပြုပြီး ထပ်စမ်းပါ။','auth/account-exists-with-different-credential':'ရှိပြီးသား Test အကောင့်နှင့် provider မတူပါ။ Account မချိတ်သေးပါ။','auth/operation-not-allowed':'TEST Google provider အတည်မပြုနိုင်သေးပါ။','auth/unauthorized-domain':'TEST domain အတည်မပြုနိုင်သေးပါ။'};message=allowed[e?.code]??'Google TEST အကောင့်ဝင်ခြင်း မအောင်မြင်ပါ။';}
   finally{try{await b.signOut(auth);}catch{message='TEST sign out အတည်မပြုနိုင်ပါ။ စမ်းသပ် tab ကို ပိတ်ပါ။';}status(message);button.disabled=false;}
  });
 }catch{status('Google SDK သို့မဟုတ် TEST config မရရှိပါ။');}
}else status('TEST gate မဖွင့်ရသေးပါ။');
