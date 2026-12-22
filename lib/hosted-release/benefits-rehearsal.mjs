// Only reachable through the verified Test Preview owner entrypoint.
// Uses new bqa_ tables, never the existing rqa_ or stock QA rows.
import {statements} from './schema.mjs';
import {benefitsStatements} from './benefits-schema.mjs';
import {walletStatements} from './wallet-schema.mjs';
import {releaseCheckoutQa} from './service.mjs';

export const benefitsTestOrigin='https://tolimoli-release.test.invalid';
const fixture='fixture-benefits-shopper';
export const benefitsFixtureOrderId='QA-STK-HOSTED-BENEFITS-01';
const origin=benefitsTestOrigin,id=benefitsFixtureOrderId;
const stageNames=['benefits_init','benefits_quote','benefits_place','benefits_return'];
const cart={catalogRevision:1,payment:'PREPAID',deliveryServiceId:'QA-YANGON',
 items:[{id:'QA-PACK',qty:1},{id:'QA-LOTION',color:'rose',qty:1}],couponCode:'QA-PROMO10',focGift:{id:'QA-BOX'},useWallet:true};
const expect=(v,code)=>{if(!v)throw Error(code);};
async function marker(db,table){
 const values=(await db.prepare('SELECT marker FROM '+table+' LIMIT 2').all()).results;
 return values.length===1?values[0].marker:null;
}
async function init(db,includePacking){
 let initialized=false;
 try{initialized=await marker(db,'bqa_tlm_stock_scope')==='tolimoli-release-qa-v1';}catch{}
 if(initialized)return;
 const ddl=[...[...statements.slice(0,24),...(includePacking?statements.slice(32):[])].map(s=>s.replace(/\brqa_/g,'bqa_')),...walletStatements.map(s=>s.replace(/\bwqa_/g,'bqa_')),...benefitsStatements,
  "INSERT INTO bqa_qa_vip_profiles(uid,bps,free_delivery) VALUES ('fixture-benefits-shopper',300,0);",
  "INSERT INTO bqa_qa_coupon_policy(code,kind,value,expires_at,max_uses) VALUES ('QA-PROMO10','percent_items',1000,4102444800000,1);",
  "INSERT INTO bqa_qa_wallet_accounts(uid,balance) VALUES ('fixture-benefits-shopper',2000);"];
 try{
  const result=await db.batch(ddl.map(s=>db.prepare(s)));
  expect(result.length===ddl.length&&result.every(x=>x.success),'wallet_schema_not_confirmed');
 }catch{
  // A concurrent request may have committed the same atomic initializer first.
  expect(await marker(db,'bqa_tlm_stock_scope')==='tolimoli-release-qa-v1','wallet_schema_not_confirmed');
 }
 expect(await marker(db,'bqa_tlm_stock_scope')==='tolimoli-release-qa-v1','wallet_schema_not_confirmed');
}
export async function hostedBenefits({db,actor,now,stage,expectedTotal,includePacking=false,returnVersion=0}){
 if(actor?.role!=='owner')return {status:403,body:{ok:false,code:'owner_required'}};
 if(!stageNames.includes(stage))return {status:400,body:{ok:false,code:'invalid_stage'}};
 const ok=(extra={})=>({status:200,body:{ok:true,stage,...extra}});
 const testDb={prepare:sql=>db.prepare(sql.replace(/\brqa_/g,'bqa_'))};
 try{
  expect(await marker(db,'tlm_stock_scope')==='tolimoli-stock-qa-v1','wrong_preview_binding');
  if(stage==='benefits_init'){await init(db,includePacking);return ok();}
  expect(await marker(db,'bqa_tlm_stock_scope')==='tolimoli-release-qa-v1','wallet_schema_not_confirmed');
  async function invoke(input,role='shopper'){
   const headers={'Content-Type':'application/json',Origin:origin};
   if(input.id)headers['Idempotency-Key']=input.id;
   const r=await releaseCheckoutQa({request:new Request(origin+'/api/orders',{method:'POST',headers,body:JSON.stringify(input)}),
    env:{APP_ENV:'test',TLM_RELEASE_QA_MODE:'checkout-release-rehearsal',TLM_RELEASE_QA_DB:testDb,TLM_RELEASE_QA_BENEFITS:true},
    verifyTestActor:async()=>({role,uid:role==='shopper'?fixture:'fixture-benefits-owner',environment:'checkout-release-rehearsal'}),
    clock:()=>now});
   return {...await r.json(),http:r.status};
  }
  const status=async()=>db.prepare('SELECT balance,version FROM bqa_qa_wallet_accounts WHERE uid=?').bind(fixture).first();
  const snapshot=async()=>db.prepare('SELECT SUM(qty) AS units FROM bqa_return_stock').first();
  const events=async()=>db.prepare('SELECT kind,amount FROM bqa_qa_wallet_events WHERE order_id=? ORDER BY kind').bind(id).all();
  if(stage==='benefits_quote'){
   const existing=await invoke({type:'lookup',id});
   const q=existing.http===200?existing.receipt:(await invoke({...cart,type:'quote'})).quote;
   expect(q?.subtotal===41000&&q.deliveryFee===3000&&q.walletApplied===2000&&q.vipDiscount===1230&&q.couponItems===4100&&q.total===36670,'benefits_quote_changed');
   return ok({subtotal:q.subtotal,deliveryFee:q.deliveryFee,vipDiscount:q.vipDiscount,couponItems:q.couponItems,walletApplied:q.walletApplied,total:q.total});
  }
  if(stage==='benefits_place'){
   if(expectedTotal!==36670)return {status:409,body:{ok:false,code:'benefits_quote_changed'}};
   // The fixture starts at version 0; a retry uses the original immutable quote.
   const payload={...cart,type:'place',id,expectedTotal,walletVersion:0};
   const placed=await invoke(payload), retry=await invoke(payload), looked=await invoke({type:'lookup',id});
   expect(placed.http===200&&retry.replayed===true&&looked.total===expectedTotal&&looked.receipt.walletApplied===2000,'wallet_receipt_not_confirmed');
   const returned=looked.receipt.status==='cancelled';
   expect(looked.receipt.paymentState===(returned?'cancelled':'awaiting_verification'),'prepaid_state_not_confirmed');
   expect((await db.prepare('SELECT count(*) AS n FROM bqa_qa_coupon_uses').first()).n===1,'coupon_use_not_confirmed');
   expect((await status()).balance===(returned?2000:0)&&(await snapshot()).units===(returned?63:58),'wallet_debit_not_confirmed');
   expect((await events()).results.filter(r=>r.kind==='debit'&&r.amount===2000).length===1,'wallet_debit_not_confirmed');
   return ok({total:looked.total,paymentState:looked.receipt.paymentState});
  }
  const input={type:'cancel',id,version:returnVersion};
  expect((await invoke(input,'owner')).http===200&&(await invoke(input,'owner')).http===200,'benefits_return_not_confirmed');
  const entries=(await events()).results;
  expect(entries.length===2&&entries[0].kind==='debit'&&entries[1].kind==='refund'&&entries.every(r=>r.amount===2000),'benefits_return_not_confirmed');
  expect((await status()).balance===2000&&(await snapshot()).units===63,'wallet_reconciliation');
  return ok({balance:2000,stockUnits:63});
 }catch(e){return {status:503,body:{ok:false,code:/^[a-z_]+$/.test(e?.message||'')?e.message:'wallet_rehearsal_not_confirmed'}};}
}
