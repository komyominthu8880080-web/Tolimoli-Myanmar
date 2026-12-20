const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const engine=fs.readFileSync(process.argv[2],'utf8');
const origin='https://6c1321ac.tolimoli-myanmar.pages.dev', entry=origin+'/online-qa/';
const token='mock.'+Buffer.from(JSON.stringify({aud:'tolimoli-myanmar-test',iss:'https://securetoken.google.com/tolimoli-myanmar-test',sub:'mock-uid',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.mock';
const ticket='00d50002-bd11-4af3-99ec-e70ee305754a';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  const {readQaOrders}=await import(pathToFileURL(path.join(base,'lib/m810-qa-auth-reader.mjs')));
  const {onRequest}=await import(pathToFileURL(path.join(base,'functions/_middleware.js')));
  const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app',M810_QA_WEB_API_KEY:'AIza'+'a'.repeat(35)};
  const page=await browser.newPage({viewport:{width:390,height:745},isMobile:true,hasTouch:true});
  const unexpected=[],reads=[]; page.setDefaultTimeout(6000);
  let amount=71000, deny=false;
  await page.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   const copy=async r=>route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
   if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname==='/v1/accounts:signInWithPassword'){
     if(q.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':origin,'access-control-allow-headers':'content-type','access-control-allow-methods':'POST'}});
     assert.equal(q.method(),'POST');
     return route.fulfill({json:{idToken:token},headers:{'access-control-allow-origin':origin}});
   }
   if(u.origin!==origin){unexpected.push(q.url());return route.abort();}
   const request=new Request(q.url(),{method:q.method(),headers:await q.allHeaders()});
   if(u.pathname.startsWith('/online-qa/order/')){
     return copy(await readQaOrders({request,env},(db,init)=>{
       const url=new URL(db),id=url.pathname.split('/').at(-1).replace('.json','');
       assert.equal(init.method,'GET');assert.equal(url.origin,env.FIREBASE_DB_URL);assert.equal(url.searchParams.get('auth'),token);
       reads.push(id);
       if(deny)return new Response(null,{status:403});
       return Response.json({id,payment:id.endsWith('01')?'COD':'KBZPay',total:amount,customer:'စမ်းသပ်သူ',phone:'09000000000',
        address:'စမ်းသပ်လမ်း အမှတ် ၁၂၃',township:'စမ်းသပ်မြို့',status:'အော်ဒါလက်ခံရရှိ (Pending)',
        ...(id.endsWith('02')?{busGate:'စမ်းသပ်ကားဂိတ်',deliveryService:'ကားဂိတ်ချ Deli'}:{})});
     }));
   }
   return copy(await onRequest({request,env,next:()=>{
     const map={'/online-qa/':['index.html','text/html'], '/online-qa/app.js':['app.js','application/javascript'],
         '/online-qa/style.css':['style.css','text/css']};
     if(u.pathname==='/js/m810-waybill-raster.mjs') return new Response(fs.readFileSync(path.join(base,'js/m810-waybill-raster.mjs')),{headers:{'Content-Type':'application/javascript; charset=utf-8'}});
     const [file,type]=map[u.pathname]||[];
     return file?new Response(fs.readFileSync(path.join(base,'online-qa',file)),{headers:{'content-type':type+'; charset=utf-8'}}):new Response(null,{status:404});
   }}));
  });
  page.on("console",m=>{if(m.type()==="error")console.error(m.text());});
  await page.goto(entry);
  assert.equal(await page.locator('#qaPrint').isVisible(),false);
  assert.equal(await page.locator('#qaExport').isVisible(),false);
  const cdp=await page.context().newCDPSession(page);
  const run=async expression=>{const r=await cdp.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const start=()=>run(engine+'('+JSON.stringify(origin)+','+JSON.stringify(ticket)+')');
  const take=()=>run('(()=>{const b=window.__tlmPrintQa;if(!b.reader||b.state!=="waiting")return {state:b.state};return b.reader.take(b.ticket);})()');
  const waitLabel=async()=>{for(let i=0;i<60;i++){const a=await take();if(a.state!=='waiting')return a;await new Promise(r=>setTimeout(r,30));}throw Error('Timed out');};
  await start();
  assert.equal((await waitLabel()).state,'online-read-failed');
  await page.evaluate(()=>{
    document.getElementById('email').value='demo@example.invalid';
    document.getElementById('password').value='browser-mock-only';
    document.getElementById('testLogin').requestSubmit();
  });
  await page.waitForFunction(()=>document.getElementById('testLogin').hidden,{}, {timeout:5000});
  await page.locator('[data-order="QA-DEMO-01"]').tap();
  await page.locator('#invOrderId').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.getElementById('invOrderId').textContent==='QA-DEMO-01');
  assert.equal(await page.locator('#invGrandTotal').textContent(),'71,000');
  await run(`window.ink=[];const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...a){ink.push(t);return fill.call(this,t,...a)};`);
  const beforeClick=reads.length;
  await page.locator('#qaPrint').tap();
  assert.match(await page.locator('#qaWaybillStatus').textContent(),/Android Preview/u);
  assert.equal(reads.length,beforeClick);
  assert.equal(page.url(),entry);
  assert.equal(await page.locator('#qaExport').isVisible(),true);
  await page.locator('#qaExport').tap();
  await page.locator('#qaExportImage').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.getElementById('qaExportImage').naturalWidth===512);
  assert.equal(await page.locator('#qaDownload').getAttribute('download'),'QA-DEMO-01-TEST-waybill.png');
  assert.match(await page.locator('#qaDownload').getAttribute('href'),/^blob:/u);
  amount=71234;
  await start();
  let result=await waitLabel();
  assert.equal(result.state,'ready');assert.equal(result.id,'QA-DEMO-01');
  assert.equal(await page.locator('#invGrandTotal').textContent(),'71,234');
  assert.equal(await page.locator('#qaExportPanel').isVisible(),false);
  assert.match(await run('ink.join(" ")'),/COD: 71,234 MMK/u);
  assert.equal((await take()).state,'order-changed');
  await page.locator('[data-order="QA-DEMO-02"]').tap();
  await page.waitForFunction(()=>document.getElementById('invOrderId').textContent==='QA-DEMO-02');
  await run('ink=[]');
  await start();result=await waitLabel();
  assert.equal(result.state,'ready');assert.equal(result.id,'QA-DEMO-02');
  assert.match(await run('ink.join(" ")'),/DO NOT COLLECT/u);
  deny=true;
  await start();assert.equal((await waitLabel()).state,'online-read-failed');
  assert.deepEqual(reads,['QA-DEMO-01','QA-DEMO-01','QA-DEMO-01','QA-DEMO-02','QA-DEMO-02','QA-DEMO-02']);
  assert.deepEqual(unexpected,[]);
  console.log('PASS: browser sign-in, protected Preview routing, Share / Save PNG, browser printer guidance, both dashboard labels, fresh COD at print, no duplicate, deny without fallback; network responses mocked');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
