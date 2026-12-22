// Owner-only staging exercise; no live order ID, printer, payment, or upstream calls.
import {statements} from './schema.mjs';
import {releaseCheckoutQa} from './service.mjs';
import {waybillFields} from '../../qa-waybill.mjs';
const ORIGIN='https://tolimoli-release.test.invalid';
const id='QA-STK-HOSTED-M810-COD-01',printId='ORD-20261222-QACLOUD01',quotedTotal=15000;
const steps=new Set(['m810_init','m810_checkout','m810_pack','m810_before','m810_deliver','m810_settle','m810_after']);
const cart={catalogRevision:1,items:[{id:'QA-LOTION',qty:1,color:'rose'}],deliveryServiceId:'QA-YANGON',payment:'COD'};
const fields={id:printId,customer:'စမ်းသပ် လက်ခံသူ',phone:'09000000000',address:'စမ်းသပ်လမ်း၊ အိမ်အမှတ် ၁၀',payment:'COD'};
const extra=[
 'CREATE TABLE hwa_deliveries(order_id TEXT PRIMARY KEY REFERENCES hwa_return_orders(id), expected_version INTEGER NOT NULL)',
 "CREATE TRIGGER hwa_deliver_apply BEFORE INSERT ON hwa_deliveries BEGIN UPDATE hwa_return_orders SET status='delivered',version=version+1 WHERE id=NEW.order_id AND status='packed' AND version=NEW.expected_version; SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'delivery_state_changed') END; END;",
 'CREATE TABLE hwa_settlements(order_id TEXT PRIMARY KEY REFERENCES hwa_return_orders(id), amount INTEGER NOT NULL CHECK(amount>0))',
 "CREATE TRIGGER hwa_settle_apply BEFORE INSERT ON hwa_settlements BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM hwa_return_orders o JOIN hwa_checkout_receipts r ON r.order_id=o.id WHERE o.id=NEW.order_id AND o.status='delivered' AND o.version=2 AND json_extract(r.intent,'$.receipt.payment')='cod' AND json_extract(r.intent,'$.receipt.total')=NEW.amount) THEN RAISE(ABORT,'settlement_state_changed') END; UPDATE hwa_return_orders SET version=version+1 WHERE id=NEW.order_id; END;",
 "CREATE TRIGGER hwa_settlement_no_updates BEFORE UPDATE ON hwa_settlements BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;",
 "CREATE TRIGGER hwa_settlement_no_deletes BEFORE DELETE ON hwa_settlements BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;"
];
async function marker(db,table,expected){
 const a=(await db.prepare('SELECT marker FROM '+table+' LIMIT 2').all()).results;
 return a.length===1&&a[0].marker===expected;
}
export async function hostedCodWaybill({db,actor,now,stage}){
 const result=(status,body)=>({status,body:{ok:status===200,stage,...body}});
 if(actor?.role!=='owner')return result(403,{code:'owner_required'});
 if(!steps.has(stage))return result(400,{code:'unknown_stage'});
 try{
  if(!await marker(db,'tlm_stock_scope','tolimoli-stock-qa-v1'))return result(503,{code:'wrong_preview_binding'});
  if(stage==='m810_init'){
   let exists=false;try{exists=await marker(db,'hwa_tlm_stock_scope','tolimoli-release-qa-v1');}catch{}
   if(!exists){
    const ddl=[...statements.slice(0,24),...statements.slice(32)].map(v=>v.replace(/\brqa_/g,'hwa_')).concat(extra);
    try{await db.batch(ddl.map(s=>db.prepare(s)));}catch{}
   }
   return await marker(db,'hwa_tlm_stock_scope','tolimoli-release-qa-v1')?result(200,{}):result(503,{code:'fixture_unavailable'});
  }
  if(!await marker(db,'hwa_tlm_stock_scope','tolimoli-release-qa-v1'))return result(503,{code:'fixture_unavailable'});
  const stockDb={prepare:q=>db.prepare(q.replace(/\brqa_/g,'hwa_'))};
  const start={APP_ENV:'test',TLM_RELEASE_QA_MODE:'checkout-release-rehearsal',TLM_RELEASE_QA_DB:stockDb};
  async function invoke(input,role='shopper'){
   const r=await releaseCheckoutQa({request:new Request(ORIGIN+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json',Origin:ORIGIN,'Idempotency-Key':id},body:JSON.stringify(input)}),env:start,
    verifyTestActor:async()=>({uid:'fixture-hwa-'+role,role,environment:start.TLM_RELEASE_QA_MODE}),clock:()=>now});
   return {status:r.status,...await r.json()};
  }
  if(stage==='m810_checkout'){
   const payload={...cart,type:'place',id,expectedTotal:quotedTotal};
   const placed=await invoke(payload),again=await invoke(payload);
   return placed.status===200&&placed.total===quotedTotal&&again.replayed===true?result(200,{total:quotedTotal}):result(409,{code:'checkout_not_confirmed'});
  }
  if(stage==='m810_pack'){
   const p=await invoke({type:'pack',id,version:0},'packing');
   return p.status===200?result(200,{}):result(409,{code:'pack_not_confirmed'});
  }
  const row=await db.prepare(`SELECT o.status,o.version,
    json_extract(r.intent,'$.receipt.total') total,json_extract(r.intent,'$.receipt.payment') payment,
    (SELECT COUNT(*) FROM hwa_release_pack_receipts WHERE order_id=o.id) packed,
    (SELECT COUNT(*) FROM hwa_deliveries WHERE order_id=o.id) delivered,
    (SELECT amount FROM hwa_settlements WHERE order_id=o.id) settled
    FROM hwa_return_orders o JOIN hwa_checkout_receipts r ON r.order_id=o.id WHERE o.id=?`).bind(id).first();
  if(row?.total!==quotedTotal||row.payment!=='cod'||row.packed!==1||row.status==='cancelled')return result(409,{code:'receipt_not_confirmed'});
  if(stage==='m810_deliver'){
   if(row.delivered===0)await db.prepare('INSERT INTO hwa_deliveries VALUES (?,1) ON CONFLICT(order_id) DO NOTHING').bind(id).run();
   return result(200,{});
  }
  if(stage==='m810_settle'){
   if(row.delivered!==1)return result(409,{code:'delivery_not_confirmed'});
   if(row.settled===null)await db.prepare('INSERT INTO hwa_settlements VALUES (?,?) ON CONFLICT(order_id) DO NOTHING').bind(id,quotedTotal).run();
   const matched=await db.prepare('SELECT amount FROM hwa_settlements WHERE order_id=?').bind(id).first();
   return matched?.amount===quotedTotal?result(200,{}):result(409,{code:'settlement_not_confirmed'});
  }
  const prior=stage==='m810_before';
  if(!prior&&(row.status!=='delivered'||row.settled!==quotedTotal||row.version!==3))return result(409,{code:'settlement_not_confirmed'});
  // 'before' represents the packer's snapshot; after settlement it is explicitly an archive sample.
  const order={...fields,status:prior?'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး':'COD Settled',total:row.total};
  const collection=waybillFields(order).at(-1)?.[1];
  const totals=await db.prepare('SELECT (SELECT COUNT(*) FROM hwa_checkout_receipts) AS orders,(SELECT SUM(qty) FROM hwa_return_stock) AS stock,(SELECT COUNT(*) FROM hwa_settlements) AS settled').first();
  if(totals.orders!==1||totals.stock!==62||(!prior&&totals.settled!==1))return result(409,{code:'totals_not_confirmed'});
  return result(200,{order,collection,archive:prior&&row.settled!==null,orders:1,stock:62});
 }catch{return result(503,{code:'waybill_test_not_confirmed'});}
}
