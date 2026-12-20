import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const src=read('js/m810-daily.js');
const host='https://www.tolimolimyanmar.com', order='ORD-20261220-QA01', token='auth_1797775200000_'+'b'.repeat(64);
const link='shortcuts://run-shortcut?name=Tolimoli%20M810';
function init(userAgent='iPhone', origin=host, session=token) {
  const nodes={};
  for(const id of ['IosM810Panel','IosM810Link','DailyM810Panel','DailyM810Prepare','DailyM810Link','DailyM810Status']) {
    nodes[id]={hidden:true,removeAttribute(key){delete this[key];}};
  }
  let network=0;
  const w={getAdminToken:()=>session};
  vm.runInNewContext(src,{window:w,location:{origin},navigator:{userAgent},
    document:{getElementById:id=>nodes[id.slice(3)]},
    fetch(){network++;return Promise.resolve({ok:true,json:async()=>({available:true})});}});
  return {nodes,select:w.tlmDailyM810Order,requests:()=>network};
}
test('authorised iPhone link only launches local shortcut; no order data or requests',()=>{
  const {nodes,select,requests}=init();
  select(order);
  assert.equal(nodes.IosM810Panel.hidden,false);
  assert.equal(nodes.IosM810Link.href,link);
  assert.equal(new URL(link).searchParams.size,1);
  assert.equal(requests(),0);
  select(null);
  assert.equal(nodes.IosM810Panel.hidden,true);
  assert.equal(nodes.IosM810Link.href,undefined);
});
test('no link for missing session, preview host, desktop or invalid order',()=>{
  for(const [ua,origin,session,id] of [['iPhone',host,'',order],['iPhone','https://test.pages.dev',token,order],['Macintosh',host,token,order],['iPhone',host,token,'bad']]){
    const {nodes,select,requests}=init(ua,origin,session);
    select(id);
    assert.equal(nodes.IosM810Panel.hidden,true);
    assert.equal(nodes.IosM810Link.href,undefined);
    assert.equal(requests(),0);
  }
});
test('Android keeps its existing separate API flow',async()=>{
  const {nodes,select,requests}=init('Android');
  select(order);
  await new Promise(setImmediate);
  assert.equal(requests(),1);
  assert.equal(nodes.DailyM810Panel.hidden,false);
  assert.equal(nodes.IosM810Panel.hidden,true);
});
test('the isolated preview link matches the Dashboard link',()=>{
  assert.ok(read('m810-iphone-check/index.html').includes('href="'+link+'"'));
  assert.ok(read('index.html').includes('/js/m810-daily.js?v=4'));
});
