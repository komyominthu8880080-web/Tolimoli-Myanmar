// Device-only installation controls: no account/session/API access or polling.
// Admin auth, data loading, and mutations stay in the existing owner runtime.
const root=document.getElementById('tlmAdminInstall');
const button=document.getElementById('tlmAdminInstallButton');
const help=document.getElementById('tlmAdminInstallHelp');
const status=document.getElementById('tlmAdminInstallStatus');
const standalone=window.matchMedia('(display-mode: standalone)');
const appMode=()=>standalone.matches||navigator.standalone===true;
let deferred=null,busy=false,installed=appMode();
const render=()=>{
 if(!root||!button)return;
 root.hidden=installed||appMode();
 button.disabled=busy;
 button.textContent=deferred?'Admin App ထည့်သွင်းမည်':'App ထည့်သွင်းနည်း';
 if(help)help.textContent=deferred?'App icon ဖြင့် Admin Dashboard ကို တန်းဝင်နိုင်ပါမည်။':'Android Chrome တွင် ⋮ → Install app သို့မဟုတ် Add to Home screen ကို ရွေးပါ။ iPhone Safari တွင် Share → Add to Home Screen ကို ရွေးပါ။';
};
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();deferred=e;render();
});
window.addEventListener('appinstalled',()=>{deferred=null;installed=true;render();});
if(typeof standalone.addEventListener==='function')standalone.addEventListener('change',render);
button?.addEventListener('click',async()=>{
 if(busy||installed||appMode())return;
 if(!deferred){if(status)status.textContent='အပေါ်ရှိ Browser Menu မှ Install app ကို ရွေးပါ။ Browser ပေါ်မူတည်၍ Add to Home screen ဟုလည်း ပြနိုင်ပါသည်။';return;}
 const pending=deferred;deferred=null;busy=true;render();
 try{
  await pending.prompt();
  const result=await pending.userChoice;
  if(result?.outcome==='accepted'){installed=true;if(status)status.textContent='Admin App ထည့်သွင်းပြီးပါပြီ။';}
  else if(status)status.textContent='မထည့်သွင်းသေးပါ။ နောက်မှ ပြန်လုပ်နိုင်ပါသည်။';
 }catch{if(status)status.textContent='Browser Menu မှ Install app / Add to Home screen ကို သုံးပါ။';}
 finally{busy=false;render();}
});
render();
// Scope restricted to /admin/. Registration failure must never interrupt owner
// login, stock work, existing pending operation recovery, or buyer browsing.
if('serviceWorker' in navigator&&/^\/admin\/(?:index\.html)?$/.test(location.pathname)){
 navigator.serviceWorker.register('/admin/sw.js',{scope:'/admin/',updateViaCache:'none'}).catch(()=>{
  if(status&&!appMode())status.textContent='App ထည့်သွင်းမှု မပြည့်စုံသေးပါ။ Browser ဖြင့် Admin ကို ဆက်သုံးနိုင်ပါသည်။';
 });
}
