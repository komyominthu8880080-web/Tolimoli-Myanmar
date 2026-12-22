// A short-lived, single-use access grant for either of two fixed synthetic waybills.
// No live app, login credential, personal data, printer or secret lives in this bridge.
import {hostedCodWaybill} from './cod-waybill.mjs';
const ttl=180000;
const ticketFormat=/^[0-9a-f]{48}$/u, bearer=/^Bearer ([0-9a-f]{48})$/u;
const bytesToHex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const hash=async ticket=>bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket))));
const missing=()=>({status:404,body:{ok:false}});
const blocked=()=>({status:503,body:{ok:false,code:'native_test_unavailable'}});
const codId="ORD-20261222-QACLOUD02";
const codDb=db=>({prepare:q=>db.prepare(q.replace(/\bhwa_/g,"hwb_")),batch:entries=>db.batch(entries)});
export async function prepareCodFixture({db,actor,now,stage}){
 const steps={m810_cod_init:"m810_init",m810_cod_checkout:"m810_checkout",m810_cod_pack:"m810_pack"};
 if(!Object.hasOwn(steps,stage))return missing();
 const result=await hostedCodWaybill({db:codDb(db),actor,now,stage:steps[stage]});
 return {...result,body:{...result.body,stage}};
}
async function codPreview(db,now){
 const scoped=codDb(db);
 const found=await hostedCodWaybill({db:scoped,now,actor:{role:"owner"},stage:"m810_before"});
 if(found.status!==200||found.body.archive!==false||found.body.collection!=="COD: 15,000 MMK"||found.body.order?.total!==15000)return null;
 const row=await scoped.prepare("SELECT status,version FROM hwa_return_orders WHERE id=?").bind("QA-STK-HOSTED-M810-COD-01").first();
 if(row?.status!=="packed"||row.version!==1)return null;
 return {ok:true,testOnly:true,order:{...found.body.order,id:codId},collection:found.body.collection};
}
async function settledPreview(db,now){
 const found=await hostedCodWaybill({db,now,actor:{role:'owner'},stage:'m810_after'});
 if(found.status!==200||found.body.order?.id!=='ORD-20261222-QACLOUD01'||found.body.order.status!=='COD Settled'||
  found.body.collection!=='DO NOT COLLECT')return null;
 return {ok:true,testOnly:true,order:found.body.order,collection:found.body.collection};
}
export async function prepareNativeWaybill({db,actor,now,cod=false}){
 if(actor?.role!=='owner')return {status:403,body:{ok:false,code:'owner_required'}};
 try{
  if(!await (cod?codPreview(db,now):settledPreview(db,now)))return {status:409,body:{ok:false,code:cod?'pending_test_order_required':'settled_test_order_required'}};
  const scope=cod?codDb(db):db;
  const ticket=bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
  const expires=now+ttl;
  const s=await scope.batch([
   scope.prepare('CREATE TABLE IF NOT EXISTS hwa_native_handoff (slot INTEGER PRIMARY KEY CHECK(slot=1),token_hash TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER NOT NULL CHECK(used IN (0,1)))'),
   scope.prepare('INSERT INTO hwa_native_handoff VALUES (1,?,?,0) ON CONFLICT(slot) DO UPDATE SET token_hash=excluded.token_hash,expires=excluded.expires,used=0').bind(await hash(ticket),expires)
  ]);
  if(s.length!==2||s.some(x=>!x.success))return blocked();
  return {status:200,body:{ok:true,stage:cod?'m810_native_cod_prepare':'m810_native_prepare',ticket,expires}};
 }catch{return blocked();}
}
export async function readNativeWaybill({db,now,authorization}){
 const token=typeof authorization==='string'?bearer.exec(authorization)?.[1]:null;
 if(!ticketFormat.test(token||''))return missing();
 try{
  const markers=(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results;
  if(markers.length!==1||markers[0].marker!=='tolimoli-stock-qa-v1')return missing();
  const tokenHash=await hash(token);
  // The two grants use distinct tables and neither can authorize the other payload.
  for(const cod of [false,true]){
   const scope=cod?codDb(db):db;
   let used;
   try{used=await scope.prepare('UPDATE hwa_native_handoff SET used=1 WHERE slot=1 AND token_hash=? AND used=0 AND expires>? AND expires<=?')
    .bind(tokenHash,now,now+ttl).run();}catch{continue;}
   if(!used.success||used.meta.changes!==1)continue;
   const preview=await (cod?codPreview(db,now):settledPreview(db,now));
   return preview?{status:200,body:preview}:missing();
  }
  return missing();
 }catch{return missing();}
}
