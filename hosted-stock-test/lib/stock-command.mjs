// Isolated synthetic candidate. Caller must authenticate identities at the server boundary.
import {cancelAndRestock} from './cancel-and-restock.mjs';
const qaId=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,80}$/.test(x);
const variant=x=>x===''||(typeof x==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(x));
const owner=a=>a?.role==='owner'&&typeof a.uid==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(a.uid);
const num=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const fail=(status,code)=>({status,ok:false,code});
const ok=(id,replayed=false)=>({status:200,ok:true,id,replayed});
const amountMax=1000000;
function normalized(input){
 if(!Array.isArray(input)||input.length===0||input.length>100)return null;
 const combined=new Map();
 for(const item of input){
   if(!qaId(item?.productId)||!variant(item?.variantId)||!num(item?.qty,1,amountMax))return null;
   const key=item.productId+'/'+item.variantId, previous=combined.get(key);
   const qty=(previous?.qty??0)+item.qty;if(!num(qty,1,amountMax))return null;
   combined.set(key,{productId:item.productId,variantId:item.variantId,qty});
 }
 return [...combined.values()].sort((a,b)=>a.productId.localeCompare(b.productId)||a.variantId.localeCompare(b.variantId));
}
async function persist({find, write, matches, id, conflict}){
 const replay=existing=>matches(existing)?ok(id,true):fail(409,'request_id_reused');
 try{
   const first=await find();if(first)return replay(first);
   const result=await write();
   // D1 includes trigger changes; SQLite may count only the receipt row.
  if(!result.success||!Number.isSafeInteger(result.meta?.changes)||result.meta.changes<1)throw Error('unconfirmed_write');
   return ok(id);
 }catch(error){
   try{const confirmed=await find();if(confirmed)return replay(confirmed);}catch{}
   const code=[conflict].flat().find(c=>String(error?.message||'').includes(c));
   return code ? fail(409,code) : fail(503,'save_not_confirmed');
 }
}
export async function applyStockCommand(db, command, actor, now=Date.now()){
 if(!db||!num(now,1,Number.MAX_SAFE_INTEGER))return fail(400,'invalid_command');
 const {type}=command??{};
 if(type==='checkout'){
   const {orderId,intent=''}=command, items=normalized(command.items);
   if(actor?.role!=='shopper'||typeof actor.uid!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(actor.uid))return fail(403,'shopper_required');
   if(!qaId(orderId)||!items||typeof intent!=='string'||intent.length>8192)return fail(400,'invalid_checkout');
   const cart=JSON.stringify(items);
   return persist({id:orderId,conflict:['stock_unavailable','wallet_changed','benefits_changed','coupon_unavailable'],
     find:()=>db.prepare('SELECT cart,shopper_uid,intent FROM checkout_receipts WHERE order_id=?').bind(orderId).first(),
     matches:r=>r.cart===cart&&r.shopper_uid===actor.uid&&r.intent===intent,
     write:()=>db.prepare('INSERT INTO checkout_receipts(order_id,shopper_uid,cart,at_ms,intent) VALUES (?,?,?,?,?)').bind(orderId,actor.uid,cart,now,intent).run()});
 }
 if(!owner(actor))return fail(403,'owner_required');
 if(type==='cancel'||type==='received_return')return cancelAndRestock({db,actor,orderId:command.orderId,expectedVersion:command.expectedVersion,received:type==='received_return',now});
 if(type==='adjust'){
  const {operationId,productId,variantId,delta,expectedVersion,reason='legacy_test_adjustment'}=command;
  if(!qaId(operationId)||!qaId(productId)||!variant(variantId)||!num(delta,-amountMax,amountMax)||delta===0||typeof reason!=='string'||!reason.trim()||reason.length>240||!num(expectedVersion,0,Number.MAX_SAFE_INTEGER))return fail(400,'invalid_adjustment');
  return persist({id:operationId,conflict:'stock_changed',
    find:()=>db.prepare('SELECT product_id,variant_id,delta,expected_version,actor_uid,reason FROM stock_adjustment_receipts WHERE op_id=?').bind(operationId).first(),
    matches:r=>r.product_id===productId&&r.variant_id===variantId&&r.delta===delta&&r.expected_version===expectedVersion&&r.actor_uid===actor.uid&&r.reason===reason,
    write:()=>db.prepare('INSERT INTO stock_adjustment_receipts(op_id,product_id,variant_id,delta,expected_version,actor_uid,at_ms,reason) VALUES(?,?,?,?,?,?,?,?)').bind(operationId,productId,variantId,delta,expectedVersion,actor.uid,now,reason).run()});
 }
 if(type==='rename'){
  const {productId,title,expectedVersion}=command;
  if(!qaId(productId)||typeof title!=='string'||!title.trim()||title.trim().length>120||!num(expectedVersion,0,Number.MAX_SAFE_INTEGER))return fail(400,'invalid_title');
  try{
   const result=await db.prepare('UPDATE catalog_info SET title=?, version=version+1 WHERE product_id=? AND version=?').bind(title.trim(),productId,expectedVersion).run();
   if(!result.success)return fail(503,'save_not_confirmed');
   return result.meta?.changes===1?ok(productId):fail(409,'catalog_changed');
  }catch{return fail(503,'save_not_confirmed');}
 }
 return fail(400,'unknown_command');
}