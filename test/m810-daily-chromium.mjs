import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {dailyRead} from '../lib/m810-daily.mjs';
const host='https://www.tolimolimyanmar.com';
const order='ORD-20261220-QA01',device='a'.repeat(43),token='auth_1797775200000_'+'b'.repeat(64);
const now=Date.parse('2026-12-20T15:00:00Z');
const env={M810_DAILY_ENABLED:'1',M810_DAILY_EXPIRES_AT:'2026-12-20T16:00:00Z',M810_DAILY_LINK_KEY:'e'.repeat(64),
 M810_DAILY_DEVICE_SHA256:createHash('sha256').update(device).digest('hex'),FIREBASE_DB_SECRET:'mock',
 M810_DAILY_DB_URL:'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app'};
const cases=['COD','KBZPay'];
let pay='COD';
const source=await readFile(new URL('../js/m810-daily.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const segment=html.slice(html.indexOf('<div id="tlmDailyM810Panel"'),html.indexOf('<button type="button" onclick="printThermalInvoice()"'));
assert(segment.includes('printOrderWaybill'));
const data=await readFile(process.env.M810_NATIVE_HTML,'utf8');
const requests=[];
const reportParts=[];
const visits=[];
let local;
const s=createServer(async (req,res)=>{
 visits.push(req.url.split('?')[0]);
 if(req.url==='/'){
  return res.writeHead(200,{'Content-Type':'text/html'}).end(`<!doctype html><meta charset=utf-8>${segment}</div><script>window.getAdminToken=()=>'${token}'</script><script src="/app.js"></script><script>
   const wait=(pred)=>new Promise((resolve,reject)=>{const start=Date.now();const id=setInterval(()=>{if(pred()){clearInterval(id);resolve()}else if(Date.now()-start>3000){clearInterval(id);reject(Error('timeout'));}},25);});
   (async()=>{
    tlmDailyM810Order('${order}');
    await wait(()=>!tlmDailyM810Panel.hidden);
    tlmDailyM810Prepare.click();
    await wait(()=>!tlmDailyM810Link.hidden);
    const u=new URL(tlmDailyM810Link.href);
    if(u.search||!u.hash||u.pathname!=='/m810-print/'||u.hash.includes('${order}'))throw Error('invalid URL');
    const ticket=u.hash.slice(1);
    tlmDailyM810Order(null);
    if(!tlmDailyM810Panel.hidden||tlmDailyM810Link.hasAttribute('href'))throw Error('stale link');
    let f=document.createElement('iframe'); const frame=new Promise(done=>f.onload=done); f.src='/native.html';document.body.appendChild(f);await frame;
    const w=f.contentWindow, p=w.CanvasRenderingContext2D.prototype, orig=p.fillText;let ink=[];
    p.fillText=function(n,...a){ink.push(n);return orig.call(this,n,...a)};
    for(const [idx,label] of ['COD: 71,234 MMK','DO NOT COLLECT'].entries()){
     let row=await (await fetch('/fixture-read/'+idx,{headers:{'x-m810-ticket':ticket}})).json();
     ink=[]; if(!w.makeLabel(w.JSON.parse(JSON.stringify(row.order))))throw Error('render start');
     await wait(()=>w.getLabel().startsWith('data:image/png;base64,'));
     if(!ink.join(' ').includes(label))throw Error('wrong collection amount');
     w.clearLabel();
    }
    await fetch('/pass',{method:'POST'});
   })().catch(async e=>{await fetch('/fail?msg='+encodeURIComponent(e.message),{method:'POST'});});
   </script>`);
 }
 if(req.url==='/app.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(source.replace(host,local));
 if(req.url==='/native.html'){
   // Simulate the native-only renderer within this local parent for the browser smoke.
   // The signed APK keeps its strict top-level, offline origin check unchanged.
   const script=data.slice(data.indexOf('<script>')+8,data.lastIndexOf('</script>'));
   const embedded=script.replace("window!==window.top||window.origin!=='https://m810-local.invalid'","window.origin!=="+JSON.stringify(local));
   assert.notEqual(embedded,script);
   const hash=value=>createHash('sha256').update(value).digest('base64');
   return res.writeHead(200,{'Content-Type':'text/html'}).end(data.replace(hash(script),hash(embedded)).replace(script,embedded));
 }
 if(req.url==='/pass'||req.url.startsWith('/fail')){
  reportParts.push(req.url);
  return res.end('OK');
 }
 if(req.url==='/api/m810-daily'||req.url.startsWith('/fixture-read')){
  const h=new Headers();
  if(req.url.startsWith('/fixture-read')){
   pay=cases[Number(req.url.split('/').at(-1))];
   for(const [k,v] of Object.entries({'x-m810-device':device,'x-admin-token':token,'x-m810-ticket':req.headers['x-m810-ticket'],'x-m810-action':'read'}))h.set(k,v);
  }else{
   for(const k of ['x-m810-action','x-admin-token','x-m810-order','sec-fetch-site'])if(req.headers[k])h.set(k,req.headers[k]);
   if(req.headers.origin===local)h.set('origin',host);
  }
  const r=await dailyRead({env,request:new Request(host+'/api/m810-daily',{method:req.method,headers:h})},{
   now:()=>now,verifyAdmin:(a,p)=>a===token&&p==='mock-pin',
   fetcher:async u=>{requests.push(u.pathname);return Response.json(u.pathname.endsWith('/shop_admin_pin.json')?'mock-pin':{
      id:order,customer:'စမ်းသပ်သူ',address:'စမ်းသပ်လမ်း',phone:'09000000000',payment:pay,total:71234,status:'Pending'});
   }
  });
  return res.writeHead(r.status,{'Content-Type':'application/json'}).end(await r.text());
 }
 res.writeHead(404).end();
});
await new Promise(done=>s.listen(0,'127.0.0.1',done));
local='http://127.0.0.1:'+s.address().port;
const profile=await mkdtemp(join(tmpdir(),'m810-daily-browser-'));
const child=spawn(process.env.CHROME_PATH,['--headless','--no-sandbox','--disable-gpu','--no-proxy-server','--dump-dom','--virtual-time-budget=10000','--disable-dev-shm-usage','--disable-background-networking','--no-first-run',
 '--disable-features=MediaRouter,OptimizationGuideModelDownloading','--user-agent=Mozilla/5.0 Android Chrome','--user-data-dir='+profile,local],{stdio:['ignore','pipe','pipe']});
let errors='',dom='';
child.stderr.on('data', d=>errors=(errors+d).slice(-4000));
child.stdout.on('data', d=>dom=(dom+d).slice(-1500));
try{
 for(let i=0;i<180&&!reportParts.length;i++)await new Promise(r=>setTimeout(r,100));
 if(reportParts[0]!=='/pass')console.error({visits,errors,dom});
 assert.deepEqual(reportParts,['/pass']);
 assert.deepEqual(requests,['/shop_admin_pin.json','/shop_admin_pin.json','/shop_orders/'+order+'.json','/shop_admin_pin.json','/shop_orders/'+order+'.json']);
 console.log('PASS: real Chromium Android dashboard click and fresh synthetic COD/Prepaid previews; original Waybill action remains');
} finally {
 child.kill(); s.closeAllConnections(); s.close();
 if(child.exitCode===null&&child.signalCode===null)await new Promise(r=>child.once('exit',r));
 await rm(profile,{recursive:true,force:true});
}
