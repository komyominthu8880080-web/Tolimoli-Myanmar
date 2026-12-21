import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {setup} from './setup.mjs';
test('cart button retains inputs on a lost reply, then confirms identical retry and restores stock on cancel',async()=>{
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
 const context={document:{getElementById:el,createElement:element},crypto:webcrypto,URL,Response,fetch:async(url,opts)=>{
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
 el('stock-cart-submit').click();
 await wait(()=>el('stock-status').textContent.includes('သိမ်းပြီးပါပြီ'));
 assert.deepEqual(history[1],history[2]);assert.equal(delivered.replayed,true);assert.equal(count(),1);
 assert.equal(el('stock-qty-pack').value,'0');assert.equal(el('stock-cart-fields').disabled,false);
 const orderRow=el('stock-results').children[1].children[0];
 await orderRow.children.find(x=>x?.type==='button').click();
 assert.deepEqual(quantities(),[3,12,24,24]);assert.equal(delivered.orders[0].status,'cancelled');
});
