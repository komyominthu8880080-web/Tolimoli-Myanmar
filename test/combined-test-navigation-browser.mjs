import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2'};
const mw=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../functions/_middleware.js',import.meta.url))).toString('base64'));
const buyer='/independent-shop-test',owner='/feature-admin-test',buyerLinks=['/independent-google-test','/group-chat-test','/lucky-wheel-test','/coupon-ownership-test',owner],ownerLinks=['/independent-shop-admin-test','/group-chat-admin-test','/lucky-wheel-admin-test','/coupon-ownership-admin-test',buyer];
const paths=[buyer,owner,...buyerLinks,...ownerLinks];
await test('existing combined route guards remain closed outside exact TEST origin/scope, all links allowed only on TEST',async()=>{
 for(const path of new Set(paths)){for(const variant of [path,path+'.html']){
 const ok=await mw.onRequest({request:new Request(origin+variant),env,next:()=>new Response('fixture')});assert.equal(ok.status,200);
 for(const url of ['https://www.tolimolimyanmar.com'+variant,origin+variant+'?unsafe=1'])assert.equal((await mw.onRequest({request:new Request(url),env,next:()=>{throw Error('unexpected next')}})).status,404);
 assert.equal((await mw.onRequest({request:new Request(origin+variant),env:{...env,APP_ENV:'production'},next:()=>{throw Error('unexpected next')}})).status,404);
 assert.equal((await mw.onRequest({request:new Request(origin+variant,{method:'POST'}),env,next:()=>{throw Error('unexpected next')}})).status,404);
 }}
});
const headers=await readFile(new URL('../public/_headers',import.meta.url),'utf8');
const cspFor=path=>{let block=headers.split('\n'+path+'\n')[1]??headers;return block.split('\n').find(s=>s.startsWith('  Content-Security-Policy:')).trim().slice('Content-Security-Policy: '.length)};
const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [320,390,1440])await test('combined TEST shopper and owner navigation '+width,async()=>{
 const page=await browser.newPage({viewport:{width,height:780}}),calls=[];
 // Use real HTTP-shaped static documents and middleware, block all external SDK/auth and mutations.
 await page.route('**/*',async route=>{const request=route.request(),u=new URL(request.url());
 if(u.origin!==origin)return route.abort();
 if(u.pathname.startsWith('/api/')){calls.push(u.pathname);return route.fulfill({status:401,contentType:'application/json',body:'{"ok":false}'});}
 const result=await mw.onRequest({request:new Request(u.href),env,next:()=>new Response('TEST')});if(result.status!==200)return route.fulfill({status:result.status,body:'blocked'});
 let path=u.pathname.endsWith('.mjs')||u.pathname.endsWith('.css')?u.pathname:u.pathname+'.html';
 const type=path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':'text/html';
 try{return route.fulfill({status:200,headers:{'Content-Security-Policy':cspFor(u.pathname)},contentType:type,body:await readFile(new URL('../public'+path,import.meta.url))});}catch{return route.abort();}
 });
 try{
 await page.goto(origin+buyer);await page.locator('[data-product="qa-care"]').waitFor();
 assert.equal(await page.locator('#products .card').count(),3);assert.ok(await page.locator('#products').evaluate(e=>e.getBoundingClientRect().top<innerHeight/2));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 let menu=page.locator('.test-menu');assert.equal(await menu.getAttribute('open'),null);await menu.locator('summary').focus();await page.keyboard.press('Enter');await menu.locator('.test-menu-panel').waitFor();
 assert.equal(await menu.locator('a').count(),5);assert.match(await menu.innerText(),/ယခင် TEST Google/);
 assert.equal(await menu.locator('.test-menu-panel').evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth+1),true);
 for(const path of buyerLinks){await page.goto(origin+buyer);await page.locator('.test-menu summary').click();await page.locator('.test-menu-panel a[href="'+path+'"]').click();await page.waitForURL(origin+path);assert.match(await page.title(),/TEST/i);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);}
 for(const path of ownerLinks){await page.goto(origin+owner);await page.locator('a[href="'+path+'"]').first().click();await page.waitForURL(origin+path);assert.match(await page.title(),/TEST/i);}
 for(const path of ['/group-chat-test','/lucky-wheel-test','/coupon-ownership-test','/independent-shop-admin-test','/group-chat-admin-test','/lucky-wheel-admin-test','/coupon-ownership-admin-test']){await page.goto(origin+path);const target=path.includes('admin')?owner:buyer;await page.locator('a[href="'+target+'"]').last().click();await page.waitForURL(origin+target);}
 assert.ok(calls.every(p=>/\/(config|policy|identity|status)$/.test(p)),calls.join(','));
 assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');
 }finally{await page.close()}
})}finally{await browser.close()}
