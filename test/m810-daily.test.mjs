import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {dailyRead} from '../lib/m810-daily.mjs';
import {waybillFields} from '../lib/m810-waybill-raster.mjs';
const now0=Date.parse('2026-12-20T15:00:00Z');
const SITE='https://www.tolimolimyanmar.com';
const API=SITE+'/api/m810-daily';
const device='a'.repeat(43);
const token='auth_1797775200000_'+'b'.repeat(64);
const id='ORD-20261220-QA01';
const date=n=>new Date(now0+n).toISOString();
const env={M810_DAILY_ENABLED:'1',M810_DAILY_EXPIRES_AT:date(3600000),M810_DAILY_LINK_KEY:'e'.repeat(64),
 M810_DAILY_DEVICE_SHA256:createHash('sha256').update(device).digest('hex'),FIREBASE_DB_SECRET:'mock',
 M810_DAILY_DB_URL:'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app'};
const row={id,customer:'Test Recipient',phone:'09000000000',address:'Test Street',total:71234,payment:'COD',
 status:'အော်ဒါလက်ခံရရှိ (Pending)',items:[{name:'never release'}],paymentProof:'never release'};
const prepHead={'x-m810-action':'prepare','x-admin-token':token,'x-m810-order':id,
 origin:SITE,'sec-fetch-site':'same-origin'};
const auth=(ticket,override={})=>({'x-m810-action':'read','x-m810-device':device,'x-admin-token':token,'x-m810-ticket':ticket,...override});
function harness(){
  let calls=[];
  const app=(opt={})=>dailyRead({request:new Request(opt.url||API,{method:opt.method||'GET',headers:opt.h,body:opt.body}),env:opt.env||env},{
    now:opt.now||(()=>now0),verifyAdmin:opt.verify||((t,p)=>t===token&&p==='mock-pin'),
    fetcher:async (u,init)=>{
      assert.equal(u.origin,env.M810_DAILY_DB_URL);
      assert.equal(u.searchParams.get('auth'),'mock');
      assert.deepEqual([init.method,init.redirect,init.cache],['GET','manual','no-store']);
      calls.push(u.pathname);
      if(opt.redirect)return new Response(null,{status:302,headers:{location:'https://invalid.example/'}});
      return Response.json(u.pathname.endsWith('shop_admin_pin.json')?'mock-pin':opt.row||row);
    }
  });
  const prep=async overrides=>{const res=await app({method:'POST',h:prepHead,...overrides});assert.equal(res.status,200);return (await res.json()).ticket;};
  return {app,prep,calls};
}
test('Daily shift off, expired, too long, wrong origin, non-live DB and invalid config are closed',async()=>{
 for(const opt of [{env:{...env,M810_DAILY_ENABLED:'0'}},{env:{...env,M810_DAILY_EXPIRES_AT:date(0)}},
   {env:{...env,M810_DAILY_EXPIRES_AT:date(40000000)}},{url:'https://x.pages.dev/api/m810-daily'},
   {url:API+'?q=anything'},{env:{...env,M810_DAILY_DB_URL:'https://wrong.example'}},
   {env:{...env,M810_DAILY_LINK_KEY:''}}]){
   const h=harness();assert.equal((await h.app({h:{'x-m810-action':'available'},...opt})).status,404);assert.deepEqual(h.calls,[]);
 }
});
test('Prepare is authenticated, same-origin, bodyless; it never reads an order',async()=>{
 const h=harness();
 for(const headers of [{...prepHead,origin:'https://other.example'},{...prepHead,'x-admin-token':'plain'},
   {...prepHead,'sec-fetch-site':'same-site'},{...prepHead,'x-m810-order':'../shop_orders'}]){
   assert.equal((await h.app({method:'POST',h:headers})).status,404);
 }
 assert.equal((await h.app({method:'POST',h:{...prepHead,'content-length':'2'},body:'{}'})).status,404);assert.deepEqual(h.calls,[]);
 assert.equal((await h.app({method:'POST',h:prepHead,verify:()=>false})).status,401);
 const a=await h.prep({h:{...prepHead,'content-length':'0'},body:''});
 const h2={...prepHead}; delete h2['sec-fetch-site'];
 const b=await h.prep({h:h2});
 assert.notEqual(a,b);assert(!a.includes(id));assert.deepEqual(h.calls,Array(3).fill('/shop_admin_pin.json'));
});
test('Only the exact handoff plus enrolled Android can read and re-read one minimized order',async()=>{
 const h=harness(),ticket=await h.prep();h.calls.length=0;
 for(const bad of [auth(ticket,{'x-m810-device':'c'.repeat(43)}),auth(ticket,{'x-admin-token':'invalid'}),
  auth(ticket.slice(0,9)+(ticket[9]==='A'?'B':'A')+ticket.slice(10)),auth(id)]){
   assert.equal((await h.app({h:bad})).status,404);
 }
 assert.equal((await h.app({h:auth(ticket),now:()=>now0+300001})).status,404);
 assert.deepEqual(h.calls,[]);
 const one=await h.app({h:auth(ticket)});
 assert.equal(one.status,200);assert.match(one.headers.get('cache-control'),/no-store/);
 const a=(await one.json()).order;
 assert.deepEqual(Object.keys(a).sort(),['address','customer','id','payment','phone','status','total']);
 assert.match(JSON.stringify(waybillFields(a)),/COD: 71,234 MMK/);
 const two=(await (await h.app({h:auth(ticket),row:{...row,total:74234}})).json()).order;
 assert.notDeepEqual(two,a);
 assert.deepEqual(h.calls,['/shop_admin_pin.json','/shop_orders/'+id+'.json','/shop_admin_pin.json','/shop_orders/'+id+'.json']);
});
test('Reject inactive and unknown status, redirected Firebase reads, and no COD collection on prepaid or delivered',async()=>{
 const h=harness(),ticket=await h.prep(),headers=auth(ticket);
 for(const status of ['Cancelled','Returned','unknown status']){
   assert.equal((await h.app({h:headers,row:{...row,status}})).status,422);
 }
 for(const edit of [{payment:'KBZPay'},{status:'ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး'},{status:'COD Settled'}]){
   const res=await h.app({h:headers,row:{...row,...edit}});
   assert.equal(res.status,200);
   assert.match(JSON.stringify(waybillFields((await res.json()).order)),/DO NOT COLLECT/);
 }
 h.calls.length=0;
 assert.equal((await h.app({h:headers,redirect:true})).status,503);
 assert.deepEqual(h.calls,['/shop_admin_pin.json']);
});
test('Dashboard on Android keeps the control hidden until enabled, prepares only the open order, and uses a private fragment',async()=>{
 const src=readFileSync(new URL('../js/m810-daily.js', import.meta.url),'utf8');
 const nodes=Object.fromEntries(['Panel','Prepare','Link','Status'].map(x=>['tlmDailyM810'+x,
 {removeAttribute(k){delete this[k];}}]));
 const h=harness();const requests=[];
 const sandbox={window:{getAdminToken:()=>token},location:{origin:SITE},navigator:{userAgent:'Android'},
  document:{getElementById:key=>nodes[key]},
  fetch:async(path,opt)=>{assert.equal(path,'/api/m810-daily');requests.push(opt);
    return h.app({method:opt.method,h:{...opt.headers,...(opt.method==='POST'?{origin:SITE,'sec-fetch-site':'same-origin'}:{})}});}
 };
 vm.runInNewContext(src,sandbox);
 sandbox.window.tlmDailyM810Order(id);
 assert.equal(nodes.tlmDailyM810Panel.hidden,true);
 await new Promise(r=>setImmediate(r));
 assert.equal(nodes.tlmDailyM810Panel.hidden,false);
 await nodes.tlmDailyM810Prepare.onclick();
 const u=new URL(nodes.tlmDailyM810Link.href);
 assert.equal(u.origin,SITE);assert.equal(u.pathname,'/m810-print/');assert.equal(u.search,'');
 assert(!u.hash.includes(id));assert(!u.hash.includes(token));assert.equal(nodes.tlmDailyM810Link.hidden,false);
 assert.equal((await h.app({h:auth(u.hash.slice(1))})).status,200);
 sandbox.window.tlmDailyM810Order(null);
 assert.equal(nodes.tlmDailyM810Panel.hidden,true);
 assert.equal(nodes.tlmDailyM810Link.href,undefined);
 sandbox.navigator.userAgent='iPhone';
 sandbox.window.tlmDailyM810Order(id);
 assert.equal(requests.length,2);
});

test('Standard mode is explicit, works after the old trial expires, and requires fresh admin credentials',async()=>{
 const h=harness(), config={...env,M810_DAILY_MODE:'standard',M810_DAILY_EXPIRES_AT:date(-1)};
 assert.equal((await h.app({env:{...config,M810_DAILY_MODE:'unknown'}})).status,404);
 assert.equal((await h.app({env:{...config,M810_DAILY_MODE:'trial'}})).status,404);
 assert.equal((await h.app({env:config})).status,200);
 assert.deepEqual(h.calls,[]);
 const standard=await h.prep({env:config}), prior=await h.prep();
 h.calls.length=0;
 const expiry=()=>now0+9*60*60*1000;
 assert.equal((await h.app({env:config,h:auth(prior)})).status,404);
 assert.equal((await h.app({env:config,h:auth(standard),now:expiry})).status,404);
 assert.equal((await h.app({env:config,h:prepHead,method:'POST',now:expiry})).status,401);
 assert.deepEqual(h.calls,[]);
 assert.equal((await h.app({env:config,h:auth(standard)})).status,200);
});
test('Turning off standard mode denies status, preparation, and already-issued tickets before Firebase',async()=>{
 const h=harness(),config={...env,M810_DAILY_MODE:'standard'};
 const ticket=await h.prep({env:config});
 h.calls.length=0;
 const closed={...config,M810_DAILY_ENABLED:'0'};
 for(const opt of [{},{h:auth(ticket)},{h:prepHead,method:'POST'}])
  assert.equal((await h.app({...opt,env:closed})).status,404);
 assert.deepEqual(h.calls,[]);
 const other={...config,M810_DAILY_DEVICE_SHA256:createHash('sha256').update('b'.repeat(43)).digest('hex')};
 assert.equal((await h.app({env:other,h:auth(ticket)})).status,404);
 assert.deepEqual(h.calls,[]);
});

test('Standard accepts at most three approved Androids; roster changes expire outstanding links', async()=>{
 const h=harness();
 const second='c'.repeat(43), third='d'.repeat(43), outside='f'.repeat(43);
 const hash=value=>createHash('sha256').update(value).digest('hex');
 const standard={...env,M810_DAILY_MODE:'standard'};
 const two={...standard,M810_DAILY_EXTRA_DEVICE_SHA256:hash(second)};
 const three={...two,M810_DAILY_EXTRA_DEVICE_SHA256:[hash(second),hash(third)].join(',')};
 const single=await h.prep({env:standard});
 const pair=await h.prep({env:two});
 const all=await h.prep({env:three});
 const read=(config,ticket,proof)=>h.app({env:config,h:auth(ticket,{'x-m810-device':proof})});
 h.calls.length=0;
 for(const args of [[two,single,device],[two,pair,third],[three,all,outside],[three,pair,second],
   [standard,pair,second],[standard,pair,device]]) assert.equal((await read(...args)).status,404);
 assert.deepEqual(h.calls,[]);
 for(const who of [device,second]) assert.equal((await read(two,pair,who)).status,200);
 for(const who of [device,second,third]) assert.equal((await read(three,all,who)).status,200);
 const reordered={...three,M810_DAILY_EXTRA_DEVICE_SHA256:[hash(third),hash(second)].join(',')};
 assert.equal((await read(reordered,all,second)).status,200);
 const revoked={...standard,M810_DAILY_EXTRA_DEVICE_SHA256:hash(third)};
 const fresh=await h.prep({env:revoked});
 h.calls.length=0;
 assert.equal((await read(revoked,fresh,second)).status,404);
 assert.equal((await read(revoked,all,third)).status,404);
 assert.deepEqual(h.calls,[]);
 assert.equal((await read(revoked,fresh,device)).status,200);
 assert.equal((await read(revoked,fresh,third)).status,200);
});
test('Malformed fleet config closes Standard; Trial ignores all extra devices',async()=>{
 const h=harness();
 const hash=value=>createHash('sha256').update(value).digest('hex');
 const second='c'.repeat(43);
 const standard={...env,M810_DAILY_MODE:'standard'};
 for(const value of ['*',' '+hash(second),hash(second)+',',hash(device),[hash('c'),hash('d'),hash('f')].join(','),null]){
   assert.equal((await h.app({env:{...standard,M810_DAILY_EXTRA_DEVICE_SHA256:value}})).status,404);
 }
 assert.deepEqual(h.calls,[]);
 const trial={...env,M810_DAILY_EXTRA_DEVICE_SHA256:hash(second)};
 const ticket=await h.prep({env:trial});
 h.calls.length=0;
 assert.equal((await h.app({env:trial,h:auth(ticket,{'x-m810-device':second})})).status,404);
 assert.deepEqual(h.calls,[]);
 assert.equal((await h.app({env:trial,h:auth(ticket)})).status,200);
});
