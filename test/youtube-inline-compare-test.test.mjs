import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {youtubeInlineCompareGate,TEST_ORIGIN} from '../server/youtube-inline-compare-test-gate.mjs';
import {onRequest} from '../functions/_middleware.js';
const path='/youtube-inline-compare-test', root=new URL('../',import.meta.url);
const files=['/youtube-inline-compare-test','/youtube-inline-compare-test.html','/youtube-inline-compare-test-assets/app.mjs','/youtube-inline-compare-test-assets/style.css'];
const env={APP_ENV:'rehearsal',BUSINESS_RELEASE_SCOPE:'tolimoli-business-rehearsal-v1',REHEARSAL_DB_ID:'5c0ad4a1-819d-40c3-987a-002508d5a7a2'};
const context=(url,method='GET',settings=env)=>({request:new Request(url,{method}),env:settings,next:()=>new Response('STATIC ONLY')});
for(const p of files)await test('exact isolated static route GET/HEAD '+p,async()=>{
 for(const method of ['GET','HEAD']){const c=context(TEST_ORIGIN+p,method);assert.equal(youtubeInlineCompareGate(c),true);assert.equal(await (await onRequest(c)).text(),'STATIC ONLY');}
 for(const c of [context('https://www.tolimolimyanmar.com'+p),context(TEST_ORIGIN+p+'?x=1'),context(TEST_ORIGIN+p,'POST'),context(TEST_ORIGIN+p,'GET',{...env,APP_ENV:'production'}),context(TEST_ORIGIN+p,'GET',{...env,REHEARSAL_DB_ID:'other'}),context(TEST_ORIGIN+p,'GET',{...env,TLM_BUSINESS_DB:{prepare(){throw Error('forbidden')}}})]){
  assert.equal(youtubeInlineCompareGate(c),false);assert.equal((await onRequest(c)).status,404);
 }
});
await test('unrelated middleware untouched and no new API',()=>{assert.equal(youtubeInlineCompareGate(context(TEST_ORIGIN+'/')),null);assert.equal(youtubeInlineCompareGate(context(TEST_ORIGIN+'/api/youtube-inline-compare-test')),null);});
const headers=await readFile(new URL('public/_headers',root),'utf8');
await test('only two exact HTML route CSP overrides, frozen two provider origins and no connection/API',()=>{
 const rules=headers.split(/\n(?=\/)/g);const custom=rules.filter(x=>x.startsWith(path)&&!x.startsWith(path+'-assets'));
 assert.equal(custom.length,2);for(const rule of custom){assert.match(rule,/! Content-Security-Policy/);assert.match(rule,/default-src 'none'/);assert.match(rule,/frame-src https:\/\/www.youtube-nocookie.com https:\/\/www.youtube.com;/);assert.match(rule,/connect-src 'none'/);assert.match(rule,/frame-ancestors 'none'/);assert.match(rule,/form-action 'none'/);assert.doesNotMatch(rule,/accounts\.google\.com|https:\/\/\*/);}
 assert.equal(rules.filter(r=>r.includes('frame-src https://www.youtube-nocookie.com https://www.youtube.com;')).length,2);
});
const html=await readFile(new URL('public/youtube-inline-compare-test.html',root),'utf8'),source=await readFile(new URL('public/youtube-inline-compare-test-assets/app.mjs',root),'utf8');
await test('no preloaded iframe or default video, no persisted data or auth',()=>{assert.doesNotMatch(html,/<iframe|value=|https:\/\/www\.youtube/i);assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|CookieManager|document\.cookie|window\.open)\b/);assert.match(html,/id="authorized" type="checkbox"/);});
function fixture(origin=TEST_ORIGIN,pathname=path,search=''){
 const nodes=new Map(),created=[];for(const id of ['video','authorized','auto','private','standard','consent','agree','cancel','player','close','status'])nodes.set(id,{id,value:'',checked:false,hidden:id==='consent',disabled:false,children:[],events:{},addEventListener(k,v){this.events[k]=v;},replaceChildren(){this.children=[];},append(f){this.children.push(f);created.push(f);}});
 const document={getElementById:id=>nodes.get(id),createElement(tag){assert.equal(tag,'iframe');return{attrs:{},setAttribute(k,v){this.attrs[k]=v;}}}};
 const sandbox={document,location:{origin,pathname,search,hash:''},URL,console};
 vm.runInNewContext(source.replace('export function videoId','function videoId')+'; globalThis.testId=videoId;',sandbox);
 const n=id=>nodes.get(id),click=id=>n(id).onclick(),set=(id,v,prop='value')=>{n(id)[prop]=v;n(id).events[prop==='value'?'input':'change']();};
 return {n,click,set,created,id:sandbox.testId};
}
const fake='FIXTUREabcd';
await test('URL strict validation and canonical ID extraction',()=>{
 const f=fixture();
 for(const url of [fake,'https://youtu.be/'+fake+'?si=discard','https://www.youtube.com/watch?v='+fake+'&t=30','https://m.youtube.com/shorts/'+fake,'https://www.youtube-nocookie.com/embed/'+fake])assert.equal(f.id(url),fake);
 for(const x of ['','https://youtube.com.evil.test/watch?v='+fake,'http://youtube.com/watch?v='+fake,'https://u:p@youtube.com/watch?v='+fake,'https://youtube.com:444/watch?v='+fake,'https://youtu.be/'+fake+'/suffix','https://www.youtube.com/watch?v='+fake+'&v=ABCDEFGHIJK','https://example.com/video','https://youtu.be/invalid'])assert.equal(f.id(x),null);
});
await test('requires viewer authorization; modes keep the same isolation; standard explicit consent per selection',()=>{
 const f=fixture();
 assert.equal(f.n('private').disabled,true);f.click('private');f.click('standard');f.click('agree');assert.equal(f.created.length,0);
 f.set('video','https://youtu.be/'+fake+'?si=PRIVATE_PARAMETER');f.click('private');assert.equal(f.created.length,0);f.set('authorized',true,'checked');assert.equal(f.n('private').disabled,false);
 f.click('standard');assert.equal(f.n('consent').hidden,false);assert.equal(f.created.length,0);f.click('cancel');f.click('agree');assert.equal(f.created.length,0);
 f.click('private');assert.equal(f.created.length,1);assert.equal(f.n('player').children.length,1);
 let v=f.created[0],u=new URL(v.src);assert.equal(u.origin,'https://www.youtube-nocookie.com');assert.equal(u.searchParams.get('origin'),TEST_ORIGIN);assert.equal(u.searchParams.get('autoplay'),'0');assert.equal(u.searchParams.get('playsinline'),null);assert.doesNotMatch(u.href,/PRIVATE_PARAMETER/);assert.equal(v.referrerPolicy,'strict-origin-when-cross-origin');assert.equal(v.attrs.sandbox,'allow-scripts allow-same-origin allow-presentation');assert.equal(v.attrs.allow,'fullscreen; encrypted-media');
 f.click('standard');assert.equal(f.n('player').children.length,0);assert.equal(f.created.length,1);f.click('agree');assert.equal(f.created.length,2);v=f.created[1];u=new URL(v.src);assert.equal(u.origin,'https://www.youtube.com');assert.equal(u.searchParams.get('autoplay'),'0');assert.equal(v.referrerPolicy,'strict-origin-when-cross-origin');assert.equal(v.attrs.sandbox,'allow-scripts allow-same-origin allow-presentation');
 f.click('close');assert.equal(f.n('player').children.length,0);f.click('agree');assert.equal(f.created.length,2);f.click('standard');f.set('video','ABCDEFGHIJK');f.click('agree');assert.equal(f.created.length,2);
});
await test('optional exact gesture parameters only after authorization and current consent; no extra iframe',()=>{
 const f=fixture();f.set('video',fake);f.set('authorized',true,'checked');f.set('auto',true,'checked');assert.equal(f.created.length,0);f.click('private');
 for(const standard of [false,true]){if(standard){f.click('standard');assert.equal(f.n('player').children.length,0);f.click('agree');}
 const v=f.created.at(-1),u=new URL(v.src);assert.equal(u.origin,standard?'https://www.youtube.com':'https://www.youtube-nocookie.com');assert.equal(u.searchParams.get('autoplay'),'1');assert.equal(u.searchParams.get('playsinline'),'1');assert.equal(v.attrs.allow,'fullscreen; encrypted-media; autoplay');assert.equal(f.n('player').children.length,1);}
 f.set('authorized',false,'checked');assert.equal(f.n('player').children.length,0);f.click('private');assert.equal(f.created.length,2);
});
await test('client origin and exact route guard fails closed',()=>{
 for(const f of [fixture('https://www.tolimolimyanmar.com'),fixture(TEST_ORIGIN,'/'),fixture(TEST_ORIGIN,path,'?x=1')]){f.set('video',fake);f.set('authorized',true,'checked');f.click('private');f.click('standard');f.click('agree');assert.equal(f.created.length,0);assert.equal(f.n('private').disabled,true);}
});
