const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
const TEST_PATHS=new Set(['/youtube-inline-compare-test','/youtube-inline-compare-test.html']);
const isAllowed=location.origin===TEST_ORIGIN&&TEST_PATHS.has(location.pathname)&&!location.search&&!location.hash;
const idPattern=/^[A-Za-z0-9_-]{11}$/;
export function videoId(value){
 const raw=String(value??'').trim();if(idPattern.test(raw))return raw;
 if(raw.length>400||/[<>"'\s]/u.test(raw))return null;
 try{
  const u=new URL(raw),host=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  let y;if(['www.youtube.com','youtube.com','m.youtube.com'].includes(host))y=u.pathname==='/watch'&&u.searchParams.getAll('v').length===1?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];else if(host==='youtu.be')y=u.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1];else if(host==='www.youtube-nocookie.com')y=u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
  return idPattern.test(y??'')?y:null;
 }catch{return null;}
}
const by=id=>document.getElementById(id),player=by('player'),consent=by('consent'),status=by('status');
let pending=null;
function stop(){player.replaceChildren();by('close').hidden=true;consent.hidden=true;pending=null;}
function selection(){const id=videoId(by('video').value);return isAllowed&&by('authorized').checked&&id?{id,auto:by('auto').checked}:null;}
function refresh(){stop();const ok=!!selection();by('private').disabled=!ok;by('standard').disabled=!ok;status.textContent=!isAllowed?'TEST ONLY: wrong origin':ok?'စမ်းသပ်မည့် Player ကို ရွေးပါ။':'Video URL/ID နှင့် စမ်းသပ်ခွင့်အတည်ပြုချက် လိုအပ်ပါသည်။';}
function start(standard,selected){stop();if(!isAllowed||!selected||!idPattern.test(selected.id))return;
 const u=new URL('https://'+(standard?'www.youtube.com':'www.youtube-nocookie.com')+'/embed/'+selected.id);u.searchParams.set('autoplay',selected.auto?'1':'0');if(selected.auto)u.searchParams.set('playsinline','1');u.searchParams.set('origin',TEST_ORIGIN);
 const f=document.createElement('iframe');f.title=standard?'Standard YouTube inline TEST':'Privacy-enhanced YouTube inline TEST';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');f.setAttribute('allow',selected.auto?'fullscreen; encrypted-media; autoplay':'fullscreen; encrypted-media');f.src=u.href;player.append(f);
 by('close').hidden=false;status.textContent=standard?'Standard player ဖွင့်ထားပါသည်။ YouTube ခွင့်ပြုမှ Video စတင်မည်။':'Privacy-enhanced player ဖွင့်ထားပါသည်။ YouTube ခွင့်ပြုမှ Video စတင်မည်။';
}
by('video').addEventListener('input',refresh);by('authorized').addEventListener('change',refresh);by('auto').addEventListener('change',refresh);
by('private').onclick=()=>start(false,selection());
by('standard').onclick=()=>{stop();pending=selection();if(pending){consent.hidden=false;status.textContent='Standard အတည်ပြုချက် စောင့်နေသည်။';}};
by('agree').onclick=()=>{const current=selection();if(!consent.hidden&&pending&&current?.id===pending.id&&current.auto===pending.auto)start(true,pending);};
by('cancel').onclick=refresh;by('close').onclick=refresh;
refresh();
