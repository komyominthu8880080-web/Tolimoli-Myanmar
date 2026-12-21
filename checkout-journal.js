/* Isolated Test Preview journal; stores only synthetic checkout data. */
'use strict';
globalThis.tlmCheckoutJournal=(()=>{
 const key='tlm-stock-qa-checkout-v1',legacyKey='tlm-stock-qa-receipt',lockName='tlm-stock-qa-exclusive-checkout-v1';
 const validId=id=>typeof id==='string'&&/^QA-STK-[a-zA-Z0-9-]{1,65}$/.test(id);
 const confirmed=(r,id)=>r?.status===200&&r.body?.ok===true&&r.body.receipt?.orderId===id;
 const rejected=r=>[400,409].includes(r?.status)&&['invalid_checkout','invalid_item','invalid_variant','invalid_gift','invalid_scenario','invalid_payment','catalog_changed','stock_unavailable'].includes(r.body?.code);
 function create({storage,legacy,locks,newId,notify=()=>{}}){
  function run(fn){
   if(typeof locks?.request!=='function')return Promise.reject(Error('checkout_lock_unavailable'));
   return locks.request(lockName,{mode:'exclusive'},fn);
  }
  function witness(record){
   // Best-effort backup for an already-observed ID if this tab later loses
   // localStorage. The shared lock and verified localStorage remain required.
   try{
    if(record?.state==='rejected')legacy?.removeItem(legacyKey);
    else if(record)legacy?.setItem(legacyKey,record.id);
   }catch{}
  }
  function save(record){
   const encoded=JSON.stringify(record);
   storage.setItem(key,encoded);
   if(storage.getItem(key)!==encoded)throw Error('checkout_storage_unconfirmed');
   witness(record);
   notify(record);
   return record;
  }
  function read(){
   const raw=storage.getItem(key);
   if(raw===null){
    // The previous Preview only saved the recovery ID. Do not overwrite it.
    const prior=legacy?.getItem(legacyKey);
    return validId(prior)?save({v:1,id:prior,state:'pending',action:null}):null;
   }
   const r=JSON.parse(raw);
   if(r?.v!==1||!validId(r.id)||!['pending','confirmed','rejected'].includes(r.state)||
      (r.action!==null&&(r.action?.id!==r.id||r.action.type!=='receipt_checkout')))throw Error('checkout_storage_invalid');
   witness(r);
   return r;
  }
  function settle(record,state){return save({...record,state});}
  async function lookup(record,input,send){
   const id=record?.state==='pending'?record.id:input;
   if(!validId(id))return {kind:'invalid',record};
   const reply=await send({type:'receipt_lookup',id});
   if(confirmed(reply,id)){
    if(record?.id===id&&record.state==='pending')record=settle(record,'confirmed');
    return {kind:'confirmed',record,reply,ack:record?.id===id&&record.state==='confirmed'?id:null};
   }
   return {kind:'unconfirmed',record,reply};
  }
  return {
   inspect:()=>run(()=>{const record=read();notify(record);return record;}),
   recover:(id,send)=>run(async()=>{const record=read();notify(record);return lookup(record,id,send);}),
   checkout:(draft,ack,send)=>run(async()=>{
    let record=read();notify(record);
    if(record?.state==='pending'){
     const verified=await lookup(record,record.id,send);
     if(verified.kind==='confirmed'||verified.reply?.status!==404||!record.action)return verified;
     const reply=await send(record.action);
     // A lost response may leave a server request in flight. Only a positive
     // matching receipt permits this pending intent to be replaced.
     if(confirmed(reply,record.id))return {kind:'confirmed',record:settle(record,'confirmed'),reply,ack:record.id};
     return {kind:'unconfirmed',record,reply};
    }
    if(record?.state==='confirmed'&&record.id!==ack)return {kind:'recover_first',record};
    if(!draft)return {kind:'invalid',record};
    const id=newId();
    if(!validId(id)||record?.id===id)throw Error('checkout_id_unavailable');
    record=save({v:1,id,state:'pending',action:{...structuredClone(draft),type:'receipt_checkout',id}});
    // Writes must be confirmed before submitting. Concurrent tabs take the
    // same lock; D1 additionally uses this ID as the atomic unique order key.
    const reply=await send(record.action);
    if(confirmed(reply,id))return {kind:'confirmed',record:settle(record,'confirmed'),reply,ack:id};
    if(rejected(reply))return {kind:'rejected',record:settle(record,'rejected'),reply};
    return {kind:'unconfirmed',record,reply};
   })
  };
 }
 return {create};
})();
