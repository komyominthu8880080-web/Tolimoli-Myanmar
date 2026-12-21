// Invoked only behind the existing exact-host Test Firebase owner gate.
import {statements} from './schema.mjs';
import {releaseCheckoutQa} from './service.mjs';

const origin='https://tolimoli-release.test.invalid';
const check=(ok,code)=>{if(!ok)throw Error(code);};
const ownMarker=async(db,table)=>{
  const markers=(await db.prepare('SELECT marker FROM '+table+' LIMIT 2').all()).results;
  return markers.length===1?markers[0].marker:null;
};
async function init(db){
 check(await ownMarker(db,'tlm_stock_scope')==='tolimoli-stock-qa-v1','wrong_preview_binding');
 let exists=false;
 try{exists=await ownMarker(db,'rqa_tlm_stock_scope')==='tolimoli-release-qa-v1';}catch{}
 if(exists)return;
 try{
   const r=await db.batch(statements.map(s=>db.prepare(s)));
   check(r.length===statements.length&&r.every(x=>x.success),'schema_not_confirmed');
 }catch(e){
   // Concurrent owner run can legitimately finish the same migration first.
   check(await ownMarker(db,'rqa_tlm_stock_scope')==='tolimoli-release-qa-v1','schema_not_confirmed');
 }
 check(await ownMarker(db,'rqa_tlm_stock_scope')==='tolimoli-release-qa-v1','schema_not_confirmed');
}

export async function hostedRehearsal({db,actor,now,stage}){
 if(actor?.role!=='owner'||typeof actor.uid!=='string'||!/^[A-Za-z0-9_-]{8,110}$/.test(actor.uid))return {status:403,body:{ok:false,code:'owner_required'}};
 const success=()=>({status:200,body:{ok:true,stage}});
 try{
  if(stage==='init'){await init(db);return success();}
  check(await ownMarker(db,'tlm_stock_scope')==='tolimoli-stock-qa-v1','wrong_preview_binding');
  check(await ownMarker(db,'rqa_tlm_stock_scope')==='tolimoli-release-qa-v1','schema_not_confirmed');
  async function invoke(input,role='owner'){
   const headers={'Content-Type':'application/json',Origin:origin};
   if(input.id)headers['Idempotency-Key']=input.id;
   const response=await releaseCheckoutQa({
    request:new Request(origin+'/api/orders',{method:'POST',headers,body:JSON.stringify(input)}),
    env:{APP_ENV:'test',TLM_RELEASE_QA_MODE:'checkout-release-rehearsal',TLM_RELEASE_QA_DB:db},
    verifyTestActor:async()=>({role,uid:actor.uid+(role==='owner'?'':'-'+role+'-qa'),environment:'checkout-release-rehearsal'}),
    clock:()=>now
   });
   const body=await response.json();return {...body,http:response.status};
  }
  const id='QA-STK-HOSTED-REHEARSAL-01';
  const cart={catalogRevision:1,payment:'COD',deliveryServiceId:'QA-YANGON',items:[{id:'QA-PACK',qty:1},{id:'QA-LOTION',color:'rose',qty:1}],focGift:{id:'QA-BOX'}};
  if(stage==='checkout'){
   const quote=await invoke({...cart,type:'quote'},'shopper');
   check(quote.http===200&&quote.quote.total===44000,'quote');
   const order={...cart,type:'place',id,expectedTotal:44000};
   const placed=await invoke(order,'shopper'),read=await invoke({type:'lookup',id},'shopper'),replay=await invoke(order,'shopper');
   check(placed.http===200&&read.orderId===id&&replay.replayed===true,'checkout_recovery');
  }else if(stage==='packing'){
   check((await invoke({type:'view'},'packing')).http===403,'packing_acl');
   check((await invoke({type:'pack',id,version:0},'packing')).http===200,'packing');
  }else if(stage==='return'){
   const returned=await invoke({type:'bulk_cancel',id:'QA-STK-HOSTED-BULK-01',rows:[{orderId:id,version:1}]});
   check(returned.http===200,'bulk_cancel');
  }else if(stage==='sheet'){
   const sheetId='QA-STK-XLS-HOSTED-SMOKE';
   const preview=await invoke({type:'stock_sheet_preview',id:sheetId,rows:[{productId:'QA-LOTION',variantId:'rose',version:2,counted:23}]});
   check(preview.http===200&&preview.changes[0].delta===-1,'sheet_preview');
   check((await invoke({type:'stock_sheet_confirm',id:sheetId})).http===200,'sheet_confirm');
   check((await invoke({type:'stock_sheet_confirm',id:sheetId})).replayed===true,'sheet_replay');
  }else if(stage==='reconcile'){
   const rest=await invoke({type:'adjust',id:'QA-STK-HOSTED-RESET-01',productId:'QA-LOTION',variantId:'rose',version:3,delta:1});
   check(rest.http===200,'stock_reset');
   const snapshot=await invoke({type:'view'});
   check(snapshot.http===200&&snapshot.stock.length===4&&snapshot.stock.reduce((a,x)=>a+x.qty,0)===63&&snapshot.orders.length===1&&snapshot.orders[0].status==='cancelled','reconciliation');
  }else return {status:400,body:{ok:false,code:'invalid_stage'}};
  return success();
 }catch(e){
  return {status:503,body:{ok:false,code:/^[a-z_]+$/.test(e?.message||'')?e.message:'rehearsal_not_confirmed'}};
 }
}
