// Local Chromium regression with the actual preview middleware and fixture assets.
const {chromium}=require('playwright');
const {DatabaseSync}=require('node:sqlite');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
(async()=>{
 const {handleOwnerQa}=await import('../lib/owner-qa.mjs');
 const root=path.resolve(__dirname,'..'), origin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE tlm_stock_scope(marker TEXT);INSERT INTO tlm_stock_scope VALUES('tolimoli-stock-qa-v1')");
 const db={prepare(q){
  const bind=a=>({q,a,all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a),
   run:async()=>({success:true,meta:sql.prepare(q).run(...a)}),bind:(...args)=>bind(args)});return bind([]);
 },async batch(es){
  sql.exec('BEGIN');try{const r=es.map(({q,a})=>({success:true,meta:sql.prepare(q).run(...a)}));sql.exec('COMMIT');return r;}
  catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 const now=1800000000,uid='fixture-test-owner',project='tolimoli-myanmar-test';
 const token='eyJhbGciOiJmaXh0dXJlIn0.'+Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:now+500,auth_time:now-30})).toString('base64url')+'.fixture';
 const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app',
  TLM_ADMIN_QA_OWNER_UID:uid,TLM_STOCK_QA_DB:db,M810_QA_WEB_API_KEY:'AIza'+'a'.repeat(35)};
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const ctx=await browser.newContext({viewport:{width:860,height:1200},serviceWorkers:'block'});
 const page=await ctx.newPage();page.setDefaultTimeout(12000);
 const seen=[],errors=[];page.on('pageerror',e=>errors.push(e.stack));
 try{
  await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.abort();
   const type=url.pathname.endsWith('.js')?'text/javascript':url.pathname.endsWith('.css')?'text/css':
     url.pathname.endsWith('.webp')?'image/webp':'text/html';
   if(url.pathname==='/qa-release')seen.push(req.postDataJSON().stage);
   const r=await handleOwnerQa({request:new Request(url.href,{method:req.method(),headers:req.headers(),...(req.method()==='POST'?{body:req.postData()}:{} )}),env,next:()=>{
    let bytes;try{bytes=readFileSync(path.join(root,url.pathname==='/'?'index.html':url.pathname==='/qa-storefront/'?'qa-storefront/index.html':url.pathname.slice(1)));}catch{return new Response(null,{status:404});}
    if(url.pathname==='/app.js')bytes=bytes+ `\nopenDashboard({role:'owner',mode:'test-only',orders:[],events:[],revision:0});sessionToken=${JSON.stringify(token)};owner.hidden=false;form.hidden=true;`;
    return new Response(bytes,{headers:{'Content-Type':type}});
   }},{clock:()=>now,transport:()=>Response.json({users:[{localId:uid}]})});
   return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  });
  await page.goto(origin);
  await page.getByRole('button',{name:'Test ဆိုင် ဖွင့်မည်',exact:true}).click();
  const f=page.frameLocator('#full-frame-mount iframe');
  const age=f.locator('#ageGateModal button[onclick="confirmAge18Plus()"]');
  await f.locator('#qa-full-cart').waitFor({state:'visible'});
  if(await age.isVisible())await age.click();
  await f.locator('#qa-full-cart').click();
  await f.locator('#custName').fill('QA Name');
  await f.locator('#custPhone').fill('0900000000');
  await f.locator('#custAddress').fill('QA Street');
  await f.locator('#tlmTownshipSearch').fill('QA Yangon');
  await f.getByRole('option',{name:/QA Yangon.*3,000/}).click();
  await f.locator('#qa-full-seed').click();
  await f.locator('#btnSubmitOrder').press('Enter');
  await f.locator('#checkoutStep2').waitFor({state:'visible'});
  await f.locator('#payMethod_kpay').dispatchEvent('click');
  assert.match(await f.locator('#tlmRecapGrand').innerText(),/36,670/);
  await f.locator('#btnSubmitOrder').press('Enter');
  await f.getByText(/Test အဖြေပြတ်သွားတာ/).waitFor({state:'visible'});
  await f.locator('#qa-full-recover').press('Enter');
  await f.getByText('Test အော်ဒါ 36,670 Ks · ငွေလွှဲစစ်ဆေးရန်',{exact:true}).waitFor({state:'visible'});
  await page.locator('#full-pack').click();
  await page.getByText('ဆိုင် Test အော်ဒါ ထုပ်ပိုးပြီးပါပြီ။',{exact:true}).waitFor({state:'visible'});
  await page.locator('#full-cancel').click();
  await page.getByText(/Test Wallet 2,000 Ks နဲ့ Stock 63 ခု/).waitFor({state:'visible'});
  assert.equal(seen.filter(x=>x==='full_place').length,1);
  console.log('PASS full hosted storefront sandbox: quote, one submit, receipt recovery, Admin packing/cancel and restoration.');
 }catch(err){console.error(page.frames().map(f=>f.url()));for(const f of page.frames().slice(1)) console.error(await f.evaluate(()=>({fixture:window.__qaFixtureBoot,scripts:Array.from(document.scripts).slice(0,4).map(x=>x.src),cart:typeof window.cart,location:location.origin})).catch(String));console.error(errors);console.error(seen);console.error(await page.locator('#full-status').textContent().catch(()=>''));throw err;}
 finally{await browser.close();sql.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
