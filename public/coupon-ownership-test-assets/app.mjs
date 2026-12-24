const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',role=document.documentElement.dataset.wheelRole;
const $=id=>document.getElementById(id),say=(id,s)=>{$(id).textContent=s;},set=(id,enabled)=>{$(id).disabled=!enabled;};
const ownerConfig=Object.freeze({apiKey:'AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',projectId:'tolimoli-myanmar-test',authDomain:'tolimoli-myanmar-test.firebaseapp.com',appId:'1:335018722434:web:48aa96dbf87ea83bf0a09b'});
const PROJECT='tolimoli-shopper-auth-qa24',NUMBER='863659181413',APP='1:'+NUMBER+':web:002acb696520ac33de8d8c',PIN='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let token=null,auth=null,sdk=null,busy=false,state=null,op=null,sessionEpoch=0,owned=[];
const messages={qa_coupon_off:'OFF ဖြစ်နေပါသည်။ ယခင် Receipt ကို မှတ်တမ်းတွင် ကြည့်နိုင်ပါသည်။',qa_coupon_configuration_changed:'Setting ပြောင်းလဲသွားပါသည်။ ပြန်စစ်၍ ထပ်ကြိုးစားပါ။',qa_coupon_configure_first:'TEST ကန့်သတ်ချက် အရင်သိမ်းပါ။',qa_coupon_initialize_required:'Admin မှ TEST wheel ပြင်ဆင်မှု စတင်ရန် လိုအပ်ပါသည်။',qa_coupon_test_account_required:'သတ်မှတ် TEST အကောင့်ကို အတည်မပြုနိုင်ပါ။',qa_coupon_demo_cap:'ယနေ့ TEST ကန့်သတ်ချက် ပြည့်ပါပြီ။',qa_coupon_schema_mismatch:'QA schema မကိုက်ညီပါ။ အလိုအလျောက် မပြင်ပါ။',qa_coupon_migration_unconfirmed:'TEST schema စတင်ပြင်ဆင်မှု မအတည်ပြုနိုင်သေးပါ။'};
Object.assign(messages,{qa_coupon_ended:'၇ ရက် TEST ကာလ ပြီးဆုံးပါပြီ။',qa_coupon_demo_cap:'ယနေ့ TEST ကန့်သတ်ချက် ပြည့်ပါပြီ၊ သို့မဟုတ် ဖြစ်နိုင်သောအမြင့်ဆုံးဆုအတွက် ဘတ်ဂျက်မလုံလောက်တော့ပါ။',qa_coupon_redemption_rules:'TEST ပစ္စည်းတန်ဖိုး 20,000 Ks အနည်းဆုံး၊ VIP/အခြား Coupon မပါရပါ။',qa_coupon_expired:'TEST Coupon သက်တမ်းကုန်ပါပြီ။',qa_coupon_no_reward:'လျှော့စျေးအတွက် TEST တန်ဖိုးမရှိပါ။'});
Object.assign(messages,{qa_coupon_quote_changed:'နမူနာ စုစုပေါင်း ပြောင်းသွားပါသည်။ ပြန်စစ်ပါ။',qa_coupon_sample_locked:'စမ်းသပ်ကာလ စတင်ထား၍ ဆုအမျိုးအစား ပြောင်း၍မရပါ။',qa_coupon_already_used:'TEST Coupon အသုံးပြုပြီး ဖြစ်ပါသည်။',qa_coupon_operation_reused:'တူညီသော TEST ID ဖြင့် အချက်အလက် မပြောင်းရပါ။',qa_coupon_receipt_unavailable:'ကိုယ်ပိုင် TEST Receipt မဟုတ်ပါ။'});
const friendly=e=>messages[e?.message]??'TEST လုပ်ဆောင်ချက် မအတည်ပြုနိုင်သေးပါ။ ပြန်စစ်ပါ။';
async function request(path,body={},expectedEpoch=sessionEpoch){
 if(!token||origin!==location.origin||expectedEpoch!==sessionEpoch)throw Error('qa_coupon_test_account_required');
 const r=await fetch('/api/coupon-ownership-test/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify(body)});
 const x=await r.json();if(expectedEpoch!==sessionEpoch)throw Error('qa_coupon_test_account_required');
 if(!r.ok||x.ok!==true||x.testOnly!==true||x.simulation!==true)throw Error(x.code??'qa_coupon_unconfirmed');return x;
}
const labels={'none':'ဆုမရ (TEST)','discount-500':'500 Ks Discount TEST','discount-1000':'1,000 Ks Discount TEST','delivery-1500':'Deli 1,500 Ks အထိ TEST'};
const themeLabel=t=>labels[t]??'FREE TEST';
const safeGrant=g=>g&&/^QACOUPON-[a-f0-9]{32}$/.test(g.id)&&/^\d{4}-\d{2}-\d{2}$/.test(g.day)&&g.simulation===true&&g.redeemable===false&&Object.hasOwn(labels,g.theme)&&typeof g.canSimulate==='boolean'&&Number.isSafeInteger(g.simulatedValue)&&Number.isSafeInteger(g.expiresAt);
const date=t=>Number.isSafeInteger(t)?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Yangon',dateStyle:'medium',timeStyle:'short'}).format(new Date(t)):'မစတင်ရသေးပါ';
const money=v=>Number(v??0).toLocaleString('en-US')+' Ks';
function renderOwner(s){
 state=s;say('state',!s.initialized?'QA Feature မစတင်ရသေးပါ · OFF':s.ended?'ကာလပြီးဆုံး · OFF':s.enabled?'ON · TEST Coupon ဖွင့်ထားသည်':'OFF · TEST Coupon ပိတ်ထားသည်');
 $('state').className=s.enabled?'state-on':'state-off';
 if(s.initialized)say('state',$('state').textContent+' · Today '+s.todayCount+'/20 · V'+s.version);
 say('budget','ယနေ့ TEST သတ်မှတ်ထားသော တန်ဖိုး '+money(s.todayReserved)+' / 5,000 Ks · စုစုပေါင်း '+money(s.totalReserved)+' / 35,000 Ks');
 say('period','စတင်: '+date(s.startAt)+' · ပြီးဆုံး: '+date(s.endAt));
 if(s.sampleKind)$('sample-kind').value=s.sampleKind;set('sample-kind',!busy&&s.initialized&&s.startAt===null);say('redeemed','TEST Receipt အသုံးပြုပြီး '+(s.redeemed??0)+' ခု');set('migrate',!busy&&!s.initialized);set('configure',!busy&&s.initialized&&s.startAt===null);set('enable',!busy&&s.initialized&&s.configured&&!s.rawEnabled&&!s.ended);set('disable',!busy&&s.initialized&&s.rawEnabled);set('refresh',!busy);
}
function renderShopper(s){
 state=s;say('state',!s.initialized?'TEST Owner စတင်ပြင်ဆင်ရန် စောင့်ပါ။':s.ended?'၇ ရက် TEST ကာလ ပြီးဆုံးပါပြီ။':!s.enabled?'OFF · ယခု TEST Coupon ပိတ်ထားပါသည်။':!s.capacity?'ယနေ့ TEST ကန့်သတ်ချက် ပြည့်ပါပြီ / အမြင့်ဆုံးဆုအတွက် ဘတ်ဂျက်မလုံလောက်ပါ။':'ON · အခမဲ့ TEST နမူနာ Coupon ရယူနိုင်သည်');$('state').className=s.canDraw?'state-on':'state-off';
 const grant=safeGrant(s.grant)?s.grant:null;
 say('theme',themeLabel(grant?.theme));
 say('receipt',grant?('Receipt '+grant.id+' · '+grant.day+' · '+themeLabel(grant.theme)+' · '+(grant.consumedDemoOnly?'TEST အသုံးပြုပြီး':grant.expired?'သက်တမ်းကုန်':grant.canSimulate?'TEST သက်တမ်း '+date(grant.expiresAt):'တန်ဖိုးမရှိသော TEST ရလာဒ်')):'ယနေ့ စမ်းသပ် Receipt မရှိသေးပါ။');
 set('draw',!busy&&s.canDraw&&!grant);set('consume',false);set('refresh',!busy);
}
function renderHistory(rows){
 const el=$('history');el.replaceChildren();const select=$('grant-picker'),prev=select.value;select.replaceChildren();owned=(rows??[]).filter(safeGrant);
 for(const g of owned){const a=document.createElement('article'),title=document.createElement('p'),desc=document.createElement('p');title.textContent=g.day+' · '+themeLabel(g.theme);desc.textContent=g.id+' · '+(g.consumedDemoOnly?'TEST အသုံးပြုပြီး '+money(g.applied):g.expired?'သက်တမ်းကုန်':g.canSimulate?'TEST သက်တမ်း '+date(g.expiresAt):'TEST သာ၊ တန်ဖိုးမရှိ');a.append(title,desc);el.append(a);if(g.receipt&&/^QAORDER-[a-f0-9]{32}$/.test(g.receipt.orderId)&&g.receipt.financialEffect===false){const rec=document.createElement('p');rec.textContent='TEST Order Receipt '+g.receipt.orderId+' · စုစုပေါင်း '+money(g.receipt.totalSimulated)+' (နမူနာသာ)';a.append(rec);}if(g.canSimulate){const o=document.createElement('option');o.value=g.id;o.textContent=g.day+' · '+themeLabel(g.theme);select.append(o);}}
 if([...select.options].some(o=>o.value===prev))select.value=prev;set('consume',!busy&&!!select.value);showQuote();
}
function samplePayload(){
 if(role!=='shopper')return null;
 const grant=owned.find(g=>g.id===$('grant-picker').value);if(!safeGrant(grant)||!grant.canSimulate)return null;
 const subtotal=$('subtotal').value.trim()?Number($('subtotal').value):NaN,deliveryFee=$('delivery-fee').value.trim()?Number($('delivery-fee').value):NaN,vip=$('vip').checked,otherCoupon=$('other-coupon').checked;
 if(!Number.isSafeInteger(subtotal)||!Number.isSafeInteger(deliveryFee)||subtotal<0||deliveryFee<0||subtotal>100000000||deliveryFee>100000000)return null;
 const applied=grant.theme==='delivery-1500'?Math.min(grant.simulatedValue,deliveryFee):grant.simulatedValue;
 return {grantId:grant.id,subtotal,deliveryFee,vip,otherCoupon,expectedTotal:subtotal+deliveryFee-applied,applied};
}
function showQuote(){
 if(role!=='shopper')return;
 const x=samplePayload();say('quote',x?'TEST လျှော့ငွေ '+money(x.applied)+' · TEST စုစုပေါင်း '+money(x.expectedTotal)+' (အစစ်မဟုတ်ပါ)':'TEST နမူနာ Coupon ရွေးပါ။');
}
function lockControls(){
 const ids=role==='owner'?['migrate','configure','enable','disable','refresh','sample-kind']:['draw','consume','refresh'];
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
 if(role==='shopper'){renderHistory([]);say('receipt','');set('google',!!auth);say('quote','');}else{ $('email').hidden=false;$('password').hidden=false;set('owner-login',true);$('password').value='';}
}
async function logout(){reset();if(auth&&sdk){try{await sdk.signOut(auth);}catch{set('google',false);say('auth-status','Sign out မအတည်ပြုနိုင်ပါ။ TEST tab ကိုပိတ်ပါ။');return;}}say('auth-status','အကောင့်ထွက်ပြီးပါပြီ။');}
async function establish(path,newToken){
 token=newToken;const epoch=++sessionEpoch;
 try{const s=await request(path,{},epoch);if(epoch!==sessionEpoch)return;if(role==='owner')renderOwner(s);else renderShopper(s);$(role+'-panel').hidden=false;$('logout').hidden=false;set(role==='owner'?'owner-login':'google',false);say('auth-status','သတ်မှတ် TEST အကောင့် အတည်ပြုပြီးပါပြီ။');await refresh();}
 catch(e){reset();say('auth-status',friendly(e));throw e;}
}
if(location.origin===origin&&!location.search&&['owner','shopper'].includes(role)){
 $('logout').addEventListener('click',logout);$('refresh').addEventListener('click',()=>refresh(true));
 addEventListener('pagehide',()=>{sessionEpoch++;token=null;state=null;op=null;if(role==='owner')$('password').value='';});
 if(role==='owner'){
  set('owner-login',true);
  $('owner-login').addEventListener('click',async()=>{
   set('owner-login',false);let password=$('password').value;const email=$('email').value.trim();$('password').value='';
   try{
    if(!email||!password)throw Error('qa_coupon_test_account_required');
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(ownerConfig.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({email,password,returnSecureToken:true})});
    password='';const x=await r.json();if(!r.ok||typeof x.idToken!=='string')throw Error('qa_coupon_test_account_required');
    await establish('owner-status',x.idToken);$('email').value='';
   }catch(e){password='';reset();say('auth-status',friendly(e));}
  });
  $('migrate').addEventListener('click',()=>work(()=>request('owner-init',{ack:'TEST COUPON OWNERSHIP ONLY'})));
  $('configure').addEventListener('click',()=>work(async()=>{await request('owner-config',{expectedVersion:state.version,sampleKind:$('sample-kind').value});}));
  $('enable').addEventListener('click',()=>work(()=>request('owner-toggle',{expectedVersion:state.version,enabled:true})));
  $('disable').addEventListener('click',()=>work(()=>request('owner-toggle',{expectedVersion:state.version,enabled:false})));
 }else{
  $('draw').addEventListener('click',()=>work(()=>request('claim',{})));
  $('grant-picker').addEventListener('change',()=>{set('consume',!busy&&!!$('grant-picker').value);showQuote();});for(const id of ['subtotal','delivery-fee','vip','other-coupon'])$(id).addEventListener('input',showQuote);
  $('consume').addEventListener('click',()=>work(async()=>{
   const x=samplePayload();if(!x)throw Error('qa_coupon_redemption_rules');const {applied,...payload}=x;const key=JSON.stringify(payload);
   if(op?.key!==key)op={key,id:'QAORDER-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')};
   const r=await request('checkout',{...payload,orderId:op.id});if(r.receipt?.financialEffect!==false||r.receipt?.orderId!==op.id)throw Error('qa_coupon_unconfirmed');
  }));  try{
   const cfgReq=await fetch('/api/independent-google-test/config',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});const j=await cfgReq.json(),c=j.config;
   if(!cfgReq.ok||j.testOnly!==true||!c||Object.keys(c).length!==5||c.projectId!==PROJECT||c.projectNumber!==NUMBER||c.authDomain!==PROJECT+'.firebaseapp.com'||c.appId!==APP||!/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey||'')||j.fingerprint!==PIN||await sha(JSON.stringify([c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey]))!==PIN)throw Error('qa_coupon_test_account_required');
   const url='https://www.gstatic.com/firebasejs/13.5.1/',a=await import(url+'firebase-app.js');sdk=await import(url+'firebase-auth.js');
   auth=sdk.initializeAuth(a.initializeApp({projectId:c.projectId,authDomain:c.authDomain,appId:c.appId,apiKey:c.apiKey},'independent-coupon-ownership-test'),{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});await auth.authStateReady();if(auth.currentUser)await sdk.signOut(auth);set('google',true);say('auth-status','သီးခြား Google TEST အကောင့် ရွေးချယ်ရန် အသင့်ဖြစ်ပါပြီ။');
   $('google').addEventListener('click',async()=>{
    if(busy||token)return;busy=true;const epoch=++sessionEpoch;set('google',false);say('auth-status','Google TEST အကောင့်ရွေးချယ်နေသည်…');
    let candidate=null;
    try{const provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const x=await sdk.signInWithPopup(auth,provider);
     if(x.providerId!=='google.com'||x.user?.emailVerified!==true||sessionEpoch!==epoch)throw Error('qa_coupon_test_account_required');
     candidate=await x.user.getIdToken();if(typeof candidate!=='string'||candidate.length>12000)throw Error('qa_coupon_test_account_required');
     await sdk.signOut(auth);if(auth.currentUser||sessionEpoch!==epoch)throw Error('qa_coupon_test_account_required');busy=false;await establish('status',candidate);
    }catch(e){if(sessionEpoch===epoch){reset();try{await sdk.signOut(auth);}catch{set('google',false);}say('auth-status',friendly(e));}}
    finally{candidate=null;busy=false;}
   });
  }catch{say('auth-status','Google TEST SDK မရရှိပါ။');}
 }
}else{say('auth-status','TEST origin unavailable.');}
