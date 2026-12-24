const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',PROJECT='tolimoli-shopper-auth-qa24',NUMBER='863659181413',APP='1:'+NUMBER+':web:002acb696520ac33de8d8c',PIN='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc';
const button=document.getElementById('google'),output=document.getElementById('result');
const status=s=>{output.textContent=s;};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let auth=null,sdk=null,app=null,busy=false,epoch=0;
const call=(path,token)=>fetch('/api/independent-google-test/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:'{}',cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(6000)});
async function initialize(){
 if(location.origin!==ORIGIN||location.search)return status('TEST gate မဖွင့်ထားပါ။');
 try{
  const response=await call('config');if(!response.ok)throw Error();const j=await response.json(),c=j?.config;
  if(j.ok!==true||j.testOnly!==true||!c||Object.keys(c).length!==5||c.projectId!==PROJECT||c.projectNumber!==NUMBER||c.authDomain!==PROJECT+'.firebaseapp.com'||c.appId!==APP||!/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey||'')||j.fingerprint!==PIN||
     await sha(JSON.stringify([c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey]))!==PIN)throw Error();
  const base='https://www.gstatic.com/firebasejs/13.5.1/';
  const [a,b]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);sdk=b;
  app=a.initializeApp({apiKey:c.apiKey,projectId:c.projectId,authDomain:c.authDomain,appId:c.appId},'tolimoli-independent-google-auth-test');
  auth=b.initializeAuth(app,{persistence:b.inMemoryPersistence,popupRedirectResolver:b.browserPopupRedirectResolver});
  await auth.authStateReady();if(auth.currentUser)await b.signOut(auth);
  status('TEST အကောင့်ရွေးချယ်ရန် အသင့်ဖြစ်ပါပြီ။');button.disabled=false;
  button.onclick=async()=>{
   if(busy)return;busy=true;button.disabled=true;const e=++epoch;let token=null;
   let message='သီးခြား Google TEST အတည်မပြုနိုင်ပါ။';
   status('သတ်မှတ်ထားသော TEST Google အကောင့် ရွေးပါ။');
   try{
    const provider=new b.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    const r=await b.signInWithPopup(auth,provider);
    if(e!==epoch||r.providerId!=='google.com'||r.user?.emailVerified!==true)throw Error();
    token=await r.user.getIdToken();
    if(e!==epoch||typeof token!=='string'||token.length>12000)throw Error();
    const response=await call('identity',token);token=null;
    const proof=await response.json();
    if(!response.ok||proof?.ok!==true||proof.testOnly!==true||!['providerVerified','separateAuthority','designatedAccountVerified','distinctFirebaseUid','isolatedBusinessUid','noBusinessDataAccess'].every(k=>proof[k]===true))throw Error('test_identity_rejected');
    message='PASS · သီးခြား Google TEST project / သတ်မှတ်အကောင့် / Google provider / အကောင့်အမှတ် ခွဲထားမှု / Business စာရင်းမချိတ်ထားမှု အတည်ပြုပြီးပါပြီ။';
   }catch(err){
    const map={'auth/popup-closed-by-user':'Google popup ပိတ်ထားပါသည်။','auth/popup-blocked':'Popup ဖွင့်ခွင့်ပြုပြီး ပြန်စမ်းပါ။','auth/unauthorized-domain':'TEST domain အတည်မပြုနိုင်သေးပါ။','auth/operation-not-allowed':'Google TEST provider အတည်မပြုနိုင်သေးပါ။','test_identity_rejected':'သတ်မှတ် TEST Google အကောင့် / သီးခြား project ကို အတည်မပြုနိုင်ပါ။'};
    message=map[err?.code||err?.message]??message;
   }finally{
    token=null;try{await b.signOut(auth);if(auth.currentUser)throw Error();}
    catch{message='TEST sign out အတည်မပြုနိုင်ပါ။ စမ်းသပ် tab ကို ပိတ်ပါ။';status(message);return;}
    if(e===epoch){status(message+(message.startsWith('PASS')?'\nTEST sign out အောင်မြင်ပါပြီ။':''));busy=false;button.disabled=false;}
   }
  };
 }catch{status('Google TEST SDK / သီးခြား project config အတည်မပြုနိုင်ပါ။');}
}
window.addEventListener('pagehide',()=>{epoch++;if(auth&&sdk)sdk.signOut(auth).catch(()=>{});});
await initialize();
