import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {handleOwnerQa} from '../lib/owner-qa.mjs';
const stages=['init','checkout','packing','return','sheet','reconcile'];
const origin='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
const project='tolimoli-myanmar-test', now=1800000000;
const owner='sampleqaowner',staff='sampleqastaff';
const token=uid=>'eyJhbGciOiJmaXh0dXJlIn0.'+Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:now+300,auth_time:now-30})).toString('base64url')+'.fixture';
function harness(marker='tolimoli-stock-qa-v1'){
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE tlm_stock_scope(marker TEXT);CREATE TABLE return_stock(qty INT);INSERT INTO return_stock VALUES (777);");
 sql.prepare('INSERT INTO tlm_stock_scope VALUES (?)').run(marker);
 let queries=0,batches=0;
 const db={
  prepare(q){
   function bind(a){return {q,a,all:async()=>{queries++;return {results:sql.prepare(q).all(...a)}},first:async()=>{queries++;return sql.prepare(q).get(...a)},
      run:async()=>{queries++;return {success:true,meta:sql.prepare(q).run(...a)}},bind:(...args)=>bind(args)};}
   return bind([]);
  },
  async batch(entries){
   queries++;batches++;sql.exec('BEGIN');
   try{const result=entries.map(({q,a})=>(/^SELECT\b/i.test(q)?{success:true,results:sql.prepare(q).all(...a)}:{success:true,meta:sql.prepare(q).run(...a)}));sql.exec('COMMIT');return result;}
   catch(e){sql.exec('ROLLBACK');throw e;}
  }
 };
 const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app',TLM_ADMIN_QA_OWNER_UID:owner,TLM_ADMIN_QA_STAFF_UID:staff,TLM_STOCK_QA_DB:db,M810_QA_WEB_API_KEY:'AIza'+'a'.repeat(35)};
 async function req(stage,uid=owner,url=origin,fields={},path='/qa-release'){
  const headers={'Content-Type':'application/json',Origin:url};
  if(uid)headers.Authorization='Bearer '+token(uid);
  const r=await handleOwnerQa({request:new Request(url+path,{method:'POST',headers,body:JSON.stringify({stage,...fields})}),env,next:()=>assert.fail('no fallthrough')},{clock:()=>now,transport:(target,init)=>{
   assert.equal(new URL(target).hostname,'identitytoolkit.googleapis.com');
   assert.equal(JSON.parse(init.body).idToken,token(uid));return Response.json({users:[{localId:uid}]});
  }});
  return {...await r.json(),status:r.status};
 }
 const native=async(ticket,url=origin,time=now,extra={})=>{
  const r=await handleOwnerQa({request:new Request(url+'/qa-native-waybill',{method:'POST',
   headers:{Authorization:'Bearer '+ticket,'Content-Type':'application/json',...extra},body:'{}'}),env,next:()=>assert.fail('no fallthrough')},{clock:()=>time,transport:()=>assert.fail('native read must not use network identity lookup')});
  return {...await r.json(),status:r.status};
 };
 return {req,native,sql,queries:()=>queries,batches:()=>batches};
}
test('hosted entrypoint authenticates then runs six bounded steps twice without modifying prior QA inventory',async()=>{
 const f=harness();
 for(let i=0;i<2;i++)for(const stage of stages){
   const before=f.queries(),r=await f.req(stage);
   assert.deepEqual(r,{ok:true,stage,status:200});
   assert.ok(f.queries()-before<45,'individual stage must fit Workers Free D1 limit');
 }
 assert.equal(f.batches(),1);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
 assert.equal(f.sql.prepare('SELECT SUM(qty) AS n FROM rqa_return_stock').get().n,63);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rqa_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rqa_release_stock_sheet_drafts').get().n,1);
});
test('hosted entrypoint blocks anonymous, staff, production, arbitrary stages and unrelated D1 binding',async()=>{
 const f=harness('not-the-stock-preview');
 assert.equal((await f.req('init','')).status,401);
 assert.equal((await f.req('init',staff)).status,403);
 assert.equal((await f.req('init',owner,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await f.req('DROP')).status,400);
 assert.equal((await f.req('init')).code,'wrong_preview_binding');
 assert.equal(f.batches(),0);assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});

test('isolated hosted Wallet quote, receipt and restoration succeed twice',async()=>{
 const f=harness();
 for(const stage of stages)assert.equal((await f.req(stage)).status,200);
 const snapshot=()=>JSON.stringify(f.sql.prepare('SELECT * FROM rqa_return_stock ORDER BY product_id,variant_id').all());
 const before=snapshot();
 for(let i=0;i<2;i++){
  assert.equal((await f.req('wallet_init')).status,200);
  const displayed=await f.req('wallet_quote');
  assert.deepEqual(displayed,{ok:true,stage:'wallet_quote',subtotal:41000,deliveryFee:3000,walletApplied:2000,total:42000,status:200});
  const q=f.queries();
  assert.equal((await f.req('wallet_place',owner,origin,{expectedTotal:41999})).status,409);
  assert.equal((await f.req('wallet_place',owner,origin,{expectedTotal:displayed.total})).total,displayed.total);
  assert.ok(f.queries()-q<45);
  assert.equal((await f.req('wallet_return')).balance,2000);
  assert.equal(snapshot(),before);
 }
 assert.equal(f.batches(),2);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM wqa_qa_wallet_events').get().n,2);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM wqa_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT SUM(qty) AS n FROM wqa_return_stock').get().n,63);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});

test('Wallet cannot be initialized by staff, anonymous, wrong binding or unapproved payload fields',async()=>{
 const f=harness();
 assert.equal((await f.req('wallet_init','')).status,401);
 assert.equal((await f.req('wallet_init',staff)).status,403);
 assert.equal((await f.req('wallet_init',owner,origin,{balance:9000})).status,400);
 assert.equal((await f.req('wallet_init',owner,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal(f.batches(),0);
 const wrong=harness('not-test-db');
 assert.equal((await wrong.req('wallet_init')).code,'wrong_preview_binding');
 assert.equal(wrong.batches(),0);
});

test('Wallet button displays the quote, submits that exact amount, and only reports success after restoration',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const js=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const start=js.indexOf("el('wallet-test').addEventListener");assert.ok(start>0);
 const contextFor=()=>{
  const f=harness(),calls=[],ui={'wallet-test':{disabled:false,addEventListener:(event,fn)=>{assert.equal(event,'click');ui.click=fn;}},
   'wallet-quote':{hidden:true},'wallet-status':{}};
  return {f,calls,ui,el:id=>ui[id],role:'owner',sessionToken:'fixture',stockEpoch:1};
 };
 for(const stale of [false,true]){
  const cx=contextFor();
  cx.fetch=async(url,request)=>{
   assert.equal(url,'/qa-release');
   const {stage,...fields}=JSON.parse(request.body);cx.calls.push(stage);
   if(stage==='wallet_place'){
    assert.equal(cx.ui['wallet-quote'].hidden,false);
    assert.match(cx.ui['wallet-quote'].textContent,/42,000 Ks/);
    assert.equal(fields.expectedTotal,42000);
    if(stale)fields.expectedTotal--;
   }
   const {status,...body}=await cx.f.req(stage,owner,origin,fields);
   return {ok:status===200,json:async()=>body};
  };
  runInNewContext(js.slice(start,js.indexOf("el('benefits-test').addEventListener",start)),cx);
  await cx.ui.click();
  assert.equal(cx.ui['wallet-test'].disabled,false);
  if(stale){
   assert.deepEqual(cx.calls,['wallet_init','wallet_quote','wallet_place']);
   assert.match(cx.ui['wallet-status'].textContent,/wallet_quote_changed/);
  }else{
   assert.deepEqual(cx.calls,['wallet_init','wallet_quote','wallet_place','wallet_return']);
   assert.match(cx.ui['wallet-status'].textContent,/၄\/၄/);
  }
 }
});

test('Hosted VIP coupon and Wallet replays restore balances without altering earlier QA tables',async()=>{
 const f=harness();
 for(const stage of [...stages,'wallet_init','wallet_quote','wallet_place','wallet_return']){
  assert.equal((await f.req(stage,owner,origin,stage==='wallet_place'?{expectedTotal:42000}:{})).status,200);
 }
 const snapshot=prefix=>JSON.stringify(f.sql.prepare('SELECT * FROM '+prefix+'_return_stock ORDER BY product_id,variant_id').all());
 const old=[snapshot('rqa'),snapshot('wqa')];
 assert.equal((await f.req('benefits_init',staff)).status,403);
 assert.equal((await f.req('benefits_init','')).status,401);
 assert.equal((await f.req('benefits_init',owner,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await f.req('benefits_init',owner,origin,{couponCode:'QA-OTHER'})).status,400);
 for(let i=0;i<2;i++){
  assert.equal((await f.req('benefits_init')).status,200);
  const q=await f.req('benefits_quote');
  assert.deepEqual(q,{ok:true,stage:'benefits_quote',subtotal:41000,deliveryFee:3000,vipDiscount:1230,couponItems:4100,walletApplied:2000,total:36670,status:200});
  assert.equal((await f.req('benefits_place',owner,origin,{expectedTotal:36669})).status,409);
  const calls=f.queries();
  const r=await f.req('benefits_place',owner,origin,{expectedTotal:q.total});
  assert.equal(r.total,q.total);assert.equal(r.paymentState,i?'cancelled':'awaiting_verification');
  assert.ok(f.queries()-calls<45);
  assert.equal((await f.req('benefits_return')).balance,2000);
  assert.deepEqual([snapshot('rqa'),snapshot('wqa')],old);
 }
 assert.equal(f.batches(),3);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM bqa_qa_coupon_uses').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM bqa_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM bqa_qa_wallet_events').get().n,2);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});

test('hosted browser Checkout → recover → pack → cancel uses an independent fixed fixture',async()=>{
 const f=harness();
 assert.equal((await f.req('browser_init',staff)).status,403);
 assert.equal((await f.req('browser_init','')).status,401);
 assert.equal((await f.req('browser_init',owner,origin,{code:'disallowed'})).status,400);
 assert.equal((await f.req('benefits_init')).status,200);
 const stock=()=>f.sql.prepare('SELECT SUM(qty) n FROM cqa_return_stock').get().n;
 assert.equal((await f.req('browser_init')).status,200);
 assert.equal((await f.req('browser_lookup')).status,404);
 const q=await f.req('browser_quote');
 assert.equal(q.total,36670);
 assert.equal((await f.req('browser_place',owner,origin,{expectedTotal:36669})).status,409);
 assert.equal((await f.req('browser_place',owner,origin,{expectedTotal:q.total})).status,200);
 assert.equal(stock(),58);
 const recovered=await f.req('browser_lookup');
 assert.equal(recovered.receipt.total,q.total);
 assert.equal(recovered.receipt.paymentState,'awaiting_verification');
 assert.equal((await f.req('browser_pack')).status,200);
 const cancelled=await f.req('browser_cancel');
 assert.equal(cancelled.balance,2000);assert.equal(cancelled.stockUnits,63);
 assert.equal((await f.req('browser_cancel')).status,200);
 assert.equal((await f.req('browser_lookup')).receipt.status,'cancelled');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM cqa_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM cqa_qa_coupon_uses').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM cqa_qa_wallet_events').get().n,2);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM bqa_checkout_receipts').get().n,0);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});

test('hosted Checkout controls display the quote, hide the receipt on first submit and recover by lookup',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const js=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const start=js.indexOf("{\n const status=el('browser-status')");
 assert.ok(start>0);
 const f=harness(),seen=[],rows=new Map(),fields={};
 const ctx={el:name=>fields[name]??=(Object.create(null)),role:'owner',sessionToken:'fixture',stockEpoch:1,
   localStorage:{getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)},
   fetch:async(url,req)=>{
    assert.equal(url,'/qa-release');
    const {stage,...extra}=JSON.parse(req.body);seen.push(stage);
    const {status,...data}=await f.req(stage,owner,origin,extra);
    return {status,ok:status===200,json:async()=>data};
   }};
 runInNewContext(js.slice(start,js.indexOf(" const mount=el('full-frame-mount')",start)-2),ctx);
 await fields['browser-quote'].onclick();
 assert.match(fields['browser-amount'].textContent,/36,670 Ks/);
 await fields['browser-place'].onclick();
 assert.match(fields['browser-status'].textContent,/အဖြေပြတ်/);
 await fields['browser-lookup'].onclick();
 assert.match(fields['browser-status'].textContent,/36,670 Ks/);
 await fields['browser-place'].onclick();
 assert.equal(seen.filter(x=>x==='browser_place').length,1);
 await fields['browser-pack'].onclick();
 await fields['browser-cancel'].onclick();
 assert.match(fields['browser-status'].textContent,/2,000 Ks.*63/);
});

test('full storefront is a sandbox with no network and privileged synthetic commands are owner-only',async()=>{
 const f=harness();
 const env={APP_ENV:'preview',FIREBASE_DB_URL:'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app'};
 const asset=await handleOwnerQa({request:new Request(origin+'/qa-storefront/'),env,next:()=>new Response('fixture')});
 assert.equal(asset.status,200);
 assert.match(asset.headers.get('content-security-policy'),/connect-src 'none'/);
 assert.match(asset.headers.get('content-security-policy'),/sandbox allow-scripts$/);
 assert.equal((await handleOwnerQa({request:new Request(origin+'/qa-storefront/js/not-allowed.js'),env,next:()=>assert.fail()})).status,404);
 assert.equal((await f.req('full_init','')).status,401);assert.equal((await f.req('full_init',staff)).status,403);
 assert.equal((await f.req('full_init',owner,origin,{customer:'not allowed'})).status,400);
 assert.equal((await f.req('browser_init')).status,200);
 assert.equal((await f.req('full_init')).status,200);
 const q=await f.req('full_quote');assert.equal(q.total,36670);
 assert.equal((await f.req('full_place',owner,origin,{expectedTotal:q.total})).status,200);
 assert.equal((await f.req('full_lookup')).receipt.paymentState,'awaiting_verification');
 assert.equal((await f.req('full_pack')).status,200);
 assert.equal((await f.req('full_cancel')).balance,2000);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM cqa_checkout_receipts').get().n,0);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM dqa_checkout_receipts').get().n,1);
});

test('owner-hosted single-writer proof observes one checkout, packing, cancellation, debit, refund and coupon',async()=>{
 const f=harness();
 const stages=['writer_init','writer_quote','writer_place','writer_pack','writer_cancel','writer_confirm'];
 for(let n=0;n<2;n++)for(const stage of stages){
  const before=f.queries();
  const r=await f.req(stage,owner,origin,stage==='writer_place'?{expectedTotal:36670}:{});
  assert.equal(r.status,200,JSON.stringify(r));
  assert.ok(f.queries()-before<45);
  if(stage==='writer_confirm')assert.deepEqual(r,{ok:true,stage,status:200,orders:1,stockUnits:63,balance:2000,debits:1,refunds:1,coupons:1});
 }
 assert.equal(f.batches(),1);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
 assert.equal((await f.req('writer_confirm',staff)).status,403);
 assert.equal((await f.req('writer_init',owner,'https://www.tolimolimyanmar.com')).status,404);
});

test('Firebase shaped snapshot migrates into isolated D1, retry cannot deduct twice, rollback includes the post-cutover order',async()=>{
 const {firebaseTestSnapshot:source}=await import('../lib/hosted-release/firebase-roundtrip.mjs');
 const f=harness(),p='/qa-migrate';
 const actions=(stage,fields={},uid=owner,url=origin)=>f.req(stage,uid,url,fields,p);
 assert.equal((await actions('import',{source},staff)).status,403);
 assert.equal((await actions('import',{source},owner,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await actions('import',{source:{...source,snapshot_cutoff:3}})).status,409);
 assert.equal((await actions('import',{source})).orders,3);
 assert.equal((await actions('rollback')).status,409);
 assert.equal((await actions('checkout')).replayed,false);
 assert.equal((await actions('checkout')).replayed,true);
 assert.equal((await actions('import',{source})).orders,4);
 const result=await actions('rollback');
 assert.equal(result.status,200);
 assert.deepEqual(result.snapshot,{
  ...source,snapshot_cutoff:5,orders:{...source.orders,'QA-POST-CUTOVER-COD':{total_ks:15000,status:'pending'}},
  stock:{'QA-LOTION':{qty:22,version:5}}
 });
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
 f.sql.exec("UPDATE mqa2_wallet SET balance_ks=1999");
 assert.equal((await actions('rollback')).status,409);
});

test('Hosted D1 COD checkout produces two minimized waybills and one settlement without a second stock deduction',async()=>{
 const f=harness();
 const ordered=['m810_init','m810_checkout','m810_pack','m810_before','m810_deliver','m810_settle','m810_settle','m810_after'];
 for(let i=0;i<2;i++)for(const step of ordered){
  const r=await f.req(step);
  assert.equal(r.status,200,JSON.stringify(r));
  if(step==='m810_before'||step==='m810_after'){
   assert.deepEqual(Object.keys(r.order).sort(),['address','customer','id','payment','phone','status','total']);
   assert.equal(r.collection,step==='m810_before'?'COD: 15,000 MMK':'DO NOT COLLECT');
   assert.equal(r.order.total,15000);assert.equal(r.orders,1);assert.equal(r.stock,62);
  }
 }
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM hwa_settlements').get().n,1);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
 assert.equal((await f.req('m810_before',staff)).status,403);
 assert.equal((await f.req('m810_after',owner,origin,{id:'ORD-UNEXPECTED'})).status,400);
});

test('native Test link is owner issued, fixed to the settled synthetic order, expires, and only redeems once',async()=>{
 const f=harness(), stage='m810_native_prepare';
 assert.equal((await f.req(stage,staff)).status,403);
 for(const action of ['m810_init','m810_checkout','m810_pack','m810_deliver','m810_settle'])assert.equal((await f.req(action)).status,200);
 assert.equal((await f.req(stage,owner,origin,{orderId:'ORD-OTHER'})).status,400);
 const issued=await f.req(stage);assert.equal(issued.status,200);assert.match(issued.ticket,/^[0-9a-f]{48}$/);
 assert.notEqual(f.sql.prepare('SELECT token_hash FROM hwa_native_handoff').get().token_hash,issued.ticket);
 const native=(ticket,where=origin,time=now,more={})=>f.native(ticket,where,time,more);
 assert.equal((await native(issued.ticket,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await native(issued.ticket,origin,now,{Origin:origin})).status,404);
 let response=await native(issued.ticket);
 assert.equal(response.status,200);assert.equal(response.order.id,'ORD-20261222-QACLOUD01');assert.equal(response.collection,'DO NOT COLLECT');
 assert.equal((await native(issued.ticket)).status,404);
 const expiring=await f.req(stage);
 assert.equal((await native(expiring.ticket,origin,now+180)).status,404);
 const one=await f.req(stage);const two=await f.req(stage);
 assert.equal((await native(one.ticket)).status,404);
 assert.equal((await native(two.ticket)).status,200);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM hwa_checkout_receipts').get().n,1);
});

test('native pending COD uses a distinct packed fixture, owner-only grant and verified 15,000 total',async()=>{
 const f=harness(),prepare='m810_native_cod_prepare';
 assert.equal((await f.req(prepare)).status,409);
 assert.equal((await f.req('m810_cod_init',staff)).status,403);
 assert.equal((await f.req(prepare,staff)).status,403);
 assert.equal((await f.req('m810_cod_init',owner,'https://www.tolimolimyanmar.com')).status,404);
 for(const action of ['m810_init','m810_checkout','m810_pack','m810_deliver','m810_settle'])assert.equal((await f.req(action)).status,200);
 for(let i=0;i<2;i++)for(const action of ['m810_cod_init','m810_cod_checkout','m810_cod_pack']){
  const before=f.queries(),r=await f.req(action);assert.equal(r.status,200,JSON.stringify(r));assert.ok(f.queries()-before<45);
 }
 assert.equal((await f.req(prepare,owner,origin,{amount:1})).status,400);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM hwb_settlements').get().n,0);
 const settled=await f.req('m810_native_prepare');
 const issued=await f.req(prepare);assert.equal(issued.status,200,JSON.stringify(issued));assert.match(issued.ticket,/^[0-9a-f]{48}$/);
 assert.notEqual(f.sql.prepare('SELECT token_hash FROM hwb_native_handoff').get().token_hash,issued.ticket);
 assert.equal((await f.native(issued.ticket,'https://www.tolimolimyanmar.com')).status,404);
 assert.equal((await f.native(settled.ticket)).collection,'DO NOT COLLECT');
 const result=await f.native(issued.ticket);assert.equal(result.status,200);
 assert.equal(result.order.id,'ORD-20261222-QACLOUD02');assert.equal(result.collection,'COD: 15,000 MMK');
 assert.equal(result.order.total,15000);assert.equal(result.testOnly,true);
 assert.equal((await f.native(issued.ticket)).status,404);
 const expired=await f.req(prepare);assert.equal((await f.native(expired.ticket,origin,now+180)).status,404);
 const changed=await f.req(prepare);f.sql.exec("UPDATE hwb_return_orders SET version=2");
 assert.equal((await f.native(changed.ticket)).status,404);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM hwb_checkout_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM hwa_settlements').get().n,1);
 assert.equal(f.sql.prepare('SELECT SUM(qty) n FROM hwb_return_stock').get().n,62);
 assert.equal(f.sql.prepare('SELECT qty FROM return_stock').get().qty,777);
});

test('COD Test APK button prepares exact pending fixture and opens only the staging app',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const js=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const f=harness(),fields={},handlers={},seen=[];
 const ctx={el:n=>fields[n]??={hidden:true,disabled:false,addEventListener:(event,fn)=>{handlers[n]=fn;},removeAttribute(k){delete this[k];},getAttribute(k){return this[k];}},
  location:{origin},sessionToken:'fixture',stockEpoch:1,Date:{now:()=>now*1000},setTimeout:()=>{},
  fetch:async(url,req)=>{assert.equal(url,'/qa-release');assert.equal(req.headers.Authorization,'Bearer fixture');const {stage}=JSON.parse(req.body);seen.push(stage);const {status,...body}=await f.req(stage);return {ok:status===200,json:async()=>body};}};
 runInNewContext(js.slice(js.indexOf('async function prepareNativeLink')),ctx);
 await handlers['m810-native-cod-prepare']();
 assert.deepEqual(seen,['m810_cod_init','m810_cod_checkout','m810_cod_pack','m810_native_cod_prepare']);
 const link=fields['m810-native-link'];assert.equal(link.hidden,false);
 assert.match(link.href,/^intent:\/\/handoff\/open\/[0-9a-f]{48}#Intent;scheme=tolimoli-m810-qa;package=io\.tolimoli\.m810staging;end$/);
 assert.equal((await f.native(link.href.split('/').at(-1).split('#')[0])).collection,'COD: 15,000 MMK');
 ctx.stockEpoch=2;let prevented=false;link.onclick({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);assert.equal(link.hidden,true);
});
