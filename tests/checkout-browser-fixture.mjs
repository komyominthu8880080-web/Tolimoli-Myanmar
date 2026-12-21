import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';
import {setup} from './setup.mjs';

const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const journal=readFileSync(new URL('../checkout-journal.js',import.meta.url),'utf8');
export function browserFixture(){
 const db=setup(),log=[],data=new Map(),flags={};let tail=Promise.resolve(),serial=0;
 const storage={
   getItem:k=>{if(flags.read)throw Error('read blocked');return data.get(k)??null;},
   setItem:(k,v)=>{if(flags.write||(flags.writeConfirmed&&JSON.parse(v).state==='confirmed'))throw Error('write blocked');if(!flags.noop)data.set(k,v);}
 };
 const locks={request:(name,options,work)=>{
   assert.equal(name,'tlm-stock-qa-exclusive-checkout-v1');assert.equal(options.mode,'exclusive');
   const current=tail.then(work);tail=current.catch(()=>{});return current;
 }};
 const current=()=>JSON.parse([...data.values()][0]||'null');
 function tab({legacy=new Map(),noLocks=false}={}){
  const nodes=new Map(),evs={};let token=0;
  function element(){
   return {hidden:false,disabled:false,checked:false,value:'0',textContent:'',dataset:{},children:[],listeners:{},
    get valueAsNumber(){return this.value===''?NaN:Number(this.value);},classList:{add(){},remove(){}},
    setAttribute(){},focus(){},querySelector(){return element();},replaceChildren(...x){this.children=x;},append(...x){this.children.push(...x);},
    addEventListener(name,fn){this.listeners[name]=fn;},click(){assert.equal(this.disabled,false);return this.listeners.click?.();}};
  }
  const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  const fetch=async(url,opts)=>{
   if(url==='/qa-config')return Response.json({ok:true,projectId:'tolimoli-myanmar-test',apiKey:'AIza'+'A'.repeat(35)});
   assert.equal(url,'/qa-stock');
   const a=JSON.parse(opts.body);log.push(a);
   if(a.type==='receipt_checkout'&&flags.beforeWrite){flags.beforeWrite=false;throw Error('never reached server');}
   const {status,...body}=await db.post(a,{protocol:opts.headers['X-TLM-Checkout-Protocol']??''});
   if(a.type==='receipt_checkout'&&flags.afterWrite){flags.afterWrite=false;throw Error('response lost after commit');}
   if(a.type==='receipt_checkout'&&flags.pauseAfter)await flags.pauseAfter;
   return Response.json(body,{status});
  };
  const context={document:{getElementById:el,createElement:element},localStorage:storage,
   sessionStorage:{getItem:k=>legacy.get(k)??null,setItem:(k,v)=>legacy.set(k,v),removeItem:k=>legacy.delete(k)},navigator:noLocks?{}:{locks},structuredClone,URL,Response,
   crypto:{randomUUID:()=>('checkout-'+(++serial)+'-'+webcrypto.randomUUID())},
   addEventListener:(name,cb)=>{evs[name]=cb;},fetch};
  runInNewContext(journal+'\n'+source,context);
  const evalIn=code=>runInNewContext(code,context);
  const settle=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}assert.fail('UI state did not settle');};
  async function signIn(){
   el('stock-scenario').value='both';
   evalIn("sessionToken="+JSON.stringify('fixture-'+(++token))+";openDashboard({role:'owner',mode:'test-only',revision:1,orders:[],events:[]});");
   await settle(()=>!el('stock-recover').disabled||el('stock-status').textContent.includes('မသိမ်းနိုင်ပါ'));
   await el('stock-load').click();
  }
  return {el,settle,signIn,signOut:()=>evalIn('closeDashboard()'),storageEvent:()=>evs.storage({key:'tlm-stock-qa-checkout-v1'}),draft(){
    el('stock-cart-payment').value='cod';el('stock-qty-pack').value='1';el('stock-qty-rose').value='1';el('stock-cart-gift').checked=true;
   },async order(button='stock-cart-submit'){el(button).click();await settle(()=>!el('stock-load').disabled);},
   async lookup(){el('stock-recover').click();await settle(()=>!el('stock-load').disabled);}};
 }
 return {db,flags,tab,current,log,data,writes:()=>log.filter(a=>a.type==='receipt_checkout')};
}
