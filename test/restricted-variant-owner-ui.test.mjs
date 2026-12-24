import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {startVariantPreview} from './variant-topology-ui/server.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');const chromePath=process.env.QA_CHROMIUM_PATH;
const colors=[{name:'အကြည်',counted:1},{name:'ပန်းရောင်',counted:0},{name:'ခရမ်းရောင်',counted:0}];
const cmd={id:'OP-'+'9'.repeat(32),productId:'P1',expectedSKU:'SKU-1',expectedMetadataVersion:2,expectedStockVersion:1,expectedBlankQty:0,expectedRecount:null,colors,historicalReviews:[],confirmPhysicalCounts:true,confirmNoAutomaticHistoricalMapping:true};
for(const width of [390,1440])test('restricted Admin owner screen in real Chromium at '+width+'px: blocks history, Burmese 1/0/0, three distinct Count receipts and reload',async t=>{
 const s=await startVariantPreview({restricted:true});t.after(()=>s.close());const b=await chromium.launch({headless:true,...(chromePath?{executablePath:chromePath}:{}),args:['--no-sandbox']});t.after(()=>b.close());const p=await b.newPage({viewport:{width,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>assert.equal(new URL(r.url()).origin,new URL(s.url).origin));
 const guest=await fetch(s.url+'/api/inspect',{method:'POST',headers:{origin:new URL(s.url).origin,'content-type':'application/json'},body:JSON.stringify({scenario:'safe'})});assert.equal(guest.status,401);
 await p.goto(s.url);await p.locator('#token').fill(s.ownerToken);await p.locator('#sign-in').click();await p.locator('#identity').waitFor();await p.getByText('TOLIMOLI · RESTRICTED ADMIN TEST ONLY').waitFor();
 assert.match(await p.locator('#identity').innerText(),/SKU: SKU-1/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const post=(action,body)=>p.evaluate(async ({action,body})=>{const r=await fetch('/variant-topology-test/api/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};},{action,body});
 await p.locator('#scenario').selectOption('pending');await p.getByText('TEST restricted · any_order_or_return_reference').waitFor();assert.equal(await p.locator('#convert').isDisabled(),true);
 const bad=await post('convert',{scenario:'pending',command:cmd});assert.equal(bad.status,409);assert.equal(bad.data.ok,false);assert.ok(bad.data.state.history.blockers.some(x=>x.code==='any_order_or_return_reference'));
 await p.locator('#scenario').selectOption('closed');await p.getByText('TEST restricted · any_order_or_return_reference').waitFor();assert.equal(await p.locator('#convert').isDisabled(),true);
 const closed=await post('convert',{scenario:'closed',command:cmd});assert.equal(closed.status,409);assert.equal(closed.data.ok,false);assert.equal(closed.data.state.receipt,null);
 await p.locator('#scenario').selectOption('safe');await p.getByText('Restricted Admin စစ်ဆေးချက်အရ အရင်အော်ဒါ/Return နှင့် Stock အထောက်အထား အတားအဆီး မရှိပါ။').waitFor();
 await p.locator('#add').click();for(const [i,c] of colors.entries()){await p.getByLabel('အရောင်အမည်').nth(i).fill(c.name);await p.getByLabel('အရေအတွက်',{exact:true}).nth(i).fill(String(c.counted));}
 await p.locator('#physical').check();await p.locator('#no-map').check();await p.locator('#convert').click();await p.locator('#audit').getByText(/Conversion receipt:/).waitFor();
 assert.match(await p.locator('#audit').innerText(),/Checkout OFF/);assert.match(await p.locator('#audit').innerText(),/SKU/);
 const inspect=(await post('inspect',{scenario:'safe'})).data;assert.equal(inspect.restricted,true);assert.deepEqual(inspect.receipt.draft,colors.map(c=>({counted:c.counted,name:c.name})));assert.ok(inspect.stocks.every(x=>x.qty===0&&!x.receipt_id));assert.equal(inspect.retired.old_qty,0);
 const wrong=await post('count',{scenario:'safe',id:'OP-'+'8'.repeat(32),name:colors[0].name,counted:2,expectedVersion:0});assert.equal(wrong.status,409);assert.equal(wrong.data.code,'count_must_match_reviewed_draft');
 for(const c of colors){const card=p.locator('#counts .card').filter({has:p.getByText(c.name+' · အတည်ပြုရန် qty '+c.counted,{exact:true})});await card.locator('button').click();await card.getByText(/Count receipt:/).waitFor();}
 const after=(await post('inspect',{scenario:'safe'})).data;assert.equal(after.checkout,'OFF');const expected=new Map(colors.map(c=>[c.name,c.counted]));for(const row of after.stocks){assert.equal(row.qty,expected.get(row.variant_key));assert.equal(row.counted,expected.get(row.variant_key));assert.ok(row.receipt_id);}
 assert.equal(new Set(after.stocks.map(x=>x.receipt_id)).size,3);assert.equal(after.stocks.reduce((sum,x)=>sum+x.qty,0),1);assert.equal(await p.locator('#counts button').count(),0);
 await p.locator('#refresh').click();await p.getByText('အခြေအနေ ပြန်စစ်ပြီးပါပြီ။').waitFor();assert.equal((await p.locator('#counts').innerText()).match(/Count receipt:/g).length,3);
 await p.reload();await p.locator('#audit').getByText(/Conversion receipt:/).waitFor();assert.equal((await p.locator('#counts').innerText()).match(/Count receipt:/g).length,3);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(errors.length,0);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
});
