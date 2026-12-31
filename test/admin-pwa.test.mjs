import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {onRequest} from '../functions/_middleware.js';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE,sealedReleaseSQL} from '../server/business/release-gate.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url));
const paths=['/admin/manifest.webmanifest','/admin/install.mjs','/admin/sw.js','/admin/icon-192.png','/admin/icon-512.png','/admin/icon-maskable-512.png'];
test('Admin PWA manifest distinct identity/scope/icon, real route entry and no change to buyer manifest',async()=>{
 const m=JSON.parse(await read('admin/manifest.webmanifest')),buyer=JSON.parse(await read('manifest.json')),html=String(await read('admin/index.html')),shop=String(await read('index.html'));
 assert.equal(m.id,'/admin/');assert.equal(m.start_url,'/admin/');assert.equal(m.scope,'/admin/');assert.equal(m.display,'standalone');assert.notEqual(m.id,buyer.id);assert.notEqual(m.name,buyer.name);
 assert.match(html,/rel="manifest" href="\/admin\/manifest.webmanifest"/);assert.match(html,/src="\/admin\/install.mjs"/);assert.doesNotMatch(shop,/\/admin\/manifest\.webmanifest|\/admin\/install\.mjs/);
 for(const icon of m.icons){const b=await read(icon.src.slice(1));assert.equal(b.subarray(1,4).toString(),'PNG');const [w,h]=icon.sizes.split('x').map(Number);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);assert.notEqual(icon.src,buyer.icons[0].src);}
 assert.equal(new Set(m.icons.map(x=>x.purpose)).size,2);
});
test('Admin PWA assets exactly allowed on production only, no new API or preview access; gate kept',async()=>{
 let next=0;const db={prepare(q){assert.equal(q,sealedReleaseSQL);return {bind(){return {first:async()=>({ready:1})}}}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_UI_READY:'1',TLM_BUSINESS_DB:db};
 const call=(origin,path,override=env,method='GET')=>onRequest({request:new Request(origin+path,{method}),env:override,next(){next++;return new Response('fixture');}});
 for(const path of paths){assert.equal((await call(BUSINESS_ORIGIN,path)).status,200);assert.equal((await call('https://qa.example.test',path)).status,404);assert.equal((await call('https://tolimolimyanmar.com',path)).status,308);assert.equal((await call(BUSINESS_ORIGIN,path+'?x=1')).status,404);assert.equal((await call(BUSINESS_ORIGIN,path,env,'POST')).status,404);}
 assert.equal(next,paths.length);for(const p of ['/admin/other.js','/sw.js','/admin-manifest.json','/test/admin-pwa.test.mjs'])assert.equal((await call(BUSINESS_ORIGIN,p)).status,404);
 assert.notEqual((await call(BUSINESS_ORIGIN,paths[0],{...env,BUSINESS_UI_READY:'0'})).status,200);
});
test('Admin worker never intercepts or saves authenticated requests; only offline navigation shell; online 503 kept',async()=>{
 const text=String(await read('admin/sw.js')),listeners=new Map();let fetches=0,fail=false;
 const self={location:{origin:BUSINESS_ORIGIN},addEventListener:(x,f)=>listeners.set(x,f),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 vm.runInNewContext(text,{self,URL,Response,fetch:async(req,opts)=>{assert.equal(opts.cache,'no-store');fetches++;if(fail)throw Error('offline');return new Response('server refusal',{status:503});}});
 assert.doesNotMatch(text,/caches\.|indexedDB|localStorage|sync'|setInterval/);
 const dispatch=(method,mode,path)=>{let response;listeners.get('fetch')({request:{url:BUSINESS_ORIGIN+path,method,mode},respondWith:r=>response=r});return response;};
 assert.equal(dispatch('POST','cors','/api/business/admin'),undefined);assert.equal(dispatch('GET','cors','/api/business/receipt'),undefined);assert.equal(dispatch('GET','navigate','/'),undefined);assert.equal(dispatch('GET','navigate','/admin/?x=1'),undefined);assert.equal(fetches,0);
 assert.equal(await (await dispatch('GET','navigate','/admin/')).text(),'server refusal');
 fail=true;const r=await dispatch('GET','navigate','/admin/');assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');assert.match(await r.text(),/Offline မှာ မပြင်နိုင်ပါ/);assert.equal(fetches,2);
});
test('real Chromium Android-size entry: manifest, scoped service worker, install controls, offline and reconnect (local server only)',{timeout:90000},async t=>{
 const {chromium,devices}=createRequire(import.meta.url)('playwright');
 const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method!=='GET'||url.pathname.startsWith('/api/')){res.writeHead(403).end('fixture only');return;}
  const file=url.pathname==='/admin/'?'admin/index.html':url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!/^(?:admin\/|original\/|client\/|index\.html$)/.test(file)||file.includes('..')){res.writeHead(404).end();return;}
  try{const content=await read(file);let contentType=file.endsWith('.webmanifest')?'application/manifest+json':file.endsWith('.html')?'text/html; charset=utf-8':/\.(?:js|mjs)$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':'image/png';res.writeHead(200,{'Content-Type':contentType,'Cache-Control':'no-store','Content-Security-Policy':csp});res.end(content);}catch{res.writeHead(404).end();}
 });
 await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const context=await browser.newContext({...devices['Pixel 7']});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();page.setDefaultTimeout(12000);
 // Avoid local fixture auth origin mismatches by blocking only the business
 // runtime in this installability test. Its exact owner flow is tested separately.
 await page.route('**/original/admin-runtime.mjs',route=>route.fulfill({status:200,contentType:'text/javascript',body:''}));
 await page.goto(origin+'/admin/');
 await page.locator('#tlmAdminInstall').waitFor({state:'visible'});assert.equal(await page.locator('#tlmAdminInstallButton').isVisible(),true);
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 assert.equal(await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();return reg.scope;}),origin+'/admin/');
 assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
 const cdp=await context.newCDPSession(page);
 const manifest=await cdp.send('Page.getAppManifest');assert.equal(manifest.errors.length,0,JSON.stringify(manifest.errors));assert.match(manifest.url,/\/admin\/manifest.webmanifest$/);
 // Android Chrome's native prompt is not surfaced by headless runtime. Verify
 // the real event handler's prompt/cancel path via a synthetic deferred event.
 await page.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__prompted=true};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)});
 await page.getByRole('button',{name:'Admin App ထည့်သွင်းမည်',exact:true}).click();await page.waitForFunction(()=>window.__prompted===true);await page.getByRole('status').filter({hasText:'မထည့်သွင်းသေးပါ'}).waitFor();
 const shop=await context.newPage();await shop.goto(origin+'/');assert.equal(await shop.evaluate(()=>navigator.serviceWorker.controller===null),true);await shop.close();
 await context.setOffline(true);await page.goto(origin+'/admin/');assert.match(await page.locator('body').innerText(),/Offline မှာ မပြင်နိုင်ပါ/);assert.equal(await page.locator('input[type=password]').count(),0);
 await context.setOffline(false);await page.getByRole('link',{name:'ပြန်ဖွင့်မည်'}).click();await page.locator('#tlmAdminInstall').waitFor({state:'visible'});assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));assert.equal(await page.locator('#tlmAdminInstall').isHidden(),true);
 await context.close();
});

test('independent Admin origin has distinct manifest identity and cannot be captured by installed customer root scope',async()=>{
 const {ADMIN_ORIGIN,SHOP_ORIGIN,isAdminOrigin}=await import('../client/admin-origin.mjs');
 const admin=JSON.parse(await read('admin/manifest.webmanifest')),customer=JSON.parse(await read('manifest.json'));
 const identity=(o,m)=>new URL(m.id,o).href,scope=(o,m)=>new URL(m.scope,o),launch=(o,m)=>new URL(m.start_url,o);
 const contains=(s,l)=>s.origin===l.origin&&l.pathname.startsWith(s.pathname);
 assert.notEqual(identity(ADMIN_ORIGIN,admin),identity(SHOP_ORIGIN,customer));
 assert.equal(contains(scope(SHOP_ORIGIN,customer),launch(ADMIN_ORIGIN,admin)),false);
 assert.equal(contains(scope(ADMIN_ORIGIN,admin),launch(SHOP_ORIGIN,customer)),false);
 assert.equal(contains(scope(SHOP_ORIGIN,customer),launch(SHOP_ORIGIN,admin)),true,'reproduce old nested scope');
 assert.equal(contains(scope(ADMIN_ORIGIN,admin),launch(ADMIN_ORIGIN,admin)),true);
 for(const icon of admin.icons)assert.equal(new URL(icon.src,ADMIN_ORIGIN).origin,ADMIN_ORIGIN);
 assert.equal(isAdminOrigin('https://admin.tolimolimyanmar.com.evil.invalid'),false);
 const nodes=Object.fromEntries(['tlmAdminInstall','tlmAdminInstallButton','tlmAdminInstallHelp','tlmAdminInstallStatus'].map(x=>[x,{addEventListener(name,fn){this[name]=fn;}}]));
 const listeners=new Map(),calls=[];let prompted=0;
 const target={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener:(k,v)=>listeners.set(k,v)};
 vm.runInNewContext(String(await read('admin/install.mjs')),{window:target,document:{getElementById:k=>nodes[k]},location:{origin:ADMIN_ORIGIN,pathname:'/admin/'},navigator:{serviceWorker:{register:async(script,options)=>{calls.push({script,scope:options.scope});}}}});
 assert.equal(nodes.tlmAdminInstall.hidden,false);assert.deepEqual(calls,[{script:'/admin/sw.js',scope:'/admin/'}].map(x=>JSON.parse(JSON.stringify(x))));
 const prompt={preventDefault(){},prompt:async()=>{prompted++;},userChoice:Promise.resolve({outcome:'accepted'})};
 listeners.get('beforeinstallprompt')(prompt);await nodes.tlmAdminInstallButton.click();
 assert.equal(prompted,1);assert.equal(nodes.tlmAdminInstall.hidden,true);
});
