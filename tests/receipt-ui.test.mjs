import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {setup} from './setup.mjs';
test('lookup button recovers after simulated lost reply without resubmitting',async()=>{
 const nodes=new Map();
 function element(){
  return {hidden:false, disabled:false,checked:false,value:'0',textContent:'',dataset:{},children:[],listeners:{},
  get valueAsNumber(){return this.value===''?NaN:Number(this.value)},
  classList:{add(){},remove(){}},setAttribute(){},focus(){},
  querySelector(){return element()},replaceChildren(...x){this.children=x;},append(...x){this.children.push(...x)},
  addEventListener(name,fn){this.listeners[name]=fn}, click(){assert.equal(this.disabled,false);return this.listeners.click?.()}};
 }
 const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
 const {post,count,quantities}=setup();const history=[];let fail=true, delivered;
 const wait=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}assert.fail('UI state did not settle');};
 const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const layout=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.ok(layout.includes('id="stock-cart-submit"'));
 const storage=new Map();
 const sessionStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
 const context={document:{getElementById:el,createElement:element},sessionStorage,crypto:webcrypto,URL,Response,fetch:async(url,opts)=>{
   if(url.endsWith('/qa-config'))return Response.json({ok:true,projectId:'tolimoli-myanmar-test',apiKey:'AIza'+'A'.repeat(35)});
   assert.equal(url,'/qa-stock');const action=JSON.parse(opts.body);history.push(action);
   const {status,...body}=await post(action);
   if(action.type==='receipt_checkout'&&fail){fail=false;throw Error('response lost after write');}
   delivered=body;return Response.json(body,{status});
 }};
 runInNewContext(source+"\nrole='owner';sessionToken='fixture';",context);
 await el('stock-load').click();
 el('stock-cart-payment').value='cod';el('stock-qty-pack').value='1';el('stock-qty-rose').value='1';el('stock-cart-gift').checked=true;
 el('stock-cart-submit').click();
 await wait(()=>el('stock-status').textContent.includes('အတည်မပြုနိုင်ပါ'));
 assert.equal(el('stock-cart-fields').disabled,true);assert.equal(el('stock-order').disabled,true);
 assert.equal(el('stock-qty-pack').value,'1');assert.deepEqual(quantities(),[2,12,21,23]);assert.equal(count(),1);
 assert.match(el('stock-recovery-id').value,/^QA-STK-/);
 // Reload: build a new UI, same in-tab session store and durable test database.
 nodes.clear();
 runInNewContext(source+"\nsessionToken='fixture';openDashboard({role:'owner',mode:'test-only',revision:1,orders:[],events:[]});",{...context});
 assert.equal(el('stock-recovery-id').value,history[1].id);
 el('stock-recover').click();
 await wait(()=>el('stock-receipt').textContent.includes('44,000 Ks'));
 assert.equal(history.length,3);assert.equal(history[2].type,'receipt_lookup');
 assert.equal(history[2].id,history[1].id);
 assert.equal(count(),1);assert.deepEqual(quantities(),[2,12,21,23]);
 assert.equal(el('stock-qty-pack').value,'0');
 assert.match(el('stock-results').children[0].children[2].textContent,/21/);
});
