const button=document.getElementById('install'),status=document.getElementById('status');
let pending=null;
const installed=()=>{button.hidden=true;status.textContent='TLM Admin TEST သီးခြား App ဖွင့်ထားပါသည်။';};
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)installed();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e;button.hidden=false;status.textContent='TEST Admin App ထည့်သွင်းနိုင်ပါပြီ။';});
button.addEventListener('click',async()=>{if(!pending)return;const e=pending;pending=null;try{await e.prompt();const result=await e.userChoice;if(result.outcome==='accepted')installed();else status.textContent='Chrome menu မှ ထပ်စမ်းနိုင်ပါသည်။';}catch{status.textContent='Chrome menu မှ ထပ်စမ်းနိုင်ပါသည်။';}button.hidden=true;});
window.addEventListener('appinstalled',installed);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/admin-install-test/sw.js',{scope:'/admin-install-test/'}).catch(()=>{});
