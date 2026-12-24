const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',CONSENT='community-qa-v1';
const config=Object.freeze({apiKey:'AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ',projectId:'tolimoli-myanmar-test',authDomain:'tolimoli-myanmar-test.firebaseapp.com',appId:'1:335018722434:web:48aa96dbf87ea83bf0a09b'});
const mode=document.body.dataset.mode,$=id=>document.getElementById(id);
let auth,sdk,current=null,epoch=0,busy=false,pending=null,settings=null,confirmCommand=null,pages={};
const show=(id,v)=>{const e=$(id);if(e)e.hidden=!v},disable=(id,v)=>{const e=$(id);if(e)e.disabled=v},status=t=>{$('status').textContent=t},hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join(''),op=()=> 'OP-'+hex(16);
function clearPanels(){for(const id of ['migration','settings','moderator','join','member','token-card','leave-confirm','moderation-confirm'])show(id,false);for(const id of ['invite-result','invite','post'])if($(id))$(id).value='';for(const id of ['feed','mine','queue'])$(id)?.replaceChildren();for(const id of ['feed-more','mine-more','queue-more'])show(id,false);pages={};settings=null;confirmCommand=null}
function retryButtons(){show('retry',!!pending);disable('retry',busy);}
async function req(path,body,e=epoch){
 const user=auth?.currentUser;if(!user||e!==epoch)throw Error('session');const token=await user.getIdToken();if(e!==epoch||auth.currentUser!==user)throw Error('session');
 const r=await fetch('/api/group-chat-test/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});const j=await r.json();
 if(e!==epoch||auth.currentUser!==user)throw Error('session');return j;
}
function disableActions(b){busy=b;for(const id of ['logout','reload','retry','migrate','toggle','issue','submit','join-button','leave','leave-yes','confirm-yes'])if($(id))$(id).disabled=b||id==='migrate'&&!$('migration-consent')?.checked||id==='join-button'&&!$('consent')?.checked;document.querySelectorAll('.dynamic').forEach(x=>x.disabled=b);retryButtons();}
async function logout(message='TEST အကောင့်ထွက်ပြီးပါပြီ။'){
 epoch++;current=null;pending=null;clearPanels();show('logout',false);show('reload',false);show('login',true);retryButtons();try{if(auth?.currentUser)await sdk.signOut(auth)}catch{message='TEST အကောင့်ထွက်ခြင်း အတည်မပြုနိုင်ပါ။ Tab ကိုပိတ်ပါ။'}status(message);
}
const text={pending:'စစ်ဆေးဆဲ',approved:'အတည်ပြုပြီး',rejected:'ငြင်းပယ်',removed:'ဖယ်ရှား'};
function btn(label,handler,danger=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=danger?'dynamic danger':'dynamic';b.disabled=busy;b.addEventListener('click',handler);return b}
function renderRows(el,rows,kind,append){if(!append)el.replaceChildren();if(!rows?.length&&!append){const p=document.createElement('p');p.textContent='စာများ မရှိသေးပါ။';el.append(p);return}
 for(const r of rows){const card=document.createElement('article');card.className='card';card.dataset.post=r.id;const alias=document.createElement('b');alias.textContent=r.alias;const state=document.createElement('small');state.textContent=' · '+(text[r.state]??'');const p=document.createElement('p');p.textContent=r.text;card.append(alias,state,p);
 if(kind==='queue'){const count=document.createElement('small');count.textContent='Report: '+(Number.isInteger(r.reports)?r.reports:0);card.append(count);if(r.state==='pending'){card.append(btn('အတည်ပြု',()=>run({type:'moderate',op:op(),post:r.id,version:r.version,decision:'approved'})),btn('ငြင်းပယ်',()=>askConfirm('စာကို ငြင်းပယ်မည်။',{type:'moderate',op:op(),post:r.id,version:r.version,decision:'rejected'}),true))}if(r.state==='approved')card.append(btn('ဖျောက်/ဖယ်ရှား',()=>askConfirm('စာကို ဖယ်ရှားမည်။',{type:'moderate',op:op(),post:r.id,version:r.version,decision:'removed'}),true));card.append(btn('အဖွဲ့ဝင် Ban',()=>askConfirm('အဖွဲ့ဝင်ကို Ban၍ စာများ ဖယ်ရှားမည်။',{type:'ban',op:op(),post:r.id,version:r.version}),true))}
 if(kind==='feed'&&r.alias!==$('alias').textContent){const sel=document.createElement('select');sel.setAttribute('aria-label','Report အကြောင်းရင်း');for(const [v,l] of [['privacy','ကိုယ်ရေးလုံခြုံမှု'],['abuse','မသင့်လျော်သောစာ'],['other','အခြား']]){const o=document.createElement('option');o.value=v;o.textContent=l;sel.append(o)}card.append(sel,btn('Report',()=>run({type:'report',op:op(),post:r.id,reason:sel.value})))}
 el.append(card);}
}
function askConfirm(message,c){confirmCommand=c;$('confirm-text').textContent=message;show('moderation-confirm',true);$('moderation-confirm').scrollIntoView({block:'nearest'})}
async function list(kind,append=false,e=epoch){const command={type:({queue:'moderation',feed:'feed',mine:'my_posts'})[kind],after:append?pages[kind]??0:0,limit:30};const r=await req('command',command,e);if(!r.ok)throw Error(r.code||'not_available');renderRows($(kind),r.rows,kind,append);pages[kind]=r.next;show(kind+'-more',r.next!==null)}
async function refresh(message=''){
 const e=epoch,before=current;show('migration',false);show('settings',false);show('moderator',false);show('join',false);show('member',false);show('active-chat',false);
 try{const id=await req('identity',{},e);if(!id.ok||id.role!==mode||id.binding!==before?.binding){await logout('ဤ TEST အကောင့်ကို အတည်မပြုနိုင်ပါ။');return}
 if(!id.migrated){if(mode==='owner'){show('migration',true);status(message||'TEST-only setup လိုအပ်ပါသည်။')}else status('TEST Group Chat မဖွင့်ရသေးပါ။');return}
 if(mode==='owner'){const c=await req('command',{type:'config'},e);if(!c.ok)throw Error(c.code);settings=c;show('settings',true);$('gate').textContent=c.enabled===1?'TEST Group Chat ဖွင့်ထားပါသည်။':'TEST Group Chat ပိတ်ထားပါသည်။';$('toggle').textContent=c.enabled===1?'TEST Group Chat ပိတ်မည်':'TEST Group Chat ဖွင့်မည်';if(c.enabled===1){show('moderator',true);await list('queue',false,e)}}
 else{const st=await req('command',{type:'status'},e);if(!st.ok){status('TEST Group Chat မရနိုင်သေးပါ။');return}if(st.banned){status('Group Chat ဝင်ခွင့် မရရှိပါ။');return}if(!st.member){show('join',st.enabled===true);status(message||(st.enabled===true?'TEST ဖိတ်ကြားချက်နှင့် သဘောတူညီချက် လိုပါသည်။':'TEST Group Chat ပိတ်ထားပါသည်။'));return}$('alias').textContent=st.alias;show('member',true);show('leave-confirm',false);if(st.enabled!==true){$('feed').replaceChildren();$('mine').replaceChildren();status(message||'TEST Group Chat ပိတ်ထားပါသည်။ သင် အဖွဲ့မှ ထွက်နိုင်ပါသည်။');return}show('active-chat',true);await Promise.all([list('feed',false,e),list('mine',false,e)])}
 status(message||'TEST အကောင့် အတည်ပြုပြီးပါပြီ။');
 }catch{if(e===epoch)status('TEST လုပ်ဆောင်ချက် မရနိုင်သေးပါ။ ပြန်ကြည့်ပါ။')}
}
async function login(provider,credential){
 if(busy)return;disableActions(true);
 try{if(provider==='google'){const p=new sdk.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await sdk.signInWithPopup(auth,p)}else await sdk.signInWithEmailAndPassword(auth,credential.email,credential.password);
 const id=await req('identity',{});if(!id.ok||id.role!==mode||!/^[a-f0-9]{64}$/.test(id.binding))throw Error('wrong_test_account');
 current={binding:id.binding};show('login',false);show('logout',true);show('reload',true);await refresh();
 }catch{await logout('သတ်မှတ် TEST အကောင့်ကို အတည်မပြုနိုင်ပါ။')}finally{disableActions(false);disable('owner-login',false);disable('google',false)}
}
async function run(command,path='command'){
 if(busy||!current)return;if(pending&&JSON.stringify(pending.body)!==JSON.stringify(command)){status('ယခင် TEST တောင်းဆိုမှုကို အရင်ထပ်စစ်ပါ။');return}
 pending={body:command,path};disableActions(true);try{const r=await req(path,command);if(!r.ok){if(!['community_unconfirmed_retry_same_id','test_unconfirmed','migration_unconfirmed','community_unconfirmed'].includes(r.code))pending=null;status('TEST လုပ်ဆောင်ချက် မအောင်မြင်ပါ။ '+(r.code||''));$('status').scrollIntoView({block:'nearest'});return}
 pending=null;show('moderation-confirm',false);show('leave-confirm',false);let message='TEST လုပ်ဆောင်ချက် ပြီးပါပြီ။';if(command.type==='invite'){show('token-card',true);$('invite-result').value=command.token;message='TEST ဖိတ်ကြားချက် ဖန်တီးပြီးပါပြီ။ ပြင်ပသို့ မပို့ပါ။'}
 if(command.type==='submit'){$('post').value='';message='Admin အတည်ပြုရန် စာပို့ပြီးပါပြီ။'}if(command.type==='join'){$('invite').value='';$('consent').checked=false}if(command.type==='leave'){$('post').value='';$('invite').value='';$('consent').checked=false;$('feed').replaceChildren();$('mine').replaceChildren();message='TEST Group Chat မှ ထွက်ပြီး သင့်စာများ ဖယ်ရှားပြီးပါပြီ။'}await refresh(message);
 }catch{status('Network မပြည့်စုံပါ။ မူလ TEST တောင်းဆိုမှုကို ထပ်စစ်ပါ။')}finally{disableActions(false)}
}
if(ORIGIN!==location.origin||!['owner','shopper'].includes(mode)){status('TEST origin မဟုတ်ပါ။');}
else try{
 if(mode==='shopper'){const base='https://www.gstatic.com/firebasejs/13.5.1/',[a,b]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);sdk=b;auth=b.initializeAuth(a.initializeApp(config,'tolimoli-group-chat-test-'+mode),{persistence:b.inMemoryPersistence,popupRedirectResolver:b.browserPopupRedirectResolver});await auth.authStateReady();if(auth.currentUser)await b.signOut(auth)}
 else{auth={currentUser:null};sdk={signOut:async a=>{a.currentUser=null},signInWithEmailAndPassword:async(a,email,password)=>{const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),cache:'no-store'});const data=await response.json();if(!response.ok||typeof data.idToken!=='string')throw Error('login_failed');const token=data.idToken;a.currentUser={getIdToken:async()=>token};}}}
 status('TEST အကောင့်ဝင်ရန် အသင့်ဖြစ်ပါပြီ။');
 if(mode==='shopper'){$('google').disabled=false;$('google').onclick=()=>login('google');$('consent').onchange=()=>disable('join-button',!$('consent').checked);$('join-button').onclick=()=>{if($('consent').checked)run({type:'join',op:op(),token:$('invite').value.trim(),consent:CONSENT})};$('submit').onclick=()=>run({type:'submit',op:op(),text:$('post').value.trim()});$('leave').onclick=()=>show('leave-confirm',true);$('leave-no').onclick=()=>show('leave-confirm',false);$('leave-yes').onclick=()=>run({type:'leave',op:op()});}
 else{$('owner-login').disabled=false;$('owner-form').onsubmit=e=>{e.preventDefault();const c={email:$('owner-email').value.trim(),password:$('owner-password').value};$('owner-email').value='';$('owner-password').value='';login('password',c)};$('migration-consent').onchange=()=>disable('migrate',!$('migration-consent').checked);$('migrate').onclick=()=>{if($('migration-consent').checked)run({ack:'TEST GROUP CHAT ONLY'},'migrate')};$('toggle').onclick=()=>{if(settings)run({type:'configure',op:op(),enabled:settings.enabled!==1,version:settings.version})};$('issue').onclick=()=>run({type:'invite',op:op(),target:'QA-A',token:hex(32),expires:Date.now()+3600000});$('clear-token').onclick=()=>{$('invite-result').value='';show('token-card',false)};$('confirm-yes').onclick=()=>{if(confirmCommand)run(confirmCommand)};$('confirm-no').onclick=()=>{confirmCommand=null;show('moderation-confirm',false)}}
 $('logout').onclick=()=>logout();$('reload').onclick=()=>refresh();$('retry').onclick=()=>{if(pending)run(pending.body,pending.path)};
 for(const kind of ['feed','mine','queue'])if($(kind+'-more'))$(kind+'-more').onclick=async()=>{try{await list(kind,true)}catch{status('TEST စာရင်း မရနိုင်သေးပါ။')}};
}catch{status('TEST Google/Firebase SDK မရနိုင်သေးပါ။')}
