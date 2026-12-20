import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const launcher=load('js/m810-launch.js');
const dashboard=load('js/m810-daily.js');
const origin='https://www.tolimolimyanmar.com', path='/m810-print/';
const ticket='Ab12_abc-de'.repeat(16);
const pinToken='auth_1797775200000_'+'b'.repeat(64);
const order='ORD-20261220-QA01';
const parseAppIntent=intent=>{
  const boundary=intent.lastIndexOf('#Intent;');
  assert.ok(boundary>0);
  return {native:intent.slice(0,boundary).replace(/^intent:/,'https:'),descriptor:intent.slice(boundary)};
};
test('PWA opens only the fixed APK with a non-identifying opaque handoff; fallback does not carry ticket',()=>{
 const link={hidden:true};
 const setup={window:{},document:{getElementById:()=>link},location:{origin,pathname:path,hash:'#'+ticket},navigator:{userAgent:'Android'}};
 vm.runInNewContext(launcher,setup);
 assert.equal(link.hidden,false);
 const p=parseAppIntent(link.href);
 assert.equal(p.native,origin+path+'#'+ticket);
 assert.equal(p.descriptor,'#Intent;scheme=https;package=mm.tolimoli.printtest.adminlivepilot;S.browser_fallback_url='+encodeURIComponent(origin+path)+';end');
 for(const v of ['','z'.repeat(235),ticket+'\n',ticket+';package=evil',ticket+'%23',ticket+'#Intent;end'])
  assert.equal(setup.window.tlmM810AppIntent(v),'');
});
test('Ordinary Chrome retains the verified HTTPS link; installed PWA shows a fixed-package gesture link',async()=>{
 for(const standalone of [false,true]){
  const nodes=Object.fromEntries(['Panel','Prepare','Link','Status'].map(x=>['tlmDailyM810'+x,{removeAttribute(k){delete this[k];}}]));
  const req=[];
  const sandbox={window:{getAdminToken:()=>pinToken,matchMedia:()=>({matches:standalone})},
   location:{origin,pathname:'/'},navigator:{userAgent:'Android'},
   document:{getElementById:id=>nodes[id]},
   fetch:async (u,opts)=>{req.push([u,opts.method]); return Response.json(opts.method==='GET'?{available:true}:{ticket});}
  };
  vm.runInNewContext(launcher,sandbox);
  vm.runInNewContext(dashboard,sandbox);
  sandbox.window.tlmDailyM810Order(order);
  await new Promise(r=>setImmediate(r));
  await nodes.tlmDailyM810Prepare.onclick();
  const url=nodes.tlmDailyM810Link.href;
  assert.equal(standalone?parseAppIntent(url).native:url,origin+path+'#'+ticket);
  assert(!url.includes(pinToken));assert(!url.includes(order));
  assert.deepEqual(req,[['/api/m810-daily','GET'],['/api/m810-daily','POST']]);
 }
});
