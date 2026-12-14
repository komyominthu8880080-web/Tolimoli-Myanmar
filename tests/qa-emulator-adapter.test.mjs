import test from 'node:test';
import assert from 'node:assert/strict';
import { createQaEmulatorAdapter } from '../lib/qa-emulator-adapter.js';
import { commitQaOrder } from '../lib/qa-order-transaction.js';
test('adapter uses fixed loopback target and conditional writes',async()=>{
 const calls=[];
 const adapter=createQaEmulatorAdapter(async(url,opts)=>{
 calls.push({url,opts});
 return opts.method==='PUT'?new Response(null,{status:412}):Response.json({shop_orders:{}},{headers:{ETag:'"v1"'}});
 });
 const {version}=await adapter.read();
 assert.equal(version,'"v1"');
 assert.equal(await adapter.compareAndSwap(version,{}),false);
 assert.ok(calls.every(c=>c.url==='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa'&&c.opts.redirect==='error'));
 assert.equal(calls[1].opts.headers['If-Match'],'"v1"');
});
test('real emulator concurrent order integration',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{a:{id:'P1',stock:5}},shop_orders:{}};
 const res=await fetch(url,{method:'PUT',body:JSON.stringify(seed),headers:{'Content-Type':'application/json'},redirect:'error'});
 assert.ok(res.ok);
 const adapter=createQaEmulatorAdapter();
 try {
 const results=await Promise.allSettled(['QA1','QA2'].map(id=>commitQaOrder(adapter,{id,items:[{id:'P1',qty:3}]})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const {snapshot}=await adapter.read();
 assert.equal(snapshot.shop_products.a.stock,2);
 assert.equal(Object.keys(snapshot.shop_orders).length,1);
 } finally {const cleanup=await fetch(url,{method:'DELETE',redirect:'error'});assert.ok(cleanup.ok);}
});

test('real emulator preserves unrelated records and rejects concurrent duplicate IDs',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{a:{id:'P1',stock:10}},shop_orders:{},unrelated:{keep:'fixture'}};
 const res=await fetch(url,{method:'PUT',body:JSON.stringify(seed),headers:{'Content-Type':'application/json'},redirect:'error'});
 assert.ok(res.ok);
 const adapter=createQaEmulatorAdapter();
 try {
   const order={id:'QA_DUP',items:[{id:'P1',qty:3}]};
   const results=await Promise.allSettled([commitQaOrder(adapter,order),commitQaOrder(adapter,order)]);
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
   const {snapshot}=await adapter.read();
   assert.equal(snapshot.shop_products.a.stock,7);
   assert.deepEqual(snapshot.shop_orders.QA_DUP,order);
   assert.deepEqual(snapshot.unrelated,seed.unrelated);
   assert.equal(Object.keys(snapshot.shop_orders).length,1);
 } finally {const cleanup=await fetch(url,{method:'DELETE',redirect:'error'});assert.ok(cleanup.ok);}
});

test('real emulator prevents concurrent wallet overspending',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaOrderWithWallet}=await import('../lib/qa-order-wallet-plan.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:10}},members:{m:{ownerUid:'qa1',wallet:5000}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const context={identity:{uid:'qa1'},memberKey:'m',debit:3000};
 try {
   const initial=await adapter.read();
   const orders=['QA_W1','QA_W2'].map(id=>({id,ownerUid:'qa1',items:[{id:'P',qty:2}]}));
   const plans=orders.map(order=>planQaOrderWithWallet(initial.snapshot,order,context));
   const results=await Promise.all(plans.map(plan=>adapter.compareAndSwap(initial.version,plan)));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.members.m.wallet,2000);
   assert.equal(final.snapshot.shop_products.p.stock,8);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.throws(()=>planQaOrderWithWallet(final.snapshot,orders[results.indexOf(false)],context));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator prevents concurrent points overspending with wallet and stock',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaOrderWithWallet}=await import('../lib/qa-order-wallet-plan.js');
 const {planPointsRedemption}=await import('../lib/qa-points-redemption.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:10}},members:{m:{ownerUid:'qa1',wallet:5000,points:100}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter(),identity={uid:'qa1'};
 const plan=(snapshot,order)=>{
   const next=planQaOrderWithWallet(snapshot,order,{identity,memberKey:'m',debit:1000});
   next.members.m=planPointsRedemption(next.members.m,identity,60,10,2000).member;
   return next;
 };
 try {
   const initial=await adapter.read();
   const orders=['QA_P1','QA_P2'].map(id=>({id,ownerUid:'qa1',items:[{id:'P',qty:2}]}));
   const results=await Promise.all(orders.map(order=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,order))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.members.m.points,40);
   assert.equal(final.snapshot.members.m.wallet,4000);
   assert.equal(final.snapshot.shop_products.p.stock,8);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.throws(()=>plan(final.snapshot,orders[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator enforces last coupon use with atomic order and stock',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {verifyCoupon}=await import('../lib/verify-coupon.js');
 const {planAtomicOrder}=await import('../lib/atomic-order-plan.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:10,price:1000}},shop_discounts:{c:{code:'SAVE',type:'fixed',val:100,limit:1,used:0}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const plan=(snapshot,id)=>{
   const benefit=verifyCoupon({catalog:snapshot.shop_discounts,code:'SAVE',subtotal:2000,delivery:0,today:'2026-12-14'});
   const next=planAtomicOrder(snapshot,{id,items:[{id:'P',qty:2}],subtotal:2000,discount:benefit.promotion,total:2000-benefit.promotion});
   next.shop_discounts.c.used=1;
   next.shop_discounts.c.usedCount=1;
   return next;
 };
 try {
   const initial=await adapter.read();
   const ids=['QA_C1','QA_C2'];
   const results=await Promise.all(ids.map(id=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,id))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.shop_discounts.c.used,1);
   assert.equal(final.snapshot.shop_products.p.stock,8);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.equal(Object.values(final.snapshot.shop_orders)[0].total,1900);
   assert.throws(()=>plan(final.snapshot,ids[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator reserves last inventory gift exactly once with paid stock',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {verifyQaFreeGift}=await import('../lib/qa-free-gift.js');
 const {eligibleGiftCampaign}=await import('../lib/qa-gift-campaign.js');
 const {planAtomicOrder}=await import('../lib/atomic-order-plan.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:10,price:50000},g:{id:'G',stock:1,price:1000}},campaign:{enabled:true,minSpend:50000,gifts:[{id:'G',tier:1}]}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const plan=(snapshot,id)=>{
   const subtotal=snapshot.shop_products.p.price;
   const items=[{id:'P',qty:1,price:subtotal},{id:'G',qty:1,price:0,isFreeGift:true}];
   const eligible=eligibleGiftCampaign({config:snapshot.campaign,netSubtotal:subtotal,paidItemCount:1,hasPromo:false});
   verifyQaFreeGift(items,eligible.map(g=>g.id));
   return planAtomicOrder(snapshot,{id,items,subtotal,total:subtotal});
 };
 try {
   const initial=await adapter.read();
   const ids=['QA_G1','QA_G2'];
   const results=await Promise.all(ids.map(id=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,id))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.shop_products.g.stock,0);
   assert.equal(final.snapshot.shop_products.p.stock,9);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.equal(Object.values(final.snapshot.shop_orders)[0].total,50000);
   assert.throws(()=>plan(final.snapshot,ids[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator prevents combo and standalone shared stock oversell',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {expandQaCombo}=await import('../lib/qa-combo.js');
 const {planAtomicOrder}=await import('../lib/atomic-order-plan.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:5},q:{id:'Q',stock:2}},combo:{price:5000,bundleItems:[{id:'P',qty:3},{id:'Q',qty:1}]}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const plan=(snapshot,id)=>{
   const combo=expandQaCombo(snapshot.combo,1);
   return planAtomicOrder(snapshot,{id,items:[...combo.items,{id:'P',qty:1}],comboSubtotal:combo.subtotal});
 };
 try {
   const initial=await adapter.read();
   const ids=['QA_B1','QA_B2'];
   const results=await Promise.all(ids.map(id=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,id))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.shop_products.p.stock,1);
   assert.equal(final.snapshot.shop_products.q.stock,1);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.throws(()=>plan(final.snapshot,ids[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator prevents concurrent duplicate payment reference claims',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaPayment}=await import('../lib/qa-payment.js');
 const {planAtomicOrder}=await import('../lib/atomic-order-plan.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{id:'P',stock:10,price:5000}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const plan=(snapshot,id,reference)=>{
   const payment=planQaPayment({method:'KBZPay',reference,slipUrl:'https://example.invalid/slip.png',orderId:id,claims:snapshot.paymentClaims});
   const next=planAtomicOrder(snapshot,{id,items:[{id:'P',qty:1}],total:5000,paymentStatus:payment.paymentStatus});
   next.paymentClaims??={};
   next.paymentClaims[payment.claimKey]=id;
   return next;
 };
 try {
   const initial=await adapter.read();
   const ids=['QA_PAY1','QA_PAY2'],refs=[' abc-123 ','ABC-123'];
   const results=await Promise.all(ids.map((id,i)=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,id,refs[i]))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   assert.equal(final.snapshot.shop_products.p.stock,9);
   assert.equal(Object.keys(final.snapshot.shop_orders).length,1);
   assert.equal(Object.keys(final.snapshot.paymentClaims).length,1);
   assert.equal(final.snapshot.paymentClaims['KBZPay:ABC-123'],ids[results.indexOf(true)]);
   assert.equal(Object.values(final.snapshot.shop_orders)[0].paymentStatus,'pending_review');
   assert.throws(()=>plan(final.snapshot,ids[results.indexOf(false)],refs[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator commits payment approval and audit event exactly once',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaPaymentApproval}=await import('../lib/qa-payment-approval.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_orders:{QA1:{id:'QA1',total:5000,paymentStatus:'pending_review'}},shop_products:{p:{stock:9}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const plan=(snapshot,uid)=>{
   const next=structuredClone(snapshot);
   const approved=planQaPaymentApproval(snapshot.shop_orders.QA1,{uid,admin:true},{confirmed:true,orderId:'QA1',amount:5000,currency:'MMK',reference:'QA_REF'},123);
   next.shop_orders.QA1=approved;
   next.paymentAudit??={};
   if(Object.hasOwn(next.paymentAudit,'QA1'))throw new Error('Existing approval audit');
   next.paymentAudit.QA1={orderId:'QA1',actor:uid,at:123,amount:5000,from:'pending_review',to:'verified_paid'};
   return next;
 };
 try {
   const initial=await adapter.read();
   const admins=['admin1','admin2'];
   const results=await Promise.all(admins.map(uid=>adapter.compareAndSwap(initial.version,plan(initial.snapshot,uid))));
   assert.equal(results.filter(Boolean).length,1);
   const final=await adapter.read();
   const winner=admins[results.indexOf(true)];
   assert.equal(final.snapshot.shop_orders.QA1.paymentStatus,'verified_paid');
   assert.equal(final.snapshot.shop_orders.QA1.paymentApprovedBy,winner);
   assert.equal(final.snapshot.paymentAudit.QA1.actor,winner);
   assert.equal(Object.keys(final.snapshot.paymentAudit).length,1);
   assert.equal(final.snapshot.shop_products.p.stock,9);
   assert.throws(()=>plan(final.snapshot,admins[results.indexOf(false)]));
 } finally {assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator restores cancellation inventory exactly once',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaCancellation}=await import('../lib/qa-cancellation.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{stock:3}},shop_orders:{QA1:{status:'pending',paymentStatus:'unpaid',reservations:[{key:'p',qty:2}]}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 try{
 const initial=await adapter.read();
 const admins=['a','b'];
 const results=await Promise.all(admins.map(uid=>adapter.compareAndSwap(initial.version,planQaCancellation(initial.snapshot,'QA1',{uid,admin:true},123))));
 assert.equal(results.filter(Boolean).length,1);
 const final=await adapter.read();
 assert.equal(final.snapshot.shop_products.p.stock,5);
 assert.equal(final.snapshot.shop_orders.QA1.status,'cancelled');
 assert.throws(()=>planQaCancellation(final.snapshot,'QA1',{uid:'a',admin:true},124));
 }finally{assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator records concurrent refund only once',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {planQaRefund}=await import('../lib/qa-refund.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 const seed={shop_products:{p:{stock:3}},shop_orders:{QA1:{total:5000,paymentStatus:'verified_paid'}}};
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(seed),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 const confirmation={confirmed:true,orderId:'QA1',amount:5000,currency:'MMK',reference:'REF1'};
 try{
 const initial=await adapter.read();
 const results=await Promise.all(['a','b'].map(uid=>adapter.compareAndSwap(initial.version,planQaRefund(initial.snapshot,'QA1',{uid,admin:true},confirmation,123))));
 assert.equal(results.filter(Boolean).length,1);
 const final=await adapter.read();
 assert.equal(final.snapshot.shop_products.p.stock,3);
 assert.equal(final.snapshot.shop_orders.QA1.paymentStatus,'refunded');
 assert.deepEqual(final.snapshot.refundClaims,{REF1:'QA1'});
 assert.throws(()=>planQaRefund(final.snapshot,'QA1',{uid:'a',admin:true},confirmation,124));
 }finally{assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});

test('real emulator chat concurrent append and ownership change',{skip:process.env.RUN_ATOMIC_EMULATOR_QA!=='1'},async()=>{
 const {createQaChatAdapter}=await import('../lib/qa-chat-adapter.js');
 const {handleQaChat}=await import('../lib/qa-chat-handler.js');
 const url='http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
 assert.ok((await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({chats:{QA1:{ownerUid:'a'}},unrelated:{keep:true}}),redirect:'error'})).ok);
 const adapter=createQaEmulatorAdapter();
 let n=0;
 const chat=createQaChatAdapter(adapter,()=> 'msg'+(++n));
 const send=(uid,text)=>handleQaChat(new Request('https://qa.invalid/chat',{method:'POST',body:JSON.stringify({sessionId:'QA1',text,role:'admin'})}),{...chat,identity:{uid},now:()=>123});
 try{
 assert.equal((await send('b','denied')).status,403);
 const results=await Promise.all([send('a','first'),send('a','second')]);
 assert.deepEqual(results.map(r=>r.status),[201,201]);
 const {snapshot,version}=await adapter.read();
 assert.equal(Object.keys(snapshot.chats.QA1.messages).length,2);
 assert.deepEqual(Object.values(snapshot.chats.QA1.messages).map(m=>m.text).sort(),['first','second']);
 assert.ok(Object.values(snapshot.chats.QA1.messages).every(m=>m.authorUid==='a'&&m.role==='customer'));
 assert.equal(snapshot.unrelated.keep,true);
 assert.equal(snapshot.chats.QA1.lastSender,'user');
 assert.equal(snapshot.chats.QA1.lastUpdate,123);
 assert.ok(['first','second'].includes(snapshot.chats.QA1.lastMessage));
 assert.ok(Object.values(snapshot.chats.QA1.messages).every(m=>m.sender==='user'&&m.timestamp===123));
 snapshot.chats.QA1.ownerUid='b';
 assert.equal(await adapter.compareAndSwap(version,snapshot),true);
 assert.equal(await chat.appendMessage('QA1','a',{ownerUid:'a',text:'stale'}),false);
 assert.equal(Object.keys((await adapter.read()).snapshot.chats.QA1.messages).length,2);
 }finally{assert.ok((await fetch(url,{method:'DELETE',redirect:'error'})).ok);}
});
