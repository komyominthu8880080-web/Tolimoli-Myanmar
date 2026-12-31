import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waybillFields as pilotFields,renderWaybillRaster as pilotRaster} from '../lib/m810-waybill-raster.mjs';
import {waybillFields as serverFields,renderWaybillRaster as serverRaster} from '../server/m810/lib/m810-waybill-raster.mjs';
const order={id:'ORD-20261231-'+'a'.repeat(32),displayId:'ORD-20261231-0042',customer:'စမ်းသပ်သူ',address:'စမ်းသပ်လမ်း၊ အမှတ် ၆၊ ရပ်ကွက် ၁၂',phone:'09000000000',phone2:'09000000001',township:'စမ်းသပ်မြို့နယ်',deliveryService:'TEST Deli',trackingNumber:'TEST-TRACK-42',serverVerifiedAt:Date.UTC(2026,11,31,4,30),status:'Pending',payment:'COD',total:71000,items:[{sku:'NEVER PRINT'}],specialNote:'PRIVATE NOTE',paymentProof:'PRIVATE PROOF'};
for(const [label,fields,render] of [['pilot',pilotFields,pilotRaster],['server',serverFields,serverRaster]]){
 test(`${label} M810 fields use two optional exact contacts and only authorized shipping projection`,()=>{
  const rows=Object.fromEntries(fields(order));assert.equal(rows['ဖုန်း 1'],order.phone);assert.equal(rows['ဖုန်း 2'],order.phone2);assert.equal(rows['Order ID'],order.displayId);assert.equal(rows.Date,'31-12-2026 · 11:00 MMT');assert.equal(rows.Tracking,'TEST-TRACK-42');assert.equal(rows['ကောက်ခံရန်'],'COD: 71,000 MMK');assert.equal(rows.Product,'Discreet Parcel');assert.doesNotMatch(JSON.stringify(rows),/NEVER PRINT|PRIVATE NOTE|PRIVATE PROOF/);
  assert.ok(!Object.hasOwn(Object.fromEntries(fields({...order,phone2:undefined})),'ဖုန်း 2'));
  for(const phone2 of ['abc',123456789,'---------'])assert.throws(()=>fields({...order,phone2}),/second phone/);
  assert.equal(Object.fromEntries(fields({...order,payment:'WavePay',busGate:'TEST Gate'}))['ကောက်ခံရန်'],'DO NOT COLLECT');
  assert.match(JSON.stringify(fields({...order,payment:'WavePay',busGate:'TEST Gate'})),/ကားတန်ဆာခ/);
 });
 test(`${label} M810 raster has PS brand, exact collect/phone labels and bounded print`,async()=>{
  let canvas;
  const ctx={text:[],measureText:s=>({width:[...s].length*11}),fillRect(){},strokeRect(){},fillText(s){this.text.push(s);}};
  const doc={fonts:{ready:Promise.resolve()},createElement(){canvas={getContext:()=>ctx};return canvas;}};
  await render(order,{widthDots:576},doc);assert.equal(canvas.width,576);assert.ok(canvas.height<=2048);const text=ctx.text.join(' ');for(const v of ['PS ONLINE SHOP','COD: 71,000 MMK','09000000000','09000000001','Discreet Parcel'])assert.ok(text.includes(v),v);assert.doesNotMatch(text,/TOLIMOLI MYANMAR|NEVER PRINT|PRIVATE NOTE/);
  await assert.rejects(render({...order,address:order.address.repeat(50)},{widthDots:576,maxHeightDots:500},doc),/too long|does not fit/);
 });
}
