import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const html=await readFile(new URL('../public/general-variant-test.html',import.meta.url),'utf8');
const script=await readFile(new URL('../public/general-variant-test-assets/app.mjs',import.meta.url),'utf8');
const headers=await readFile(new URL('../public/_headers',import.meta.url),'utf8');
const hash=createHash('sha256').update(script).digest('base64');
const policy=headers.split('\n/general-variant-test\n')[1].split('\n\n')[0].split('\n').find(x=>x.includes('Content-Security-Policy:')).trim().replace('Content-Security-Policy: ','');
test('TEST login page self-contained script hash, exact narrow CSP and visible failure states',async t=>{
 assert.equal(html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1],script);assert.ok(policy.includes("'sha256-"+hash+"'"));assert.ok(!policy.includes("'unsafe-inline'"));
 const browser=await chromium.launch({headless:true,...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),args:['--no-sandbox']});t.after(()=>browser.close());
 const origin='https://synthetic.invalid';for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:844}}),errs=[];p.on('pageerror',e=>errs.push(e.message));let sent=0,actions=[];
  await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='identitytoolkit.googleapis.com'){sent++;const data=r.request().postDataJSON();assert.equal(data.email,'synthetic@example.invalid');assert.equal(data.password,'synthetic-only');return r.fulfill({contentType:'application/json',body:JSON.stringify({idToken:'synthetic-only-token'})});}
  if(u.origin!==origin)return r.abort();if(u.pathname==='/general-variant-test')return r.fulfill({contentType:'text/html',body:html,headers:{'Content-Security-Policy':policy}});
  if(u.pathname.endsWith('style.css'))return r.fulfill({contentType:'text/css',body:await readFile(new URL('../public/general-variant-test-assets/style.css',import.meta.url),'utf8')});
  assert.ok(!u.pathname.endsWith('app.mjs'));if(u.pathname.startsWith('/api/general-variant-test/')){const a=u.pathname.split('/').at(-1);actions.push(a);assert.equal(r.request().headers().authorization,'Bearer synthetic-only-token');return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,testOnly:true,phase:a==='status'?'empty':a==='case-b'?'complete':a,empty:a==='status',checks:[a],'metrics':{rowsRead:1,rowsWritten:0,maxSqlMs:0.01,known:true}})});}return r.abort();});
  await p.goto(origin+'/general-variant-test');await p.waitForFunction(()=>!document.querySelector('#owner-signin').disabled);
  await p.locator('#owner-signin').click();assert.match(await p.locator('#status').innerText(),/Email နှင့် Password/);assert.equal(sent,0);
  await p.locator('#email').fill('synthetic@example.invalid');await p.locator('#password').fill('synthetic-only');await p.locator('#owner-signin').click();
  await p.locator('#panel').waitFor();assert.equal(sent,1);assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#email').inputValue(),'');
  await p.locator('#ack').check();await p.locator('#run').click();await p.waitForFunction(()=>document.querySelector('#phase').textContent.includes('complete'));assert.deepEqual(actions,['status','setup','v1','v2','case-a','case-b']);assert.equal(errs.length,0,errs.join('\n'));await p.close();
 }
});
