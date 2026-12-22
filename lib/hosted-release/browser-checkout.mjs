// Owner-authorized test fixture; browser flow is separate from all prior QA rows.
import {benefitsTestOrigin as origin,benefitsFixtureOrderId as id,hostedBenefits} from './benefits-rehearsal.mjs';
import {releaseCheckoutQa} from './service.mjs';
const stages=['browser_init','browser_quote','browser_place','browser_lookup','browser_pack','browser_cancel'];
export async function hostedBrowserCheckout({db,actor,now,stage,expectedTotal,fullStorefront=false,writerProof=false}){
 const output=(status,fields)=>({status,body:{ok:status===200,stage,...fields}});
 if(actor?.role!=='owner')return output(403,{code:'owner_required'});
 if(!stages.includes(stage))return output(400,{code:'invalid_stage'});
 const namespace=writerProof?'pqa_':fullStorefront?'dqa_':'cqa_';
 const isolated={
  prepare(q){return db.prepare(q.replace(/\bbqa_/g,namespace));},
  batch(q){return db.batch(q);}
 };
 try{
  if(!['browser_lookup','browser_pack'].includes(stage)){
   const next=stage==='browser_cancel'?'benefits_return':stage.replace('browser_','benefits_');
   const result=await hostedBenefits({db:isolated,actor,now,stage:next,expectedTotal,includePacking:true,returnVersion:1});
   if(result.body.ok!==true)return output(result.status,{code:result.body.code});
   return {...result,body:{...result.body,stage}};
  }
  const marker=(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results;
  if(marker.length!==1||marker[0].marker!=='tolimoli-stock-qa-v1')return output(503,{code:'wrong_preview_binding'});
  const stockDb={prepare:q=>db.prepare(q.replace(/\brqa_/g,namespace))};
  async function invoke(payload,role,uid){
   const headers={'Content-Type':'application/json',Origin:origin,'Idempotency-Key':id};
   const r=await releaseCheckoutQa({request:new Request(origin+'/api/orders',{method:'POST',headers,body:JSON.stringify(payload)}),
    env:{APP_ENV:'test',TLM_RELEASE_QA_MODE:'checkout-release-rehearsal',TLM_RELEASE_QA_DB:stockDb,TLM_RELEASE_QA_BENEFITS:true},
    verifyTestActor:async()=>({role,uid,environment:'checkout-release-rehearsal'}),clock:()=>now});
   return {...await r.json(),http:r.status};
  }
  const looked=await invoke({type:'lookup',id},'shopper','fixture-benefits-shopper');
  if(looked.http!==200)return output(looked.http,{code:looked.code});
  if(stage==='browser_lookup')return output(200,{receipt:looked.receipt});
  if(looked.receipt.status==='cancelled')return output(200,{alreadyCancelled:true});
  const packed=await invoke({type:'pack',id,version:0},'packing','fixture-browser-packer');
  if(packed.http!==200)return output(packed.http,{code:packed.code});
  return output(200,{packed:true});
 }catch{return output(503,{code:'browser_test_not_confirmed'});}
}
