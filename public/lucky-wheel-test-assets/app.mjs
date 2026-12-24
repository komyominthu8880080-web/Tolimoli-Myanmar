const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',role=document.documentElement.dataset.wheelRole;
const $=id=>document.getElementById(id),say=(id,s)=>{$(id).textContent=s;},set=(id,enabled)=>{$(id).disabled=!enabled;};
const config=Object.freeze({apiKey:'AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',projectId:'tolimoli-myanmar-test',authDomain:'tolimoli-myanmar-test.firebaseapp.com',appId:'1:335018722434:web:48aa96dbf87ea83bf0a09b'});
const allowlisted={uidHash:'d48a392884d79589644ac173029daf1c368e204636ba40513cdceb876e52997c',emailUidHash:'d99f9a2cc7829f2eff2d2f36c5c21a3bb3cea39cfbf80700f3e23b5fa2c6e8b6'};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let token=null,auth=null,sdk=null,busy=false,state=null,op=null,sessionEpoch=0;
const messages={qa_wheel_off:'OFF ဖြစ်နေပါသည်။ ယခင် Receipt ကို မှတ်တမ်းတွင် ကြည့်နိုင်ပါသည်။',qa_wheel_configuration_changed:'Setting ပြောင်းလဲသွားပါသည်။ ပြန်စစ်၍ ထပ်ကြိုးစားပါ။',qa_wheel_configure_first:'TEST ကန့်သတ်ချက် အရင်သိမ်းပါ။',qa_wheel_initialize_required:'Admin မှ TEST wheel ပြင်ဆင်မှု စတင်ရန် လိုအပ်ပါသည်။',qa_wheel_test_account_required:'သတ်မှတ် TEST အကောင့်ကို အတည်မပြုနိုင်ပါ။',qa_wheel_demo_cap:'ယနေ့ TEST ကန့်သတ်ချက် ပြည့်ပါပြီ။',qa_wheel_schema_mismatch:'QA schema မကိုက်ညီပါ။ အလိုအလျောက် မပြင်ပါ။',qa_wheel_migration_unconfirmed:'TEST schema စတင်ပြင်ဆင်မှု မအတည်ပြုနိုင်သေးပါ။'};
const friendly=e=>messages[e?.message]??'TEST လုပ်ဆောင်ချက် မအတည်ပြုနိုင်သေးပါ။ ပြန်စစ်ပါ။';
async function request(path,body={},expectedEpoch=sessionEpoch){
 if(!token||origin!==location.origin||expectedEpoch!==sessionEpoch)throw Error('qa_wheel_test_account_required');
 const r=await fetch('/api/lucky-wheel-test/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify(body)});
 const x=await r.json();if(expectedEpoch!==sessionEpoch)throw Error('qa_wheel_test_account_required');
 if(!r.ok||x.ok!==true||x.testOnly!==true||x.simulation!==true)throw Error(x.code??'qa_wheel_unconfirmed');return x;
}
const themeLabel=t=>t==='discount-preview'?'Discount TEST':t==='delivery-preview'?'Deli TEST':'FREE TEST';
const safeGrant=g=>g&&/^QAWHEEL-[a-f0-9]{32}$/.test(g.id)&&/^\d{4}-\d{2}-\d{2}$/.test(g.day)&&g.simulation===true&&g.redeemable===false&&['discount-preview','delivery-preview'].includes(g.theme)&&typeof g.consumedDemoOnly==='boolean';
function renderOwner(s){
 state=s;say('state',!s.initialized?'QA Feature မစတင်ရသေးပါ · OFF':s.enabled?'ON · TEST Wheel ဖွင့်ထားသည်':'OFF · TEST Wheel ပိတ်ထားသည်');
 $('state').className=s.enabled?'state-on':'state-off';
 if(s.configured)$('cap').value=s.maxDemoDaily;
 if(s.initialized)say('state',$('state').textContent+' · Today '+s.todayCount+' · V'+s.version);
 set('migrate',!busy&&!s.initialized);set('configure',!busy&&s.initialized);set('enable',!busy&&s.initialized&&s.configured&&!s.enabled);set('disable',!busy&&s.initialized&&s.enabled);set('refresh',!busy);
}
function renderShopper(s){
 state=s;say('state',s.enabled?'ON · အခမဲ့ TEST လှည့်နိုင်သည်':'OFF · ယခု TEST Wheel ပိတ်ထားပါသည်။');$('state').className=s.enabled?'state-on':'state-off';
 const grant=safeGrant(s.grant)?s.grant:null;
 say('theme',themeLabel(grant?.theme));
 say('receipt',grant?('Receipt '+grant.id+' · '+grant.day+' · '+(grant.consumedDemoOnly?'TEST အသုံးပြုပြီး':'တန်ဖိုးမရှိသော TEST ရလာဒ်')):'ယနေ့ စမ်းသပ် Receipt မရှိသေးပါ။');
 set('draw',!busy&&s.enabled&&!grant);set('consume',!busy&&s.enabled&&grant&&!grant.consumedDemoOnly);set('refresh',!busy);
}
function renderHistory(rows){const el=$('history');el.replaceChildren();for(const g of rows??[]){if(!safeGrant(g))continue;const a=document.createElement('article'),title=document.createElement('p'),text=document.createElement('p');title.textContent=g.day+' · '+themeLabel(g.theme);text.textContent=g.id+' · '+(g.consumedDemoOnly?'TEST အသုံးပြုပြီး':'TEST သာ၊ တန်ဖိုးမရှိ');a.append(title,text);el.append(a);}}
function lockControls(){
 const ids=role==='owner'?['migrate','configure','enable','disable','refresh']:['draw','consume','refresh'];
 for(const id of ids)set(id,false);
}
async function refresh(manual=false){
 if(busy||!token)return false;
 busy=true;lockControls();
 const epoch=sessionEpoch;
 if(manual)say('status','TEST Server အခြေအနေ ပြန်စစ်နေသည်…');
 try{
  const s=await request(role==='owner'?'owner-status':'status',{},epoch);
  const h=role==='shopper'?await request('history',{},epoch):null;
  if(epoch!==sessionEpoch)return false;
  busy=false;
  if(role==='owner')renderOwner(s);else{renderShopper(s);renderHistory(h.rows);}
  if(manual)say('status','TEST Server အခြေအနေ ပြန်စစ်ပြီးပါပြီ။');
  return true;
 }catch(e){
  if(epoch===sessionEpoch&&token){state=null;say('state','TEST အခြေအနေ မအတည်ပြုနိုင်သေးပါ။');say('status',friendly(e));}
  return false;
 }finally{
  if(epoch===sessionEpoch){busy=false;if(token)set('refresh',true);}
 }
}
async function work(fn){
 if(busy||!token)return;busy=true;const epoch=sessionEpoch;lockControls();
 say('status','TEST Server အတည်ပြုချက် စောင့်နေသည်…');
 try{await fn();if(epoch===sessionEpoch)say('status','TEST လုပ်ဆောင်ချက် အတည်ပြုပြီးပါပြီ။');}
 catch(e){if(epoch===sessionEpoch)say('status',friendly(e));}
 finally{if(epoch===sessionEpoch){busy=false;if(token)await refresh();}}
}
function reset(){
 sessionEpoch++;busy=false;token=null;state=null;op=null;$('logout').hidden=true;$(role+'-panel').hidden=true;
 if(role==='shopper'){renderHistory([]);say('receipt','');set('google',!!auth);}else{ $('email').hidden=false;$('password').hidden=false;set('owner-login',true);$('password').value='';}
}
async function logout(){reset();if(auth&&sdk){try{await sdk.signOut(auth);}catch{set('google',false);say('auth-status','Sign out မအတည်ပြုနိုင်ပါ။ TEST tab ကိုပိတ်ပါ။');return;}}say('auth-status','အကောင့်ထွက်ပြီးပါပြီ။');}
async function establish(path,newToken){
 token=newToken;const epoch=++sessionEpoch;
 try{const s=await request(path,{},epoch);if(epoch!==sessionEpoch)return;if(role==='owner')renderOwner(s);else renderShopper(s);$(role+'-panel').hidden=false;$('logout').hidden=false;set(role==='owner'?'owner-login':'google',false);say('auth-status','သတ်မှတ် TEST အကောင့် အတည်ပြုပြီးပါပြီ။');await refresh();}
 catch(e){reset();throw e;}
}
if(location.origin===origin&&['owner','shopper'].includes(role)){
 $('logout').addEventListener('click',logout);$('refresh').addEventListener('click',()=>refresh(true));
 addEventListener('pagehide',()=>{sessionEpoch++;token=null;state=null;op=null;if(role==='owner')$('password').value='';});
 if(role==='owner'){
  set('owner-login',true);
  $('owner-login').addEventListener('click',async()=>{
   set('owner-login',false);let password=$('password').value;const email=$('email').value.trim();$('password').value='';
   try{
    if(!email||!password)throw Error('qa_wheel_test_account_required');
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({email,password,returnSecureToken:true})});
    password='';const x=await r.json();if(!r.ok||typeof x.idToken!=='string')throw Error('qa_wheel_test_account_required');
    await establish('owner-status',x.idToken);$('email').value='';
   }catch(e){password='';reset();say('auth-status',friendly(e));}
  });
  $('migrate').addEventListener('click',()=>work(()=>request('migrate',{})));
  $('configure').addEventListener('click',()=>work(async()=>{const cap=Number($('cap').value);if(!Number.isSafeInteger(cap)||cap<1||cap>500)throw Error('qa_wheel_invalid_config');await request('owner-config',{expectedVersion:state.version,maxDemoDaily:cap});}));
  $('enable').addEventListener('click',()=>work(()=>request('owner-toggle',{expectedVersion:state.version,enabled:true})));
  $('disable').addEventListener('click',()=>work(()=>request('owner-toggle',{expectedVersion:state.version,enabled:false})));
 }else{
  $('draw').addEventListener('click',()=>work(()=>request('draw',{})));
  $('consume').addEventListener('click',()=>work(async()=>{const grant=state?.grant;if(!safeGrant(grant)||grant.consumedDemoOnly)throw Error('qa_wheel_owned_grant_required');if(op?.grant!==grant.id)op={grant:grant.id,id:'QAWOP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')};await request('redeem',{grantId:grant.id,operationId:op.id});}));
  try{
   const url='https://www.gstatic.com/firebasejs/13.5.1/',a=await import(url+'firebase-app.js');sdk=await import(url+'firebase-auth.js');auth=sdk.initializeAuth(a.initializeApp(config,'tolimoli-qa-wheel-shopper'),{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});await auth.authStateReady();if(auth.currentUser)await sdk.signOut(auth);set('google',true);say('auth-status','Google TEST အကောင့် ရွေးချယ်ရန် အသင့်ဖြစ်ပါပြီ။');
   $('google').addEventListener('click',async()=>{
    set('google',false);say('auth-status','Google TEST အကောင့်ရွေးချယ်နေသည်…');
    try{const provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const x=await sdk.signInWithPopup(auth,provider),u=x.user;
     if(x.providerId!=='google.com'||u?.emailVerified!==true||await sha(u.uid)!==allowlisted.uidHash||typeof u.email!=='string'||await sha(u.uid+String.fromCharCode(92,48)+u.email.trim().toLowerCase())!==allowlisted.emailUidHash)throw Error('qa_wheel_test_account_required');
     await establish('status',await u.getIdToken());
    }catch(e){reset();try{await sdk.signOut(auth);}catch{set('google',false);}say('auth-status',friendly(e));}
   });
  }catch{say('auth-status','Google TEST SDK မရရှိပါ။');}
 }
}else{say('auth-status','TEST origin unavailable.');}
