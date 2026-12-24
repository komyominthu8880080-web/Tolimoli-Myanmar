// Browser memory-only TEST owner auth. No auto-run or token persistence.
const apiKey="AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ";
const $=id=>document.getElementById(id),show=(id,on)=>{$(id).hidden=!on};
let token=null,busy=false,phase=null,epoch=0;const status=s=>{$('status').textContent=s;};
const endpoint='/api/group-migration-test/';
function controls(){show('login',!token);show('panel',!!token);$('owner-login').disabled=busy;$('refresh').disabled=busy;$('logout').disabled=false;$('ack').disabled=busy||!['empty','ready','rollback_verified'].includes(phase);$('run').disabled=busy||!token||!$('ack').checked||!['empty','ready','rollback_verified'].includes(phase);}
function clear(){epoch++;token=null;busy=false;phase=null;$('owner-email').value='';$('owner-password').value='';$('ack').checked=false;$('checks').replaceChildren();$('fingerprint').textContent='';controls();status('TEST Owner အကောင့်ထွက်ပြီးပါပြီ။');}
async function request(path,body,e){
 const t=token;if(!t||e!==epoch)throw Error('identity_changed');
 const r=await fetch(endpoint+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000)});
 const j=await r.json();if(e!==epoch||token!==t)throw Error('identity_changed');if(!r.ok||j?.ok!==true||j.testOnly!==true)throw Error(j?.code||'qa_rehearsal_unconfirmed');return j;
}
const states={empty:'သီးသန့် TEST DB အသစ် · မစမ်းရသေးပါ။',ready:'နမူနာစာရင်း အတည်ပြုပြီး၊ rollback စမ်းသပ်ရန် အသင့်။',rollback_verified:'Atomic Rollback အောင်မြင်။ Exact migration အဆင့် ကျန်ပါသည်။',complete:'TEST Migration အားလုံး အောင်မြင်ပါပြီ။ Group Chat OFF ဖြစ်နေပါသည်။'};
function render(j){
 phase=j.phase;$('phase').textContent=states[phase]||'အခြေအနေ မသိရသေးပါ။';$('checks').replaceChildren();
 for(const [key,label] of [['fixturePreserved','နမူနာ အော်ဒါ/Stock/Wallet/Private Chat မပြောင်း'],['faultRollbackVerified','အလယ်တွင် ယူဆထားသော error → SQL အားလုံး rollback'],['exactMigrationVerified','Exact production-shaped additive migration နှင့် readback'],['duplicateRefused','ထပ်မံ migration လုပ်ခြင်း ငြင်းပယ်'],['defaultOff','Group Chat Default OFF'],['checkoutBlocked','Checkout OFF အတိုင်း တည်ရှိ']]){const li=document.createElement('li');li.textContent=(j[key]===true?'PASS · ':'စစ်ဆေးရန် · ')+label;$('checks').append(li);}
 $('fingerprint').textContent='Reviewed candidate: '+j.sourceCommit.slice(0,12)+' · Plan: '+j.planFingerprint.slice(0,16);if(phase==='complete')$('ack').checked=false;
}
async function refresh(){if(busy||!token)return;const e=epoch;busy=true;controls();status('TEST D1 အခြေအနေ စစ်ဆေးနေပါသည်။');try{render(await request('status',{},e));status('TEST Owner အတည်ပြုပြီးပါပြီ။');}catch(err){if(e===epoch){phase=null;status('စစ်ဆေးမှု အတည်မပြုနိုင်သေးပါ။ ထပ်စစ်ပါ။');if(err.message==='test_owner_required')clear();}}finally{if(e===epoch){busy=false;controls();}}}
$('owner-form').onsubmit=async e=>{e.preventDefault();if(busy||token)return;const epochNow=++epoch,email=$('owner-email').value.trim(),password=$('owner-password').value;$('owner-email').value='';$('owner-password').value='';busy=true;controls();status('TEST Owner အကောင့် အတည်ပြုနေပါသည်။');
 try{const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});const j=await r.json();if(epochNow!==epoch||!r.ok||typeof j.idToken!=='string')throw Error('login_unconfirmed');token=j.idToken;render(await request('status',{},epochNow));status('TEST Owner အတည်ပြုပြီးပါပြီ။');}catch{if(epochNow===epoch){token=null;phase=null;status('သတ်မှတ် TEST Owner အကောင့် အတည်မပြုနိုင်သေးပါ။');}}finally{if(epochNow===epoch){busy=false;controls();}}};
$('refresh').onclick=refresh;$('logout').onclick=clear;$('ack').onchange=controls;
$('run').onclick=async()=>{if(busy||!token||!$('ack').checked||!['empty','ready','rollback_verified'].includes(phase))return;const e=epoch;busy=true;controls();status('TEST D1 အတွင်း atomic rollback နှင့် exact migration စမ်းနေပါသည်။ ခဏစောင့်ပါ။');
 try{const j=await request('rehearse',{ack:'TEST ONLY GROUP MIGRATION REHEARSAL'},e);render(j);status(j.phase==='complete'?'TEST အဆင့်အားလုံး အတည်ပြုပြီးပါပြီ။ Live မပြောင်းပါ။':'TEST အခြေအနေ ပြန်စစ်ပါ။');}catch{if(e===epoch){phase=null;status('စမ်းသပ်မှု အတည်မပြုနိုင်သေးပါ။ အခြေအနေ ပြန်စစ်မည်ကို နှိပ်ပါ။ အလိုအလျောက် ထပ်မစမ်းပါ။');}}finally{if(e===epoch){busy=false;controls();}}};
controls();
