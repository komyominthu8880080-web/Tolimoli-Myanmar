import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pilotRead,LIVE,projectPrintable} from '../lib/m810-live-pilot.mjs';
import {waybillFields} from '../lib/m810-waybill-raster.mjs';

const zero=Date.parse('2026-12-20T14:00:00Z');
const device='a'.repeat(48);
const C={M810_PILOT_ENABLED:'1', M810_PILOT_EXPIRES_AT:'2026-12-20T15:00:00Z',
 M810_PILOT_ORDER_IDS:'ORDER-TEST-01,ORDER-TEST-02',M810_PILOT_DEVICE_SHA256:createHash('sha256').update(device).digest('hex'),
 M810_PILOT_DB_URL:'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app',FIREBASE_DB_SECRET:'PLACEHOLDER'};
const row={id:'ORDER-TEST-01', total:71234,customer:'စမ်းသပ်သူ',address:'စမ်းသပ်လမ်း',phone:'09000000000',
 payment:'COD', status:'Pending', items:[{sku:'PRIVATE'}], paymentProof:'PRIVATE', specialNote:'PRIVATE'};
const headers={'x-m810-order':row.id,'x-m810-device':device,
 'x-admin-token':'auth_1797775200000_'+'b'.repeat(64)};
const paths=[];
const fixture=async (target, options)=>{
 assert.equal(options.redirect,'manual');
 assert.equal(options.cache,'no-store');
 assert.equal(target.origin,C.M810_PILOT_DB_URL);
 paths.push(target.pathname);
 return Response.json(target.pathname==='/shop_admin_pin.json'?'mock-pin':row);
};
async function app({env=C,h=headers,uri=LIVE+'/api/m810-pilot',method='GET',verifyAdmin=async()=>true,now=()=>zero}={}) {
 return pilotRead({env,request:new Request(uri,{headers:h,method})},{now,verifyAdmin,fetcher:fixture});
}
test('No upstream traffic for disabled, wrong host, excessive scope, expired or missing config',async()=>{
 for(const setup of [
  {env:{...C,M810_PILOT_ENABLED:'0'}},{uri:'https://test.pages.dev/api/m810-pilot'},
  {env:{...C,FIREBASE_DB_SECRET:''}},{env:{...C,FIREBASE_DB_URL:'https://other.example'}}, {env:{...C,M810_PILOT_DB_URL:''}},
  {env:{...C,M810_PILOT_ORDER_IDS:'ORDER-A,ORDER-B,ORDER-C'}},{now:()=>zero+3600001},
  {env:{...C,M810_PILOT_EXPIRES_AT:'2026-12-21T15:00:00Z'}},
  {uri:LIVE+'/api/m810-pilot?wildcard=true'},
 ]) assert.equal((await app(setup)).status,404);
 assert.deepEqual(paths,[]);
});
test('Off-list order, incorrect device and plaintext admin PIN fail closed',async()=>{
 for(const [name,value] of [['x-m810-order','ORDER-TEST-03'],['x-m810-device','c'.repeat(48)],['x-admin-token','plain']])
  assert.equal((await app({h:{...headers,[name]:value}})).status,404);
 assert.equal((await app({method:'PUT'})).status,405);
 assert.deepEqual(paths,[]);
});
test('Expired/invalid admin authorization never reads an order',async()=>{
 assert.equal((await app({verifyAdmin:async()=>false})).status,404);
 assert.deepEqual(paths.splice(0),['/shop_admin_pin.json']);
});
test('Valid call reads exactly the selected child and returns only printable fields',async()=>{
 const got=await app();assert.equal(got.status,200);assert.match(got.headers.get('cache-control'),/no-store/u);
 assert.deepEqual(paths.splice(0),['/shop_admin_pin.json','/shop_orders/ORDER-TEST-01.json']);
 const {order}=await got.json();
 assert.deepEqual(Object.keys(order).sort(),['address','customer','id','payment','phone','status','total']);
 assert.match(JSON.stringify(waybillFields(order)),/COD: 71,234 MMK/u);
});
test('Known prepaid and settled COD never collect; invalid/cancelled or stale IDs fail closed',()=>{
 for(const edited of [{payment:'KBZPay'},{status:'COD Settled'}]) {
   assert.match(JSON.stringify(waybillFields(projectPrintable({...row,...edited},row.id))),/DO NOT COLLECT/u);
 }
 for(const edited of [{status:'Cancelled'},{total:null},{id:'WRONG'},{phone:'0900****999'},{payment:'UNKNOWN'}]) {
   assert.equal(projectPrintable({...row,...edited},row.id),null);
 }
});

test('Older Workers accept manual redirect mode; neither Firebase read follows any redirect',async()=>{
 for(const stage of ['pin','order']){
  const calls=[];
  const response=await pilotRead({env:C,request:new Request(LIVE+'/api/m810-pilot',{headers})},{
   now:()=>zero,verifyAdmin:async()=>true,
   fetcher:async (target,opts)=>{
     if(opts.redirect==='error') throw new TypeError('Unsupported redirect mode');
     assert.equal(opts.redirect,'manual');
     assert.equal(opts.method,'GET');
     assert.equal(opts.cache,'no-store');
     assert.equal(target.origin,C.M810_PILOT_DB_URL);
     calls.push(target.pathname);
     if(stage==='pin'||calls.length===2)return new Response(null,{status:302,headers:{Location:'https://example.invalid/'}});
     return Response.json('mock-pin');
   }
  });
  assert.equal(response.status,503);
  assert.deepEqual(calls,stage==='pin'?['/shop_admin_pin.json']:['/shop_admin_pin.json','/shop_orders/ORDER-TEST-01.json']);
  assert.deepEqual(await response.json(),{error:'Pilot temporarily unavailable'});
 }
});
