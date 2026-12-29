import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const isWebkit=process.env.TLM_WEBKIT==='1', type=isWebkit?webkit:chromium;
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const browser=await type.launch(isWebkit?{headless:true}:{headless:true,executablePath:process.env.TLM_CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']});
const h=await readFile(new URL('../public/_headers',import.meta.url),'utf8');
const csp=h.split('\n/full-shop-test\n')[1].split('\n').find(x=>x.startsWith('  Content-Security-Policy:')).slice('  Content-Security-Policy: '.length);
try{for(const rejectFirst of [false,true])await test(`${isWebkit?'WebKit iPhone-size':'Chromium Android-size'} video ${rejectFirst?'rejected gesture then retry':'single user gesture, replay and close'}`,async()=>{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:isWebkit?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1':undefined});
 const unexpected=[],errors=[],media=[];
 p.on('pageerror',e=>errors.push(e.message));
 if(rejectFirst)await p.addInitScript(()=>{const original=HTMLMediaElement.prototype.play;let first=true;HTMLMediaElement.prototype.play=function(){if(first){first=false;return Promise.reject(new DOMException('Fixture browser denied initial play','NotAllowedError'));}return original.call(this);};});
 try{
 await p.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==origin||!(u.pathname==='/full-shop-test'||u.pathname.startsWith('/full-shop-test-assets/'))){unexpected.push(u.href);return r.abort();}
 const path=u.pathname==='/full-shop-test'?'full-shop-test.html':u.pathname.slice(1),contentType=path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.mp4')?'video/mp4':path.endsWith('.webp')?'image/webp':'text/html';
 let body=await readFile(new URL('../public/'+path,import.meta.url));const headers=path==='full-shop-test.html'?{'Content-Security-Policy':csp}:{};
 if(path.endsWith('.mp4')){media.push(path);headers['Accept-Ranges']='bytes';const m=q.headers()['range']?.match(/^bytes=(\d+)-(\d*)$/);if(m){const total=body.length,a=Number(m[1]),b=m[2]?Math.min(Number(m[2]),total-1):total-1;headers['Content-Range']=`bytes ${a}-${b}/${total}`;return r.fulfill({status:206,headers,contentType,body:body.subarray(a,b+1)});}}
 return r.fulfill({status:200,headers,contentType,body});});
 await p.goto(origin+'/full-shop-test');await p.locator('#productGrid .product-card').filter({hasText:'QA-CARE-01'}).locator('.shop-view').click();assert.equal(media.length,0,'no prefetch or autoplay');
 await p.locator('#detailGalleryThumbs button[aria-label^=Video]').first().click();const video=p.locator('#detailMediaContainer video');assert.equal(await video.getAttribute('playsinline'),'');assert.equal(await video.getAttribute('webkit-playsinline'),'');assert.ok(await p.locator('.qa-video-fallback').isVisible());
 if(rejectFirst){await p.waitForFunction(()=>document.querySelector('.qa-video-status')?.textContent.includes('ပြန်ဖွင့်ပါ'));assert.ok(await p.locator('.qa-video-control').isEnabled());await p.locator('.qa-video-control').click();}
 await p.waitForFunction(()=>{const v=document.querySelector('#detailMediaContainer video');return v&&v.currentTime>.1},null,{timeout:15000});await p.waitForFunction(()=>document.querySelector('#detailMediaContainer video')?.ended===true,null,{timeout:10000});assert.match(await p.locator('.qa-video-status').textContent(),/ပြီးဆုံး/);
 await p.locator('.qa-video-control').click();await p.waitForFunction(()=>{const v=document.querySelector('#detailMediaContainer video');return v&&v.currentTime>.1&&!v.ended});await p.locator('.qa-video-control').click();assert.equal(await video.evaluate(v=>v.paused),true);
 await p.locator('.qa-video-control').click();await p.locator('#productDetailModal .modal-close').click();await p.waitForFunction(()=>document.querySelector('#detailMediaContainer video')?.paused===true);assert.equal(unexpected.length,0);assert.deepEqual(errors,[]);assert.ok(media.length>=1);console.log('Observed:',await video.evaluate(v=>({duration:v.duration,time:v.currentTime,paused:v.paused,inline:v.playsInline})));
 }catch(e){console.log('Diagnostic:',await p.locator('#detailMediaContainer video').evaluate(v=>({error:v.error?.message,code:v.error?.code,readyState:v.readyState,canPlayMP4:v.canPlayType('video/mp4; codecs="avc1.64001f"'),currentTime:v.currentTime})).catch(()=>null),errors,unexpected);throw e;}finally{await p.close();}
});}finally{await browser.close();}
