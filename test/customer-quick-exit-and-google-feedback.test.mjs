import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const quickExitSource=source.slice(source.indexOf('function installQuickExit('),source.indexOf('installQuickExit(document,location);'));
test('quick exit installed before any async config; not a reload of storefront',()=>{
 assert.ok(source.indexOf('installQuickExit(document,location);')<source.indexOf('const googleConfigLoading=approvedGoogleConfig()'));
 assert.match(html,/<button[^>]+aria-label="Quick Exit"[^>]+data-tlm-action="exit"/);
 assert.doesNotMatch(source,/a==='exit'[^\n]+location\.replace\('\/'\)/);
});
function fixture(){
 const calls=[];
 let handler;
 const doc={body:{style:{setProperty:(...v)=>calls.push(['hide',...v])},replaceChildren:()=>calls.push(['clear'])},
  addEventListener:(kind,fn,capture)=>{assert.equal(kind,'click');assert.equal(capture,true);handler=fn;},
  querySelectorAll:s=>s==='video,audio'?[{pause:()=>calls.push(['pause'])},{pause(){throw Error('stale media');}}]:[{remove:()=>calls.push(['remove-frame'])}],
  set title(v){calls.push(['title',v])}
 };
 const loc={replace:href=>calls.push(['navigate',href])};
 const install=vm.runInNewContext(quickExitSource+';installQuickExit');install(doc,loc);
 const simulate=(action)=>handler({target:{closest:s=>{assert.equal(s,'[data-tlm-action="exit"]');return action==='exit'?{}:null}},preventDefault:()=>calls.push(['prevent']),stopImmediatePropagation:()=>calls.push(['stop'])});
 return {calls,simulate};
}
test('other controls are untouched; emergency hides, stops and clears before fixed neutral destination',()=>{
 const f=fixture();f.simulate('privacy');f.simulate('menu');assert.deepEqual(f.calls,[]);
 f.simulate('exit');
 assert.deepEqual(f.calls,[['prevent'],['stop'],['hide','visibility','hidden','important'],['pause'],['remove-frame'],['title','Page closed'],['clear'],['navigate','https://www.google.com/']]);
});
test('double click never performs another navigation',()=>{
 const f=fixture();f.simulate('exit');f.simulate('exit');
 assert.equal(f.calls.filter(v=>v[0]==='navigate').length,1);
});
const googleSource=source.slice(source.indexOf(" if(googleConfig&&mode!=='reset'){"),source.indexOf('\n };\n // Only append to the same still-open form'));
async function googleFixture({retryFails=false,enabled=true,mode='login'}={}){
 const elements=[];let prepared=0,popup=0;let shouldFail=retryFails;
 const ctx=vm.createContext({googleConfig:enabled?{}:null,mode,googleReady:null,root:{contains:()=>true},aux:{classList:{contains:()=>true}},
   add:(_,tag,label)=>{const e={textContent:label,setAttribute(k,v){this[k]=v}};elements.push(e);return e},
   button:(_,label,fn)=>{const e={textContent:label,onclick:fn,isConnected:true};elements.push(e);return e},
   prepareGoogleBuyer:async()=>{prepared++;if(shouldFail){shouldFail=false;throw Error('SDK');}ctx.googleReady={};},
   busy:false,pass:null,confirmation:null,chatInput:{value:''},
   signInGoogleBuyer:async()=>{popup++;return {ok:false,reason:'blocked'};},fromChat:false});
 vm.runInContext(googleSource,ctx);
 await Promise.resolve();await Promise.resolve();
 const b=elements.find(e=>e.id==='shopGoogleLoginButton'),status=elements.find(e=>e.role==='status');
 return {elements,b,status,prepared:()=>prepared,popup:()=>popup};
}
test('shop Google account is separate from YouTube, successful preparation opens only on user click',async()=>{
 const f=await googleFixture();
 assert.ok(f.elements[0].textContent.includes('YouTube Video Sign in'));assert.equal(f.b.disabled,false);
 assert.equal(f.prepared(),1);assert.equal(f.popup(),0);
 await f.b.onclick();assert.equal(f.popup(),1);assert.match(f.status.textContent,/Popup/);
});
test('SDK failure gives visible retry; retry readiness does not invoke popup until subsequent click',async()=>{
 const f=await googleFixture({retryFails:true});assert.equal(f.b.disabled,false);assert.match(f.b.textContent,/ပြန်ပြင်ဆင်/);
 await f.b.onclick();assert.equal(f.prepared(),2);assert.equal(f.popup(),0);assert.match(f.status.textContent,/အဆင်သင့်/);
 await f.b.onclick();assert.equal(f.popup(),1);
});
test('disabled configuration and password reset never expose Google login',async()=>{
 for(const opts of [{enabled:false},{mode:'reset'}]){const f=await googleFixture(opts);assert.equal(f.b,undefined);assert.equal(f.prepared(),0);}
});

test('pagehide after emergency body removal clears auth, receipt and draft state without DOM errors',()=>{
 const callback=source.slice(source.indexOf("window.addEventListener('pagehide',"),source.indexOf('\nrenderMember();',source.indexOf("window.addEventListener('pagehide',")));
 for(const removed of [false,true]){
  const calls=[];let fn;
  const ctx=vm.createContext({window:{addEventListener(k,cb){assert.equal(k,'pagehide');fn=cb;}},shopCommunity:{clear:()=>calls.push('community')},receipt:{clear:()=>calls.push('receipt')},
   memberEpoch:3,memberToken:'SYNTHETIC',memberProvider:'google.com',member:{synthetic:true},couponCode:'QA',pointsUsed:2,quote:{total:1},generation:9,
   by:id=>{assert.equal(id,'cartModal');return removed?null:{};},
   clearBenefits:()=>{if(removed)throw Error('missing DOM');calls.push('benefits');ctx.couponCode=null;ctx.pointsUsed=0;ctx.quote=null;ctx.generation++;},
   renderMember:()=>{if(removed)throw Error('missing DOM');calls.push('render');}});
  vm.runInContext(callback,ctx);assert.doesNotThrow(()=>fn());assert.equal(ctx.memberEpoch,4);assert.equal(ctx.memberToken,null);assert.equal(ctx.memberProvider,null);assert.equal(ctx.member,null);
  assert.equal(ctx.couponCode,null);assert.equal(ctx.pointsUsed,0);assert.equal(ctx.quote,null);assert.equal(ctx.generation,10);assert.deepEqual(calls,removed?['community','receipt']:['community','receipt','benefits','render']);
 }
});
