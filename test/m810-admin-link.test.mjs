import test from 'node:test';import assert from 'node:assert/strict';
import {mountM810AdminLink,appIntent} from '../client/m810-admin-link.mjs';
const site='https://admin.tolimolimyanmar.com',canonical='https://www.tolimolimyanmar.com',order='ORD-20261231-1234567890abcdef1234567890abcdef',now=1798715700000,opaque='A'.repeat(120),auth='auth_'+now+'_'+'b'.repeat(64),pairCode='M810-'+'c'.repeat(32);
class El{
 constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.hidden=false;this.style={};this.textContent='';this.href='';}
 append(e){this.children.push(e);}setAttribute(k,v){this[k]=v;}removeAttribute(k){delete this[k];}
}
const fixture=({origin=site,ua='Android',standalone=true,allow=true,gate=true,failAction='',changed=false,onCall=null}={})=>{
 const panel=new El('section'),doc={createElement:t=>new El(t)};let identity='TEST_ONLY_OWNER',current=true,reads=0,approved=allow;
 let timer=0;const timers=new Map(),calls=[];
 const target={location:{origin},navigator:{userAgent:ua},matchMedia:()=>({matches:standalone}),setTimeout:(fn,ms)=>{timers.set(++timer,{fn,ms});return timer;},clearTimeout:n=>timers.delete(n)};
 const ui=mountM810AdminLink({target,doc,panel,orderId:order,clock:()=>now,getIdToken:async()=>identity,isCurrent:()=>current,freshWaybill:async()=>{reads++;if(changed)throw Error('changed');return {token:identity};},confirm:async()=>approved,transport:async(url,opt)=>{
  assert.equal(url,'/api/m810-daily');assert.equal(opt.cache,'no-store');assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'same-origin');assert.equal(opt.body,opt.method==='POST'?'{}':undefined);assert.equal(opt.mode,'same-origin');assert.equal(opt.referrerPolicy,'origin');assert.equal(opt.headers['Content-Type'],opt.method==='POST'?'application/json':undefined);
  const action=opt.headers['x-m810-action'];calls.push({action,headers:opt.headers,method:opt.method});onCall?.(action,{setIdentity:t=>identity=t});
  if(action===failAction||action==='available'&&!gate)return Response.json({},{status:404});
  if(action==='available')return Response.json({available:true});if(action==='issue')return Response.json({token:auth,expires:now+600000});
  if(action==='pair')return Response.json({pairingCode:pairCode,expires:now+120000});if(action==='prepare')return Response.json({ticket:opaque});throw Error('unexpected');
 }});
 return {ui,calls,timers,reads:()=>reads,setIdentity:t=>identity=t,setCurrent:t=>current=t,approve:t=>approved=t};
};
test('only exact admin origins+Android; no API calls on mount or iOS/unknown host',()=>{
 for(const origin of [site,canonical]){const f=fixture({origin});assert.ok(f.ui);assert.equal(f.calls.length,0);}
 for(const f of [fixture({origin:site+'.evil.invalid'}),fixture({ua:'iPhone'}),fixture({origin:'https://tolimolimyanmar.com'})]){assert.equal(f.ui,null);assert.equal(f.calls.length,0);}
});
test('explicit approved prepare issues owner-bound scoped session then opaque ticket; no order id or auth in link',async()=>{
 const f=fixture();await f.ui.prepare.onclick();assert.deepEqual(f.calls.map(c=>c.action),['available','issue','prepare']);assert.equal(f.reads(),1);
 assert.equal(f.calls[1].headers.Authorization,'Bearer TEST_ONLY_OWNER');assert.equal(f.calls[2].headers['x-m810-order'],order);
 assert.equal(f.ui.link.hidden,false);assert.equal(f.ui.link.href,appIntent(opaque));assert.doesNotMatch(f.ui.link.href,new RegExp(order+'|'+auth+'|TEST_ONLY_OWNER'));assert.match(f.ui.link.href,/package=mm.tolimoli.printtest.adminlivepilot/);
 assert.equal(appIntent('not-a-ticket'), '');
 for(const x of f.timers.values())x.fn();assert.equal(f.ui.link.hidden,true);
});
test('Android ordinary Chrome uses canonical verified app link; pairing code is transient and one browser token is reused',async()=>{
 const f=fixture({standalone:false});await f.ui.pair.onclick();assert.deepEqual(f.calls.map(c=>c.action),['available','issue','pair']);assert.equal(f.ui.code.textContent,pairCode);assert.equal(f.ui.link.hidden,true);
 await f.ui.prepare.onclick();assert.equal(f.ui.code.textContent,'');assert.deepEqual(f.calls.map(c=>c.action),['available','issue','pair','available','prepare']);assert.equal(f.ui.link.href,canonical+'/m810-print/#'+opaque);
});
test('cancel, stale Waybill, disabled gate, and failed network do not expose handoff or pairing code',async()=>{
 for(const f of [fixture({allow:false}),fixture({changed:true}),fixture({gate:false}),fixture({failAction:'issue'}),fixture({failAction:'prepare'})]){await f.ui.prepare.onclick();assert.equal(f.ui.link.hidden,true);assert.equal(f.ui.code.textContent,'');}
 const declined=fixture({allow:false});await declined.ui.prepare.onclick();assert.equal(declined.calls.length,0);
 const stale=fixture({changed:true});await stale.ui.prepare.onclick();assert.equal(stale.calls.length,0);
});
test('identity changes mid-request or panel becomes stale: no ticket shown; no automatic retries',async()=>{
 const f=fixture({onCall:(action,x)=>{if(action==='prepare')x.setIdentity(null);}});await f.ui.prepare.onclick();assert.equal(f.ui.link.hidden,true);
 assert.equal(f.calls.filter(x=>x.action==='prepare').length,1);
 const g=fixture();g.setCurrent(false);await g.ui.pair.onclick();assert.equal(g.calls.length,0);
});
test('pairing does not depend on a stale order detail, prepare still does',async()=>{
 const f=fixture({changed:true});
 await f.ui.pair.onclick();
 assert.equal(f.ui.code.textContent,pairCode);
 assert.equal(f.reads(),0);
 await f.ui.prepare.onclick();
 assert.equal(f.ui.link.hidden,true);
 assert.match(f.ui.status.textContent,/Waybill/);
 assert.equal(f.calls.filter(c=>c.action==='prepare').length,0);
});
test('safe stage-specific diagnostic for available or issue failure; no auth tokens in status',async()=>{
 for(const action of ['available','issue','prepare']){
  const f=fixture({failAction:action});await f.ui.prepare.onclick();
  assert.equal(f.ui.link.hidden,true);
  assert.doesNotMatch(f.ui.status.textContent,/TEST_ONLY_OWNER|auth_|M810-c{32}/);
  assert.match(f.ui.status.textContent, action==='available'?/ဝန်ဆောင်မှု/:new RegExp('M810-'+action+'-404'));
 }
});
