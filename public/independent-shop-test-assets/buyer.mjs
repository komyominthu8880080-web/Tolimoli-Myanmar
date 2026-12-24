import {products,questions,productBy,draft,money} from './catalog.mjs';
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev',PROJECT='tolimoli-shopper-auth-qa24',NUMBER='863659181413',APP='1:'+NUMBER+':web:002acb696520ac33de8d8c',PIN='16075af88c0e0279164990003a50743c643a51422c0cb849e8fc255d36c2e8bc';
const by=id=>document.getElementById(id),detail=by('detail'),chat=by('chat');
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let token=null,auth=null,sdk=null,prepared=false,epoch=0,busy=false,sending=false,selection=null,category='All',kind='availability',pending=null,ready=false,enabled=false,readOnly=true;
const call=async (path,body={},candidate=token,config=false)=>{const r=await fetch((config?'/api/independent-google-test/':'/api/independent-shop-test/')+path,{method:'POST',headers:{'Content-Type':'application/json',...(candidate?{Authorization:'Bearer '+candidate}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)});const j=await r.json();if(!r.ok||j.ok!==true)throw Error(j?.code||'test_unconfirmed');return j;};
const set=(id,text)=>{by(id).textContent=text;};
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function renderProducts(){
 const q=by('search').value.toLocaleLowerCase().trim();const items=products.filter(p=>(category==='All'||p.category===category)&&(!q||(p.name+' '+p.sku).toLowerCase().includes(q)));by('products').replaceChildren();set('count',items.length+' TEST');
 for(const p of items){const card=node('button','card');card.type='button';card.dataset.product=p.id;card.setAttribute('aria-label',p.name+' '+p.sku+' '+money(p.price));const art=node('div','art '+(p.shade==='gold'?'gold-shade':p.shade),p.visual);art.setAttribute('aria-hidden','true');card.append(art,node('strong','',p.name),node('span','sku',p.sku),node('span','price',money(p.price)),node('small','fine','အသေးစိတ်ကြည့်ရန် ›'));card.onclick=()=>openDetail(p);by('products').append(card);}
}
for(const c of ['All',...new Set(products.map(p=>p.category))]){const b=node('button','',c==='All'?'အားလုံး':c);b.type='button';b.dataset.category=c;b.setAttribute('aria-pressed',String(c===category));b.onclick=()=>{category=c;for(const x of by('categories').children)x.setAttribute('aria-pressed',String(x.dataset.category===c));renderProducts();};by('categories').append(b);}
by('search').oninput=renderProducts;renderProducts();
for(const [k,v] of Object.entries(questions)){const o=node('option','',v);o.value=k;by('question').append(o);}
function openDetail(p){selection=p;kind='availability';pending=null;const art=by('detailArt');art.className='art detail-art '+(p.shade==='gold'?'gold-shade':p.shade);art.textContent=p.visual;set('detailName',p.name);set('detailSku',p.sku);set('detailPrice',money(p.price));set('detailDesc',p.description);if(!detail.open)detail.showModal();}
function updateDraft(){by('question').value=kind;by('draft').value=draft(selection,kind);if(selection)set('context',selection.name+' · '+selection.sku+' · '+money(selection.price));}
function updateControls(){by('accountBtn').disabled=busy||(!token&&!prepared);by('accountBtn').textContent=token?'TEST အကောင့်ထွက်မည်':'Google TEST ဝင်မည်';by('chatLogin').hidden=Boolean(token);by('chatLogin').disabled=busy||!prepared;by('refresh').disabled=!token||sending;by('send').disabled=!token||!ready||!enabled||readOnly||sending;by('question').disabled=sending;}
function renderMessages(list=[]){by('messages').replaceChildren();if(!list.length){by('messages').append(node('p','fine','TEST စာမရှိသေးပါ။'));return;}for(const m of list){const b=node('div','bubble'+(m.sender==='shopper'?' mine':''));b.append(node('label','',m.sender==='shopper'?'ကိုယ် · TEST':'Owner · TEST'),node('div','',m.text));by('messages').append(b);}by('messages').scrollTop=by('messages').scrollHeight;}
function state(j){ready=j.ready===true;enabled=j.enabled===true;readOnly=j.readOnly===true;set('chatStatus',!ready?'TEST Owner သီးခြား Chat စနစ် စတင်ရန် စောင့်နေပါသည်။ စာမပို့နိုင်သေးပါ။':!enabled?'TEST Chat OFF · စာဟောင်းကြည့်ရန်သာ ရပါသည်။':readOnly?'TEST အကောင့်အတွက် စာပို့ခွင့်မရှိသေးပါ။':'Google TEST အကောင့် အတည်ပြုပြီး · Send နှိပ်မှ စာပို့မည်။');updateControls();}
async function refresh(){if(!token)return;const e=epoch,t=token;try{const j=await call('read',{},t);if(e!==epoch||token!==t)return;state(j);renderMessages(j.messages||[]);}catch{if(e===epoch){ready=false;set('chatStatus','TEST Chat ပြန်စစ်ရန် လိုပါသည်။');updateControls();}}}
function openChat(){if(detail.open)detail.close();updateDraft();renderMessages();if(!chat.open)chat.showModal();if(token)refresh();else set('chatStatus','စာမပို့မီ သတ်မှတ် Google TEST အကောင့် ဝင်ပါ။');updateControls();}
by('detailClose').onclick=()=>detail.close();by('detailChat').onclick=openChat;by('chatClose').onclick=()=>{chat.close();};by('chat').addEventListener('close',()=>{if(busy)epoch++;});
by('question').onchange=()=>{kind=by('question').value;pending=null;updateDraft();};
function logOut(){epoch++;token=null;ready=false;enabled=false;readOnly=true;busy=false;sending=false;pending=null;selection=null;kind='availability';by('draft').value='';by('context').textContent='';renderMessages();if(chat.open)chat.close();set('accountStatus','TEST အကောင့်ထွက်ပြီးပါပြီ။');updateControls();if(auth&&sdk)sdk.signOut(auth).catch(()=>{});}
by('accountBtn').onclick=()=>token?logOut():login();by('chatLogin').onclick=()=>login();
async function prepare(){
 if(location.origin!==ORIGIN||location.search)return set('accountStatus','TEST gate မဖွင့်ထားပါ။');
 try{const j=await call('config',{},null,true),c=j.config;if(j.testOnly!==true||!c||Object.keys(c).length!==5||c.projectId!==PROJECT||c.projectNumber!==NUMBER||c.authDomain!==PROJECT+'.firebaseapp.com'||c.appId!==APP||!/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey||'')||j.fingerprint!==PIN||await sha(JSON.stringify([c.projectId,c.projectNumber,c.authDomain,c.appId,c.apiKey]))!==PIN)throw Error();
  const base='https://www.gstatic.com/firebasejs/13.5.1/';const [a,b]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);sdk=b;const app=a.initializeApp({projectId:c.projectId,authDomain:c.authDomain,appId:c.appId,apiKey:c.apiKey},'independent-shop-test');auth=b.initializeAuth(app,{persistence:b.inMemoryPersistence,popupRedirectResolver:b.browserPopupRedirectResolver});await auth.authStateReady();if(auth.currentUser)await b.signOut(auth);prepared=true;set('accountStatus','သတ်မှတ် TEST Google အကောင့် ဝင်နိုင်ပါသည်။');updateControls();
 }catch{set('accountStatus','သီးခြား Google TEST SDK/config မရရှိသေးပါ။');}
}
async function login(){if(!prepared||busy||token)return;busy=true;const e=++epoch;updateControls();set('accountStatus','သတ်မှတ် TEST Google အကောင့် ရွေးပါ။');let candidate=null,ok=false;
 try{const provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const r=await sdk.signInWithPopup(auth,provider);if(e!==epoch||r.providerId!=='google.com'||r.user?.emailVerified!==true)throw Error();candidate=await r.user.getIdToken();if(typeof candidate!=='string'||candidate.length>12000||e!==epoch)throw Error();
  const id=await call('identity',{},candidate);if(e!==epoch||id.testOnly!==true||id.accountVerified!==true||id.memberLinked!==false)throw Error();ok=true;
 }catch{if(e===epoch){set('accountStatus','TEST Google အကောင့် အတည်မပြုနိုင်ပါ။');if(chat.open)set('chatStatus','အကောင့် အတည်မပြုနိုင်သေးပါ။ စာမပို့ထားပါ။');}}
 finally{
  try{await sdk.signOut(auth);if(auth.currentUser)throw Error();}catch{ok=false;set('accountStatus','TEST sign out အတည်မပြုနိုင်ပါ။ Tab ပိတ်ပါ။');}
  if(e===epoch&&ok){token=candidate;set('accountStatus','Google TEST အကောင့်ဝင်ပြီးပါပြီ · VIP မချိတ်ထားပါ။');if(chat.open)await refresh();}
  candidate=null;busy=false;updateControls();
 }
}
by('refresh').onclick=()=>refresh();
by('send').onclick=async()=>{if(!token||!ready||!enabled||readOnly||sending||!selection)return;const e=epoch,t=token,p=selection.id,k=kind;sending=true;updateControls();
 if(!pending||pending.productId!==p||pending.kind!==k)pending={productId:p,kind:k,op:'MSG-'+crypto.randomUUID().replaceAll('-','')};
 try{const j=await call('send',pending,t);if(e!==epoch||token!==t)return;if(j.sent!==true)throw Error();pending=null;await refresh();if(e===epoch)set('chatStatus','TEST စာ ပို့ပြီးပါပြီ။ အဖြေရှိမရှိ ပြန်စစ်နိုင်ပါသည်။');}
 catch{if(e===epoch){set('chatStatus','TEST စာ ပို့မရသေးပါ။ တူညီသော TEST စာကို ပြန်စမ်းနိုင်ပါသည်။');}}
 finally{sending=false;updateControls();}
};
window.addEventListener('pagehide',logOut);updateControls();await prepare();
