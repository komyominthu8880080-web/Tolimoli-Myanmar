// Messages can request only the fixed synthetic operations, never auth or customer data.
(() => {
 const host='https://qa-admin-owner.tolimoli-myanmar.pages.dev';
 if(location.origin!==host||parent===window)return;
 const el=id=>document.getElementById(id),say=s=>{el('qa-full-result').textContent=s;};
 const show=r=>{
  if(!r?.ok||r.receipt?.total!==36670)throw Error('receipt');
  say('Test အော်ဒါ 36,670 Ks · '+(r.receipt.status==='cancelled'?'ပယ်ဖျက်ပြီး':'ငွေလွှဲစစ်ဆေးရန်'));
 };
 let seq=0,busy=false;
 function ask(stage,expectedTotal){
  const nonce=++seq;
  return new Promise((resolve,reject)=>{
   let timer;
   const off=()=>{clearTimeout(timer);window.removeEventListener('message',reply);};
   const reply=e=>{if(e.source!==parent||e.origin!==host||e.data?.kind!=='tlm-full-result'||e.data.nonce!==nonce)return;
    off();resolve(e.data.result);};
   timer=setTimeout(()=>{off();reject(Error('timeout'));},18000);
   window.addEventListener('message',reply);
   parent.postMessage({kind:'tlm-full-test',nonce,stage,...(expectedTotal===undefined?{}:{expectedTotal})},host);
  });
 }
 const safeAction=fn=>async()=>{
  if(busy)return;busy=true;
  try{await fn();}catch{say('Hosted Test ကို အတည်မပြုနိုင်သေးပါ။');}
  finally{busy=false;}
 };
 // Ship the full existing storefront shell and original payment-step controls;
 // only the writer is swapped, never call the legacy submit path here.
 window.submitOrder=safeAction(async()=>{
  const prior=await ask('browser_lookup');
  if(prior.ok){show(prior);return;}
  if(prior.http!==404)throw Error('lookup');
  const q=await ask('browser_quote');
  const shown=Number(el('tlmRecapGrand').textContent.replace(/[^0-9]/g,''));
  const selected=window._tlmSelectedDeli?.companyId;
  const items=window.cart.map(i=>String(i.id)+':'+String(i.color??'')+':'+String(i.qty)).sort().join(',');
  if(!q.ok||q.total!==36670||q.total!==shown||selected!=='QA-YANGON'||
    items!=='QA-LOTION:rose:1,QA-PACK::1'||el('payMethod_cod').classList.contains('selected')){
    return say('Test အော်ဒါနဲ့ ပြထားတဲ့ ဈေးနှုန်း မကိုက်ပါ။');
  }
  const r=await ask('browser_place',q.total);
  if(!r.ok)throw Error('place');
  say('Test အဖြေပြတ်သွားတာ စမ်းထားပါတယ်။ အော်ဒါ ပြန်ရှာမည် ကို နှိပ်ပါ။');
 });
 // Payment-step recap uses the canonical total rather than the pre-discount legacy recap.
 window.getCheckoutAmounts=()=>{
   const p=window.computeUnifiedCheckoutTotals();
   const subtotal=Number(p.sub)||0,discount=Math.min(subtotal,Number(p.discount)||0);
   return {subTotal:subtotal,totalDiscount:discount,deliFee:p.grandTotal-(subtotal-discount),grandTotal:p.grandTotal};
 };
 el('qa-full-cart').addEventListener('click',()=>{if(typeof openCartModal==='function')openCartModal();else openModal('cartModal');});
 el('qa-full-recover').addEventListener('click',safeAction(async()=>show(await ask('browser_lookup'))));
 el('qa-full-seed').addEventListener('click',()=>{
  window.tlmIsVipSystemEnabled=()=>true;
  window.tlmActiveMember={tier:'Gold',phone:'0900000000',wallet:2000};
  window.tlmMemberConfig={goldPct:3};
  window.currentAppliedCouponCode='QA-PROMO10';
  currentAppliedDiscount=4100;
  el('chkUseMemberWallet').checked=true;
  window.syncAllCheckoutDisplays();
  say('Test VIP၊ ကူပွန်နဲ့ Wallet ထည့်ပြီးပါပြီ။');
 });
})();
