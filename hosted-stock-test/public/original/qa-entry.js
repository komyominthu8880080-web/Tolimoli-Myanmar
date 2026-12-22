(() => {
 'use strict';
 const origin='https://tolimoli-stock-test-20261222.pages.dev';
 if(location.origin!==origin||!location.pathname.startsWith('/original/')){location.replace('/');return;}
 // Prevent previous Test sessions' old cached UI data from being reused.
 for(const key of ['tm_orders','tm_products','tm_admin_pin','tlm_member_session','tm_discounts','tm_cart','tm_customer','tm_vip_config'])localStorage.removeItem(key);
 for(const key of ['admin_auth_token','tlm_admin_token'])sessionStorage.removeItem(key);
 const token=()=>sessionStorage.getItem('tlm-stock-test-token')||'';
 const rpc=async(path,body)=>{const t=token();if(!t)return {ok:false};const res=await fetch(path,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(body)});return res.json();};
 window.tlmGuestTestState=token()?Promise.resolve({ok:false}):fetch('/api/guest-session',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:'{"type":"status"}'}).then(r=>r.json()).catch(()=>({ok:false}));
 const ready=token()?rpc('/qa-original-role',{type:'role'}).catch(()=>({ok:false})):window.tlmGuestTestState.then(r=>r.ok?{ok:true,role:'guest',initialized:true}:{ok:false});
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
  // Synthetic-only checkout: never display an actual payment destination,
  // open a social delivery route, or accept a real payment slip in this preview.
  const testCss=document.createElement('style');
  testCss.textContent='#payMethod_kpay,#payMethod_wave,#payMethod_banking,#paymentQrContainer,#slipUploadSection,#tlmCartViberBtn,#tlmCartTelegramBtn{display:none!important}';
  document.head.append(testCss);
  document.addEventListener('click',e=>{
   if(e.target.closest?.('#tlmCartViberBtn,#tlmCartTelegramBtn,#payMethod_kpay,#payMethod_wave,#payMethod_banking')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  const role=await ready;
  if(!role.ok){info.textContent+='Test အကောင့်ဝင်ရန်လိုပါသည်';return;}
  info.textContent+=' · '+role.role;
  if(['shopper','guest'].includes(role.role)&&role.initialized){
   await window.tlmLegacyBoundedReady;
   const checkout=window.tlmLegacyCheckoutUi;
   let confirmedId=null;
   if(checkout){
    const present=result=>{
     if(result.ok){confirmedId=result.orderId;info.textContent='TEST ONLY · Order သိမ်းပြီးပါပြီ: '+result.orderId+' · '+result.total+' Ks';}
     else info.textContent='TEST ONLY · '+(result.reason||'order_not_confirmed');
     const b=document.getElementById('btnSubmitOrder');
     if(b){b.disabled=false;b.textContent='အော်ဒါ တင်လိုက်မည်';}
     return result;
    };
    window.tlmLegacyCheckoutUi=Object.freeze({...checkout,checkoutFromStorefront:async args=>present(await checkout.checkoutFromStorefront(args))});
    button('Test အော်ဒါ ပြန်စစ်မည်',async()=>present(await checkout.recover()));
    button('Test receipt အတည်ပြုပြီး ခြင်းရှင်းမည်',async()=>{
     if(!confirmedId){info.textContent='TEST ONLY · အော်ဒါ အရင်ပြန်စစ်ပါ';return;}
     const r=await checkout.acknowledgeReceipt(confirmedId);if(!r.ok){present(r);return;}
     confirmedId=null;cart=[];if(role.role==='shopper'&&typeof window.applyMemberOrReferralCode==='function')await window.applyMemberOrReferralCode();if(typeof saveCart==='function')saveCart();if(typeof updateCartBadge==='function')updateCartBadge();if(typeof renderCartUI==='function')renderCartUI();info.textContent='TEST ONLY · Receipt အတည်ပြုပြီးပါပြီ';
    });
   }
  }
  if(role.role==='owner'&&role.initialized){
   await window.tlmLegacyBoundedReady;
   const bridge=window.tlmLegacyAdminUi;
   if(bridge){
    const notice=msg=>{info.textContent='TEST ONLY · '+msg;const status=document.getElementById('qa-admin-status');if(status)status.textContent=info.textContent;};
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
  if(role.role==='guest'&&role.initialized){
   // Explicit synthetic prepaid rehearsal, with no actual bank or wallet destination.
   // Stable per-session ID means a lost response or repeated click cannot double-order.
   let running=false;
   const guestRpc=async(path,body)=>{const r=await fetch(path,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',...(body.id?{'Idempotency-Key':body.id}:{})},body:JSON.stringify(body)});return r.json();};
   button('TEST ONLY · Prepaid Slip စစ်မည်',async()=>{
    if(running)return;running=true;
    try{
     const g=await guestRpc('/api/guest-session',{type:'status'});if(!g.ok||!/^QA_GUEST_[a-f0-9]{32}$/.test(g.sessionTag))throw Error('guest_session_required');
     const id='QA-SLIP-ORDER-'+g.sessionTag.slice(9),slipId='QA-SLIP-FILE-'+g.sessionTag.slice(9);
     if(g.pendingId&&g.pendingId!==id)throw Error('prior_guest_receipt_acknowledgement_required');
     let order=await guestRpc('/api/guest-checkout',{type:'lookup',id});
     if(!order.ok)order=await guestRpc('/api/guest-checkout',{type:'checkout',id,cart:[{id:'QA_ORIGINAL_PRODUCT',color:'',qty:1}],pricing:{shipping:{carrierId:'qa_deli',township:'ရန်ကုန်'},memberCode:null,useWallet:false,pointsUsed:0,payment:'KBZPay',couponCode:null,giftId:null},expectedTotal:63000,contact:{customer:'Synthetic receipt test',phone:'09000000000',address:'TEST ONLY DO NOT SHIP',specialNote:''}});
     if(!order.ok||order.orderId!==id)throw Error('test_order_unconfirmed');
     const data='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDBsAAAAASUVORK5CYII=';
     const saved=await guestRpc('/api/payment-slip',{type:'slip_send',orderId:id,id:slipId,mime:'image/png',data});
     if(!saved.ok||saved.paymentConfirmedByUpload!==false)throw Error('test_slip_unconfirmed');
     const restored=await guestRpc('/api/payment-slip',{type:'slip_read',orderId:id,id:slipId});
     if(!restored.ok||restored.data!==data)throw Error('test_slip_restore_unconfirmed');
     const ack=await guestRpc('/api/guest-checkout',{type:'ack',id});if(!ack.ok)throw Error('test_receipt_ack_unconfirmed');
     info.textContent='TEST ONLY · Prepaid Slip သိမ်းပြီး ပြန်ဖတ်နိုင်ပါပြီ · '+id+' · 63,000 Ks · ငွေမချေရသေးပါ';
    }catch(e){info.textContent='TEST ONLY · '+String(e.message||'test_slip_unconfirmed');}finally{running=false;}
   });
  }
  if(role.role==='shopper'&&role.initialized){
   // The isolated bundle deliberately omits the legacy VIP/referral script.
   // Reuse its existing controls through the authenticated member_self route.
   let verifiedMember=null;
   window.getValidatedActiveVipMember=()=>verifiedMember;
   const refreshMember=async(typed)=>{
    const status=document.getElementById('tlmCheckoutMemberStatus'),wallet=document.getElementById('tlmCheckoutWalletRow'),amount=document.getElementById('tlmAvailWalletText'),check=document.getElementById('chkUseMemberWallet');
    const member=await window.tlmLegacyBoundedReadUi?.loadMemberSelf(typed||undefined).catch(()=>null);
    const m=member?.ok?member.member:null;
    window.tlmActiveReferral=null;verifiedMember=m?{...m,wallet:Number(m.walletCredit)||0}:null;window.tlmActiveMember=verifiedMember;
    window.tlmIsVipSystemEnabled=()=>!!window.tlmActiveMember;
    if(m){window.tlmMemberConfig={...window.tlmMemberConfig,[m.tier.toLowerCase()+'Pct']:m.discountPct};const input=document.getElementById('tlmMemberCodeInput');if(input)input.value=m.code;}
    if(status)status.textContent=m?m.code+' · '+m.tier+' · '+m.discountPct+'% OFF':'TEST Member အတည်ပြုရန်လိုပါသည်';
    if(wallet)wallet.style.display=m&&m.walletCredit>0?'block':'none';
    if(amount)amount.textContent=m?Number(m.walletCredit||0).toLocaleString():'0';
    if(check&&!m?.walletCredit)check.checked=false;
    if(typeof renderCartUI==='function')renderCartUI();return m;
   };
   window.applyMemberOrReferralCode=()=>refreshMember(document.getElementById('tlmMemberCodeInput')?.value.trim().toUpperCase());
   await window.tlmLegacyBoundedReady;await refreshMember();
   const code=document.createElement('input');code.type='password';code.autocomplete='off';code.placeholder='Test Member invite code';code.setAttribute('aria-label','Test Member invite code');bar.append(code);
   button('Test Member ချိတ်မည်',async()=>{const r=await rpc('/api/member-enrollment',{type:'claim',code:code.value.trim()});code.value='';if(r.ok)await refreshMember();info.textContent=r.ok?'TEST ONLY · Member အတည်ပြုပြီးပါပြီ':'TEST ONLY · '+(r.code||'member_unconfirmed');});
  }
  if(role.role==='owner'&&role.initialized){
   const candidate=document.createElement('input');candidate.placeholder='Test shopper Firebase UID';candidate.setAttribute('aria-label','Test shopper Firebase UID');bar.append(candidate);
   button('Test shopper ခွင့်ပြုချက်စစ်မည်',async()=>{const r=await rpc('/api/member-enrollment',{type:'eligibility',uid:candidate.value.trim()});info.textContent=r.ok?(r.eligible?'TEST ONLY · Test shopper အခွင့်ပြုချက် မှန်ပါသည်':'TEST ONLY · Test shopper အခွင့်ပြုချက် မကိုက်ညီပါ'):'TEST ONLY · '+(r.code||'eligibility_unconfirmed');});
   button('TEST Member Invite ထုတ်မည်',async()=>{if(!confirm('TEST ONLY: သီးသန့် Test shopper အကောင့်အတွက် ပိုင်ရှင်စစ်ဆေးပြီးဖြစ်ပါသလား?'))return;const r=await rpc('/api/member-enrollment',{type:'issue',identityReviewed:true});if(!r.ok){info.textContent='TEST ONLY · '+(r.code||'member_unconfirmed');return;}const input=document.createElement('input');input.readOnly=true;input.value=r.code;input.setAttribute('aria-label','One-time Test Member invite code');bar.append(input);info.textContent='TEST ONLY · တစ်ကြိမ်သုံး Invite ကို Test shopper အတွက်သာ သုံးပါ';});
  }
  if(role.role==='owner'&&role.initialized){
   button('Guest Test စတင်မည်',async()=>{const r=await rpc('/qa-guest-enable',{type:'open'});if(!r.ok){info.textContent='TEST ONLY · '+(r.code||'Guest setup မအောင်မြင်ပါ');return;}sessionStorage.removeItem('tlm-stock-test-token');location.reload();});
   button('Telegram Test Group ရှာမည်',async()=>{
    const r=await rpc('/qa-telegram-notify',{type:'discover'});info.textContent=r.ok?'TEST ONLY · Group ID: '+r.groupId:'TEST ONLY · '+(r.code||'Test group မတွေ့ပါ');
   });
   button('Telegram Test အကောင့်စစ်မည်',async()=>{
    const r=await rpc('/qa-telegram-notify',{type:'verify'});info.textContent=r.ok?'TEST ONLY · Telegram Test bot/group အတည်ပြုပြီး':'TEST ONLY · '+(r.code||'Telegram connection မအောင်မြင်ပါ');
   });
   for(const kind of ['order','chat'])button('Telegram Test '+kind+' ပို့မည်',async()=>{
    const events=await rpc('/qa-telegram-notify',{type:'events'});
    const eventId=events[kind==='order'?'orders':'chats']?.[0];
    if(!events.ok||!eventId){info.textContent='TEST ONLY · '+(events.code||'Test event မရှိပါ');return;}
    const r=await rpc('/qa-telegram-notify',{type:'notify',eventKind:kind,eventId});
    info.textContent=r.ok?'TEST ONLY · Telegram '+kind+' အတည်ပြုပြီး'+(r.replayed?' (တစ်ကြိမ်သာ)':''):'TEST ONLY · '+(r.code||'Telegram မအောင်မြင်ပါ');
   });
  }
  if(role.role==='owner'&&role.initialized)button('Admin Test Dashboard',async()=>{
    const r=await rpc('/qa-original-role',{type:'role'});if(!r.ok||r.role!=='owner'||!r.initialized)return;
    await window.tlmLegacyBoundedReady;
    await window.ensureAdminScriptLoaded(true);
    // Replace legacy RTDB inbox observers with the authenticated private list.
    // The original conversation detail and reply controls reuse the bounded UI.
    let inboxMode='active';
    const renderPrivateInbox=async()=>{
      const list=document.getElementById('adminChatSessionsListContainer'),ui=window.tlmLegacyPrivateChatUi;
      if(!list||!ui)return;
      const r=await ui.list().catch(()=>null);list.replaceChildren();
      const status=document.createElement('p');
      if(!r?.ok){status.textContent='Test Inbox ဖတ်၍မရပါ';list.append(status);return;}
      _adminChatsCache=Object.fromEntries(r.rows.map(x=>[x.id,{lastUpdate:x.last_update,status:x.status==='closed'?'done':'active',version:x.version}]));
      const rows=r.rows.filter(x=>inboxMode==='done'?x.status==='closed':x.status==='open');
      if(!rows.length){status.textContent='စမ်းသပ် စကားဝိုင်း မရှိသေးပါ';list.append(status);return;}
      for(const row of rows){
       const b=document.createElement('button');b.type='button';b.style.cssText='display:block;width:100%;padding:8px;margin:4px 0;overflow-wrap:anywhere;white-space:normal;color:#ffe7a4;background:#1e293b;border:1px solid #475569;border-radius:6px;text-align:left';b.textContent=row.id;b.dataset.chatSession=row.id;b.onclick=()=>selectAdminChatSession(row.id);list.append(b);
      }
    };
    window.renderAdminChatSessionsList=renderPrivateInbox;window.fastRenderAdminChatList=renderPrivateInbox;
    window.setAdminChatFilter=mode=>{inboxMode=mode==='done'?'done':'active';return renderPrivateInbox();};
    const catalog=await window.tlmLegacyBoundedReadUi.loadCatalog({admin:true});
    if(!catalog.ok)return;products=catalog.rows;
    const history=await window.fetchAdminOrdersWithPin();
    if(!history.ok)return;
    bar.style.zIndex='1';window.openModal('adminModal');if(typeof renderAdminProducts==='function')renderAdminProducts();if(typeof renderAdminOrders==='function')renderAdminOrders();
    // Legacy performance wrappers can leave the initially opened product tab
    // visible because important display overrides survive the normal switch.
    const admin=document.getElementById('adminModal');
    if(!document.getElementById('qa-admin-status')){
     const status=document.createElement('div');status.id='qa-admin-status';status.setAttribute('role','status');status.style.cssText='padding:8px;color:#ffe7a4;background:#702d15;text-align:center';status.textContent='TEST ONLY · စမ်းသပ် Admin';
     (admin.querySelector('.modal-content')||admin).prepend(status);
    }
    if(!admin.dataset.qaTabsBound){
     admin.dataset.qaTabsBound='1';
     admin.addEventListener('click',async e=>{
      const nav=e.target.closest?.('button.admin-nav-btn');if(!nav)return;
      const m=/switchAdminTab\('([A-Za-z0-9_]+)'/.exec(nav.getAttribute('onclick')||'');if(!m)return;
      const selected=admin.querySelector('#'+m[1]+'.admin-tab');if(!selected)return;
      e.preventDefault();e.stopImmediatePropagation();
      const who=await rpc('/qa-original-role',{type:'role'});if(!who.ok||who.role!=='owner')return;
      for(const t of admin.querySelectorAll('.admin-tab')){t.classList.toggle('active',t===selected);t.style.setProperty('display',t===selected?'block':'none','important');}
      for(const b of admin.querySelectorAll('.admin-nav-btn'))b.classList.toggle('active',b===nav);
      if(m[1]==='ordersTab'){await window.fetchAdminOrdersWithPin();if(typeof renderAdminOrders==='function')renderAdminOrders();}
      else if(m[1]==='productsTab'&&typeof renderAdminProducts==='function')renderAdminProducts();
      else if(m[1]==='customersTab'&&typeof renderAdminCustomers==='function')renderAdminCustomers();
      else if(m[1]==='liveChatAdminTab'&&typeof renderAdminChatSessionsList==='function')renderAdminChatSessionsList();
      else if(m[1]==='stockTab'&&typeof renderStockTable==='function')renderStockTable();
      else if(m[1]==='analyticsTab'&&typeof renderAnalytics==='function')renderAnalytics();
     },true);
    }
  });
 });
})();
