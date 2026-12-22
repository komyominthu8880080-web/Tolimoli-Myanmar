(() => {
 'use strict';
 const origin='https://tolimoli-stock-test-20261222.pages.dev';
 if(location.origin!==origin||!location.pathname.startsWith('/original/')){location.replace('/');return;}
 // Prevent previous Test sessions' old cached UI data from being reused.
 for(const key of ['tm_orders','tm_products','tm_admin_pin','tlm_member_session','tm_discounts','tm_cart','tm_customer','tm_vip_config'])localStorage.removeItem(key);
 for(const key of ['admin_auth_token','tlm_admin_token'])sessionStorage.removeItem(key);
 const token=()=>sessionStorage.getItem('tlm-stock-test-token')||'';
 const rpc=async(path,body)=>{const t=token();if(!t)return {ok:false};const res=await fetch(path,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(body)});return res.json();};
 const ready=rpc('/qa-original-role',{type:'role'}).catch(()=>({ok:false}));
 window.tlmLegacyTestIdentityProvider=async()=>{const r=await ready;return r.ok&&r.initialized?token():null;};
 // All outbound network except same-origin is denied by the document CSP.
 // Prevent social/external navigation and payment deeplinks from this rehearsal.
 window.open=()=>null;
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a){try{const u=new URL(a.href,origin);if(u.origin!==origin){e.preventDefault();e.stopImmediatePropagation();}}catch{e.preventDefault();}}},true);
 document.addEventListener('DOMContentLoaded',async()=>{
  const bar=document.createElement('div');bar.id='qa-original-banner';bar.style.cssText='position:sticky;top:0;z-index:2147483646;background:#702d15;color:white;padding:10px;font:14px sans-serif;text-align:center';
  const info=document.createElement('span');info.textContent='TEST ONLY · DO NOT PAY OR SHIP · စမ်းသပ်စာရင်းသာ ';bar.append(info);
  const button=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.style.cssText='margin:4px;padding:6px;background:white;color:black;border:0;border-radius:4px';b.onclick=fn;bar.append(b);};
  button('Test login',()=>location.assign('/'));button('ထွက်မည်',()=>{sessionStorage.removeItem('tlm-stock-test-token');location.assign('/')});
  document.body.prepend(bar);
  const role=await ready;
  if(!role.ok){info.textContent+='Test အကောင့်ဝင်ရန်လိုပါသည်';return;}
  info.textContent+=' · '+role.role;
  if(role.role==='owner'&&role.initialized){
   await window.tlmLegacyBoundedReady;
   const bridge=window.tlmLegacyAdminUi;
   if(bridge){
    const notice=msg=>{info.textContent='TEST ONLY · '+msg;};
    const settle=async(result)=>{
     if(!result.ok){notice('Stock မသိမ်းရသေးပါ: '+(result.reason||'save_unconfirmed'));return result;}
     // A confirmed write is not repeated when the following read fails.
     // Explicitly tell the owner it saved and require a refresh instead.
     const catalog=await window.tlmLegacyBoundedReadUi.loadCatalog({admin:true}).catch(()=>null);
     if(!catalog?.ok){notice('Stock သိမ်းပြီးပါပြီ။ စာရင်းပြန်စစ်ရန် Refresh လုပ်ပါ');return result;}
     products=catalog.rows;
     if(typeof renderAdminProducts==='function')renderAdminProducts();
     if(typeof renderCatalog==='function')renderCatalog();
     if(typeof closeModal==='function')closeModal('stockAdjustmentModal');
     notice('Stock အတည်ပြု သိမ်းပြီးပါပြီ။ စာရင်းအသစ် ပြထားပါသည်။');
     return result;
    };
    window.tlmLegacyAdminUi=Object.freeze({...bridge,
      confirmStockAdjustment:async args=>settle(await bridge.confirmStockAdjustment(args)),
      recoverPending:async()=>settle(await bridge.recoverPending())});
   }
  }
  if(role.role==='owner'&&!role.initialized)button('Test စတင်မည်',async()=>{const result=await rpc('/qa-original-setup',{type:'setup'});if(result.ok)location.reload();else info.textContent+=' · Test setup မအောင်မြင်ပါ';});
  if(role.role==='owner'&&role.initialized)button('Admin Test Dashboard',async()=>{
    const r=await rpc('/qa-original-role',{type:'role'});if(!r.ok||r.role!=='owner'||!r.initialized)return;
    await window.tlmLegacyBoundedReady;
    await window.ensureAdminScriptLoaded(true);
    const catalog=await window.tlmLegacyBoundedReadUi.loadCatalog({admin:true});
    if(!catalog.ok)return;products=catalog.rows;
    const history=await window.fetchAdminOrdersWithPin();
    if(!history.ok)return;
    window.openModal('adminModal');if(typeof renderAdminProducts==='function')renderAdminProducts();if(typeof renderAdminOrders==='function')renderAdminOrders();
  });
 });
})();
