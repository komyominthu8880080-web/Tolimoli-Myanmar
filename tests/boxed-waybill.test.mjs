import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderWaybillRaster} from '../qa-waybill.mjs';
const example={id:'ORD-20261222-QABOX',customer:'စမ်းသပ်သူ',phone:'09000000000',address:'စမ်းသပ်လမ်း၊ အမှတ် ၁၂၃၊ ရပ်ကွက် ၆၊ စမ်းသပ်မြို့နယ်',payment:'COD',status:'Pending',total:71000,
 items:['secret product'],paymentProof:'receipt',remark:'never print private remarks'};
function canvas(){
 const lines=[],rects=[],dividers=[];
 const ctx={measureText(s){return {width:Array.from(s).length*Number((this.font||'10').match(/\d+/)[0])*.47};},
  fillRect(){},strokeRect(...a){rects.push(a);},beginPath(){},moveTo(x,y){this.y=y;},lineTo(){},stroke(){dividers.push(this.y);},
  fillText(s,x,y){lines.push({s,x,y});}};
 const c={getContext:()=>ctx};
 return {c,doc:{createElement:()=>c,fonts:{ready:Promise.resolve()}},lines,rects,dividers};
}
test('boxed sample has symmetric margins, badge, wide amount box and discreet data at 512 and 576 dots',async()=>{
 for(const width of [512,576]){
  const h=canvas();
  assert.equal(await renderWaybillRaster(example,{widthDots:width},h.doc),h.c);
  const [x,_,w]=h.rects[0];
  assert.equal(x,width-x-w);assert.ok(x>=10&&x<=15);
  assert.ok(h.rects[1][2]>width*.67);
  assert.equal(h.dividers.length,7);
  const labels=h.lines.map(i=>i.s);
  for(const s of ['TOLIMOLI MYANMAR','100% DISCREET','Name:','Contact:','Address:','Total:','COD: 71,000 MMK','Discreet Parcel','Remark:','ID:'])
    assert.ok(labels.includes(s),s);
  assert.doesNotMatch(labels.join(' '),/secret product|receipt|private remarks/);
 }
});
test('long Burmese address grows, settlement removes COD, and oversize or cancelled output is rejected',async()=>{
 const normal=canvas(),long=canvas();
 await renderWaybillRaster(example,{widthDots:384},normal.doc);
 await renderWaybillRaster({...example,address:example.address.repeat(15),status:'COD Settled'},{widthDots:384},long.doc);
 assert.ok(long.c.height>normal.c.height);
 assert.ok(long.lines.some(x=>x.s==='DO NOT COLLECT'));assert.ok(!long.lines.some(x=>x.s.startsWith('COD:')));
 await assert.rejects(renderWaybillRaster(example,{widthDots:384,maxHeightDots:220},canvas().doc),/does not fit/);
 await assert.rejects(renderWaybillRaster({...example,status:'Cancelled'},{widthDots:576},canvas().doc),/cancelled/);
});
