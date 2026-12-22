import {hostedBrowserCheckout} from './browser-checkout.mjs';
import {benefitsFixtureOrderId} from './benefits-rehearsal.mjs';
const phases=new Set(['writer_init','writer_quote','writer_place','writer_pack','writer_cancel','writer_confirm']);
export async function hostedWriterProof({db,actor,now,stage,expectedTotal}){
 const out=(status,more)=>({status,body:{ok:status===200,stage,...more}});
 if(actor?.role!=='owner')return out(403,{code:'owner_required'});
 if(!phases.has(stage))return out(400,{code:'invalid_stage'});
 if(stage!=='writer_confirm'){
  const r=await hostedBrowserCheckout({db,actor,now,stage:stage.replace('writer_','browser_'),expectedTotal,writerProof:true});
  return {...r,body:{...r.body,stage}};
 }
 try{
  const markers=await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all();
  if(markers.results.length!==1||markers.results[0].marker!=='tolimoli-stock-qa-v1')return out(503,{code:'wrong_preview_binding'});
  const restored=await db.prepare(`SELECT
   (SELECT COUNT(*) FROM pqa_return_orders) AS orders,
   (SELECT COUNT(*) FROM pqa_return_orders WHERE id=? AND status='cancelled') AS cancelled,
   (SELECT COUNT(*) FROM pqa_checkout_receipts) AS receipts,
   (SELECT COUNT(*) FROM pqa_release_pack_receipts) AS packs,
   (SELECT COUNT(*) FROM pqa_return_receipts) AS cancellations,
   (SELECT SUM(qty) FROM pqa_return_stock) AS stock,
   (SELECT balance FROM pqa_qa_wallet_accounts WHERE uid='fixture-benefits-shopper') AS balance,
   (SELECT COUNT(*) FROM pqa_qa_wallet_events WHERE kind='debit' AND amount=2000) AS debits,
   (SELECT COUNT(*) FROM pqa_qa_wallet_events WHERE kind='refund' AND amount=2000) AS refunds,
   (SELECT COUNT(*) FROM pqa_qa_coupon_uses) AS coupons`).bind(benefitsFixtureOrderId).first();
  if(!restored||!['orders','cancelled','receipts','packs','cancellations','debits','refunds','coupons'].every(k=>restored[k]===1)||
     restored.stock!==63||restored.balance!==2000)return out(409,{code:'writer_reconciliation_failed'});
  return out(200,{orders:1,stockUnits:63,balance:2000,debits:1,refunds:1,coupons:1});
 }catch{return out(503,{code:'writer_test_not_confirmed'});}
}
