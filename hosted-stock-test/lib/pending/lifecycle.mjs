import schema from './schema.mjs';
import {boundedAdmin} from './bounded-admin.mjs';
import {BOUNDED_ORIGIN} from './bounded-checkout.mjs';
import {LEGACY_TEST_SCOPE} from './legacy-atomic.mjs';
import {boundedRead} from './bounded-read.mjs';
import {boundedPrivateChat} from './bounded-private-chat.mjs';
const scope='tolimoli-stock-test-20261222-dedicated-v1',database='f2613dde-8420-423c-afdb-843c2016b5fa',reply=(status,body)=>({status,body});
const p='QA_DEFERRED_P',cod='QA-DEFERRED-COD',closed='QA-DEFERRED-HISTORY',prepaid='QA-DEFERRED-PAY',returnOld='QA-DEFERRED-RETURN',untouched='QA-DEFERRED-UNCHANGED',ids=[cod,closed,prepaid,returnOld,untouched],variantKey='';
const source=id=>({id,status:'Pending',payment:id===prepaid?'KBZPay':'COD',total:123000,items:[{id:p,sku:'QA-DEFERRED-SKU',color:'',qty:2}]});
const cmd=(id,type,orderId,expectedVersion,extra={})=>({id:'QA-DEFERRED-'+id,type,orderId,expectedVersion,evidence:'Test owner verified synthetic evidence only',...extra});
const enroll={physicalStatus:'packed',paymentReview:'uncollected_cod',openingTreatment:'counted_and_reserve_now',priorReturnsConfirmedNone:true};
const actions=[
 [cmd('EARLY','legacy_dispatch',cod,-1),'legacy_enrollment_required'],
 [cmd('BAD-ENROLL','legacy_enroll',cod,-1,{...enroll,priorReturnsConfirmedNone:false}),'legacy_physical_status_unverified'],
 [cmd('ENROLL','legacy_enroll',cod,-1,enroll)],
 [cmd('DISPATCH','legacy_dispatch',cod,0)],
 [cmd('INTAKE','legacy_return_intake',cod,1,{reason:'buyer_refused',rows:[{productId:p,variantKey,sellable:1,damaged:1}]})],
 [cmd('CLOSE','legacy_close_uncollected_return',cod,2,{confirmedNoRefundDue:true})],
 [cmd('OLD-CLOSE-BLOCK','legacy_close_historical',closed,-1,{resolution:'settled_before_opening',confirmedPreviouslyAccounted:false}),'legacy_historical_resolution_unverified'],
 [cmd('OLD-CLOSE','legacy_close_historical',closed,-1,{resolution:'settled_before_opening',confirmedPreviouslyAccounted:true})],
 [cmd('OLD-RET','legacy_close_historical',returnOld,-1,{resolution:'returned_before_opening',confirmedPreviouslyAccounted:true})],
 [cmd('PAY-ENROLL','legacy_enroll',prepaid,-1,{physicalStatus:'packed',paymentReview:'payment_review',openingTreatment:'excluded_from_opening',priorReturnsConfirmedNone:true})],
 [cmd('PAY-DISPATCH-BLOCK','legacy_dispatch',prepaid,0),'legacy_payment_review_required'],
 [cmd('PAY-BAD','legacy_verify_payment',prepaid,0,{provider:'KBZPay',receivedAmount:1,reference:'QA-TEST-BAD-REF'}),'legacy_payment_review_required'],
 [cmd('PAY-VERIFY','legacy_verify_payment',prepaid,0,{provider:'KBZPay',receivedAmount:123000,reference:'QA-DEFERRED-PAY-REF'})],
 [cmd('PAY-DISPATCH','legacy_dispatch',prepaid,1)]
];
export async function pendingLifecycle({db,env,actor,input,now=Date.now()}){
 if(env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==scope||env.STOCK_TEST_DATABASE_ID!==database||!['owner','shopper'].includes(actor?.role)||!input||typeof input!=='object'||Array.isArray(input))return reply(403,{ok:false,code:'test_identity_required'});
 try{
  const marker=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();
  if(marker.results.length!==1||marker.results[0].marker!==scope)return reply(503,{ok:false,code:'test_database_required'});
  if(input.type==='role'&&Object.keys(input).length===1)return reply(200,{ok:true,role:actor.role});
  const read=command=>boundedRead({db,actor:{...actor,scope:LEGACY_TEST_SCOPE,...(actor.role==='shopper'?{memberCode:'QA_MEMBER_SELF',memberOwnershipVerified:true}:{})},command});
  const chat=command=>boundedPrivateChat({db,actor:{...actor,scope:LEGACY_TEST_SCOPE},command,now});
  const historySha='b'.repeat(64);
  if(input.type==='setup'&&Object.keys(input).length===1&&actor.role==='owner'){
   const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bp_%'").all();
   if(existing.results.length){const r=await db.prepare('SELECT source_sha FROM bp_opening_receipt').first();return reply(r?.source_sha===historySha?409:503,{ok:false,code:r?.source_sha===historySha?'already_initialized':'setup_unconfirmed'});}
   const rows=schema.map(q=>db.prepare(q));
   for(const [kind,key,body] of [['product',p,{id:p,sku:'QA-DEFERRED-SKU',name:'Synthetic product',price:60000,cost:25000}],['member','QA_MEMBER_SELF',{name:'Synthetic member',phone:'09000000000',walletCredit:0,points:0}],['member','QA_MEMBER_OTHER',{name:'Other synthetic member',phone:'09000000001',walletCredit:0,points:0}],['config','shop_member_config',{}],['config','shop_vip_config',{enabled:false}]])rows.push(db.prepare('INSERT INTO bp_documents VALUES(?,?,0,?)').bind(kind,key,JSON.stringify(body)));
   rows.push(db.prepare('INSERT INTO bp_stock VALUES(?,?,0,0)').bind(p,variantKey));
   for(const id of ids)rows.push(db.prepare('INSERT INTO bp_orders VALUES(?,?,1)').bind(id,JSON.stringify(source(id))));
   const reviews=ids.map(orderId=>({orderId,disposition:'deferred_pending',evidence:'Test only: unresolved old status preserved; no historical movement'}));
   rows.push(db.prepare('INSERT INTO bp_opening_stage VALUES(1,?,1,?)').bind(historySha,JSON.stringify(ids)));
   rows.push(db.prepare('INSERT INTO bp_opening_receipt VALUES(1,?,?,?,?,?)').bind(historySha,actor.uid,now,JSON.stringify([{productId:p,variantKey,qty:10}]),JSON.stringify(reviews)));
   await db.batch(rows);return reply(200,{ok:true,steps:actions.length,openingStock:10,history:ids.length});
  }
  const opening=await db.prepare('SELECT source_sha FROM bp_opening_receipt').first();if(opening?.source_sha!==historySha)return reply(503,{ok:false,code:'setup_required'});
  if(input.type==='step'&&Object.keys(input).length===2&&actor.role==='owner'&&Number.isSafeInteger(input.index)&&input.index>=0&&input.index<actions.length){
   const [command,rejection]=actions[input.index];const r=await boundedAdmin({db,actor:{...actor,scope:LEGACY_TEST_SCOPE},origin:BOUNDED_ORIGIN,mode:'isolated-test',command,now});
   const receipt=rejection?await db.prepare('SELECT id FROM bp_admin_receipts WHERE id=?').bind(command.id).first():null;
   const passed=rejection?!r.ok&&!receipt&&(r.code===rejection||r.code==='legacy_order_changed'):r.ok;
   return reply(passed?200:409,{ok:passed,step:input.index+1,expectedRejected:!!rejection,code:r.code??null,replayed:r.replayed??false});
  }
  if(input.type==='result'&&Object.keys(input).length===1&&actor.role==='owner'){
   const totals=await db.prepare('SELECT (SELECT count(*) FROM bp_opening_receipt) opening,(SELECT count(*) FROM bp_orders WHERE historical=1) historical,(SELECT count(*) FROM bp_admin_receipts) receipts,(SELECT count(*) FROM bp_payment_evidence) paymentEvidence,(SELECT qty FROM bp_stock WHERE product_id=?) stock').bind(p).first();
   const raw=await db.prepare('SELECT body FROM bp_orders ORDER BY id').all(),preserved=raw.results.length===ids.length&&raw.results.every(x=>{const o=JSON.parse(x.body);return JSON.stringify(o)===JSON.stringify(source(o.id));});
   const page=await read({type:'orders_page',limit:10}),byId=id=>page.rows?.find(x=>x.id===id);
   const ownerMembers=await read({type:'admin_members_page',limit:10}),ownerCannotImpersonate=await read({type:'member_self'});
   const pass=preserved&&totals.opening===1&&totals.historical===5&&totals.receipts===9&&totals.paymentEvidence===1&&totals.stock===9&&byId(untouched)?.status==='Pending'&&byId(closed)?.historicalResolution===true&&byId(returnOld)?.historicalReturnUnquantified===true&&byId(cod)?.returnSellable===1&&byId(cod)?.returnDamaged===1&&ownerMembers.ok&&ownerMembers.rows.length===2&&!ownerCannotImpersonate.ok;
   return reply(pass?200:409,{ok:pass,...totals,preserved,untouchedPending:byId(untouched)?.status==='Pending',memberOwnerRead:ownerMembers.ok,actualTransfer:false});
  }
  if(input.type==='shopper-check'&&Object.keys(input).length===1&&actor.role==='shopper'){
   const own=await read({type:'member_self'}),other=await read({type:'member_self',code:'QA_MEMBER_OTHER'}),directory=await read({type:'admin_members_page',limit:5}),self=await chat({type:'chat_self'});
   if(!own.ok||other.ok||directory.ok||!self.ok)return reply(409,{ok:false,code:'shopper_isolation_failed'});
   const foreign='QA-CHAT-'+'0'.repeat(64),denied=await chat({type:'chat_read',threadId:foreign,after:0,limit:5});
   const text='Synthetic message only',message={type:'chat_send',id:'QA-HOSTED-TEST-SHOPPER-MESSAGE',threadId:self.threadId,text};
   const a=await chat(message),b=await chat(message),history=await chat({type:'chat_read',threadId:self.threadId,after:0,limit:10});
   const pass=!denied.ok&&a.ok&&b.replayed===true&&history.ok&&history.rows.filter(x=>x.id===message.id).length===1;
   return reply(pass?200:409,{ok:pass,actualRole:'shopper',ownMember:own.ok,otherMemberBlocked:!other.ok,ownerDirectoryBlocked:!directory.ok,foreignChatBlocked:!denied.ok,messageOnce:pass});
  }
  if(input.type==='owner-chat-check'&&Object.keys(input).length===1&&actor.role==='owner'){
   const list=await chat({type:'chat_list',after:'',limit:10});
   if(!list.ok||list.rows.length!==1)return reply(409,{ok:false,code:'authenticated_shopper_first_required'});
   const threadId=list.rows[0].id,history=await chat({type:'chat_read',threadId,after:0,limit:10});
   const message={type:'chat_send',id:'QA-HOSTED-TEST-OWNER-MESSAGE',threadId,text:'Synthetic owner reply only'};
   const a=await chat(message),b=await chat(message);
   const pass=history.ok&&history.rows.some(x=>x.sender==='user')&&a.ok&&b.replayed===true;
   return reply(pass?200:409,{ok:pass,actualRole:'owner',shopperMessage:history.ok,replyOnce:pass});
  }
  return reply(403,{ok:false,code:'test_command_forbidden'});
 }catch{return reply(503,{ok:false,code:'pending_lifecycle_unconfirmed'});}
}
