import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),root=new URL('../',import.meta.url),origin='https://www.tolimolimyanmar.com';
const fixtures=[
 ...[0,1,4,5,6].map(stock=>({id:'QA-'+stock,sku:'SKU-'+stock,name:'Synthetic Item '+stock,price:1000,stock,colorVariants:[],colors:[],category:'Synthetic',images:['/original/logo.webp']})),
 {id:'QA-109',sku:'SKU-109',name:'Single color',price:1000,stock:109,colorVariants:[{color:'Pink',qty:109}],colors:['Pink'],category:'Synthetic',images:['/original/logo.webp']},
 {id:'QA-multi',sku:'SKU-multi',name:'Multi color',price:1000,stock:10,colorVariants:[{color:'Gold',qty:4},{color:'White',qty:6},{color:'Red',qty:0}],colors:['Gold','White','Red'],category:'Synthetic',images:['/original/logo.webp']}
];
const policy={companies:[],stations:[],stock:{minOrderAmount:0,stockOutMode:'hide'},categories:['Synthetic'],payments:{},articles:[],banners:{}};
const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [390,1440])for(const enabled of [true,false])await test('buyer stock controls '+width+' checkout '+enabled,async()=>{
  const page=await browser.newPage({viewport:{width,height:850}}),issues=[],external=[],requests=[];
  try{
   page.on('pageerror',e=>issues.push(e.message));
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());if(u.origin!==origin){external.push(u.origin);return route.abort();}
    if(u.pathname.startsWith('/api/business/')){
     const path=u.pathname.split('/').at(-1);requests.push(path);
     let status=200,data={ok:true};
     if(path==='policy'){if(enabled)data.policy=policy;else{status=503;data={ok:false,code:'physical_recount_required'};}}
     else if(['catalog','browse'].includes(path)){assert.equal(path,enabled?'catalog':'browse');data.products=fixtures;data.next=null;}
     else if(path==='news')data.news={banners:{},articles:[]};
     else{status=503;data={ok:false,code:'fixture_blocked'};}
     return route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
    }
    const path=u.pathname==='/'?'index.html':u.pathname.slice(1);
    if(path.includes('..'))return route.abort();
    try{return route.fulfill({status:200,contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'image/webp',body:await readFile(new URL(path,root))});}catch{return route.abort();}
   });
   await page.goto(origin+'/');await page.locator('#productGrid .product-card').first().waitFor();
   const card=sku=>page.locator('#productGrid .product-card').filter({has:page.locator('.shop-sku',{hasText:new RegExp('^'+sku+'$')})});
   for(const stock of [0,1,4,5,6]){
    const c=card('SKU-'+stock);assert.equal(await c.count(),1);const statusText=await c.locator('.shop-stock').textContent();
    if(enabled){assert.equal(await c.locator('.shop-stock').evaluate(el=>el.classList.contains(stock===0?'empty':stock<5?'low':'available')),true);assert.equal(statusText.includes(String(stock)),stock>0&&stock<5);}
    else assert.match(statusText,/စာရင်းစစ်ဆဲ/);
    assert.equal(await c.locator('.tlm-card-cart').isDisabled(),!enabled||stock===0);
   }
   assert.equal(await card('SKU-0').evaluate(el=>Number(getComputedStyle(el).opacity)<1),true);
   const open=async sku=>{await card(sku).locator('.shop-view').click();await page.locator('#productDetailModal.active').waitFor();};
   const close=async()=>page.locator('#productDetailModal .modal-close').first().click();
   const plus=page.locator('#tlmDetailQty button').last(),minus=page.locator('#tlmDetailQty button').first(),buy=page.locator('#detailAddToCartBtn'),num=page.locator('#tlmDetailQty span').last();
   await open('SKU-0');assert.equal(await buy.isDisabled(),true);assert.equal(await plus.isDisabled(),true);await close();
   await open('SKU-109');const pink=page.locator('#detailColorContainer button');assert.equal(await pink.getAttribute('aria-pressed'),'true');assert.doesNotMatch(await pink.textContent(),/109/);assert.equal(await buy.isDisabled(),!enabled);assert.equal(await plus.isDisabled(),!enabled);
   if(enabled){await plus.click();assert.equal(await num.textContent(),'2');assert.equal(await minus.isDisabled(),false);await minus.click();assert.equal(await num.textContent(),'1');}
   await close();
   await open('SKU-multi');assert.equal(await plus.isDisabled(),true);assert.equal(await buy.isDisabled(),true);
   const gold=page.locator('#detailColorContainer button').filter({hasText:'Gold'}),white=page.locator('#detailColorContainer button').filter({hasText:'White'}),red=page.locator('#detailColorContainer button').filter({hasText:'Red'});
   assert.equal(await red.isDisabled(),enabled);assert.doesNotMatch(await white.textContent(),/6/);
   await gold.click();assert.equal(await gold.getAttribute('aria-pressed'),'true');
   if(enabled){assert.match(await gold.textContent(),/4/);for(let i=0;i<3;i++)await plus.click();assert.equal(await num.textContent(),'4');assert.equal(await plus.isDisabled(),true);assert.equal(await buy.isDisabled(),false);await white.click();assert.equal(await num.textContent(),'1');assert.equal(await plus.isDisabled(),false);}
   else {assert.equal(await plus.isDisabled(),true);assert.equal(await buy.isDisabled(),true);}
   await close();assert.deepEqual(issues,[]);assert.deepEqual(external,[]);assert.equal(requests.some(x=>['checkout','quote','guest'].includes(x)),false);
  }finally{await page.close();}
 });
}finally{await browser.close();}
