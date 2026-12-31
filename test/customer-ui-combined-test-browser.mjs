import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev',root=new URL('../public/',import.meta.url);
const headers=await readFile(new URL('_headers',root),'utf8'),rules=headers.split(/\n(?=\/)/g);
const csp=path=>rules.find(r=>r.split('\n')[0]===path)?.match(/  Content-Security-Policy: (.+)/)?.[1];
const source=path=>path==='/customer-ui-test'?'customer-ui-test.html':path==='/customer-ui-test-exit'?'customer-ui-test-exit.html':path==='/customer-ui-test-assets/provider-test'?'customer-ui-test-assets/provider-test.html':path.slice(1);
const type=path=>path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.mp4')?'video/mp4':path.endsWith('.webp')?'image/webp':'text/html';
const browser=await chromium.launch({headless:true,executablePath:process.env.TLM_CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND']});
try{
 for(const [width,height,mobile] of [[390,844,true],[1440,900,false]])await test('combined synthetic customer UI: mobile/desktop '+width,async()=>{
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}),unexpected=[],issues=[];
  try{
   p.setDefaultTimeout(8000);p.on('pageerror',e=>issues.push(e.message));await p.route('**/*',async route=>{
    const q=route.request(),u=new URL(q.url()),file=source(u.pathname);
    if(u.origin!==origin||u.search||q.method()!=='GET'||!/^(customer-ui-test(?:-assets\/[^.][^]*|\.html|-exit\.html)|full-shop-test-assets\/(?:css\/(?:style|luxury-ux|close-controls)\.css|media\/(?:product-[1-8]\.svg|sample\.mp4)|logo\.webp))$/.test(file)||file.includes('..')){unexpected.push(u.href);return route.abort();}
    try{return route.fulfill({status:200,contentType:type(file),headers:csp(u.pathname)?{'Content-Security-Policy':csp(u.pathname)}:{},body:await readFile(new URL(file,root))});}catch{return route.abort();}
   });
   await p.goto(origin+'/customer-ui-test');const card=sku=>p.locator('#productGrid .product-card').filter({hasText:sku});
   await card('QA-CARE-01').waitFor();assert.equal(await p.locator('#productGrid .product-card').count(),8);
   const openProduct=async sku=>{await card(sku).locator('.shop-view').click();await p.locator('#productDetailModal.active').waitFor();};
   const closeDetail=async()=>p.locator('#productDetailModal .modal-close').first().click();
   assert.match(await card('QA-COVER-08').locator('.shop-stock').textContent(),/Stock ရှိ/);assert.doesNotMatch(await card('QA-COVER-08').locator('.shop-stock').textContent(),/5/);
   assert.match(await card('QA-CASE-02').locator('.shop-stock').textContent(),/4/);assert.match(await card('QA-ROUND-05').locator('.shop-stock').textContent(),/ပစ္စည်းကုန်နေပါသည်/);assert.ok(await card('QA-ROUND-05').locator('.tlm-card-cart').isDisabled());
   await openProduct('QA-ROUND-05');assert.ok(await p.locator('#detailAddToCartBtn').isDisabled());await closeDetail();
   await openProduct('QA-CASE-02');const qty=p.locator('#tlmDetailQty');const plus=qty.locator('button').last(),minus=qty.locator('button').first();
   assert.match(await p.locator('#detailColorContainer').textContent(),/Gold.*4/);assert.equal(await p.locator('#detailColorContainer button[aria-pressed=true]').count(),1);await plus.click();await plus.click();await plus.click();assert.ok(await plus.isDisabled());await minus.click();assert.ok(await plus.isEnabled());await p.locator('#detailAddToCartBtn').click();assert.ok(await p.locator('#btnSubmitOrder').isDisabled());assert.match(await p.locator('#cartItemsList').textContent(),/66,000 Ks/);await p.locator('#cartModal .modal-close').first().click();
   await openProduct('QA-CARE-01');const stage=p.locator('#detailMediaContainer'),nav=p.locator('.shop-media-nav');
   await p.waitForFunction(()=>document.querySelector('#detailMediaContainer img')?.naturalWidth>0);const photo=await stage.boundingBox();assert.ok(photo.height<=height*.55);
   await stage.focus();await p.keyboard.press('ArrowRight');assert.match(await nav.locator('.shop-media-count').textContent(),/^2 \/ 3/);assert.equal(await stage.locator('video').count(),0);
   await stage.locator('.shop-video-play').click();await stage.locator('video').waitFor();await p.waitForFunction(()=>document.querySelector('#detailMediaContainer video')?.ended===true);assert.equal(await stage.locator('video').evaluate(v=>v.duration),2);
   await nav.locator('button').last().click();assert.match(await nav.locator('.shop-media-count').textContent(),/^3 \/ 3/);assert.equal(await stage.locator('video').count(),0);
   await stage.locator('.shop-video-play').click();await stage.locator('iframe').waitFor();const link=stage.locator('.shop-video-link'),frame=stage.locator('iframe');assert.match(await frame.getAttribute('src'),/customer-ui-test-assets\/provider-test$/);assert.match(await link.textContent(),/TEST/);const linkBox=await link.boundingBox(),frameBox=await frame.boundingBox();assert.ok(linkBox.y+linkBox.height<=frameBox.y+2);assert.ok(Math.abs((await stage.boundingBox()).height-photo.height)<=2);
   await nav.locator('button').first().click();await nav.locator('button').first().click();assert.equal(await frame.count(),0);await closeDetail();
   const menu=async id=>{await p.locator('[data-tlm-action=menu]').first().click();await p.locator('#'+id).click();};
   const aux=p.locator('#shopAuxModal');await menu('shopMenuDeli');const search=aux.getByRole('searchbox',{name:'Delivery directory search'});await search.fill('TEST Delivery Office');assert.match(await aux.textContent(),/1,500 Ks/);assert.match(await aux.textContent(),/လိပ်စာအစစ် မဟုတ်ပါ/);await search.fill('TEST Unconfirmed Gate');assert.match(await aux.textContent(),/အများသိ လိပ်စာ မထည့်ရသေးပါ/);await aux.locator('.shop-aux-close').click();
   await menu('shopMenuAccount');const login=aux.locator('#shopGoogleLoginButton');await login.click();assert.match(await aux.textContent(),/Popup ဖွင့်ခွင့်ပြု/);
   await aux.getByRole('combobox',{name:'TEST Google outcome'}).selectOption('cancelled');await login.click();assert.match(await aux.textContent(),/ပယ်ဖျက်ထားပါသည်/);await aux.locator('.shop-aux-close').click();
   await p.locator('[data-tlm-action=exit]').first().click();await p.waitForURL(origin+'/customer-ui-test-exit');assert.equal(await p.title(),'Page closed');assert.equal(await p.locator('#productGrid').count(),0);
   assert.deepEqual(unexpected,[]);assert.deepEqual(issues,[]);
  }finally{await p.close();}
 });
}finally{await browser.close();}
