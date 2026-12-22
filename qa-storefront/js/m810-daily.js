(function () {
  'use strict';
  const HOST='https://www.tolimolimyanmar.com';
  const API='/api/m810-daily';
  let active=0;
  window.tlmDailyM810Order=function (orderId) {
    const generation=++active;
    const iosPanel=document.getElementById('tlmIosM810Panel');
    const iosLink=document.getElementById('tlmIosM810Link');
    if(iosPanel)iosPanel.hidden=true;
    if(iosLink)iosLink.removeAttribute('href');
    if(location.origin===HOST && /iPhone|iPad|iPod/i.test(navigator.userAgent) &&
        !/Android/i.test(navigator.userAgent) && iosPanel && iosLink &&
        typeof orderId==='string' && /^ORD-\d{8}-[A-Za-z0-9_-]{1,32}$/.test(orderId)) {
      const session=typeof window.getAdminToken==='function'?window.getAdminToken():'';
      if(typeof session==='string' && /^auth_\d{13}_[a-f0-9]{64}$/.test(session)) {
        iosLink.href='shortcuts://run-shortcut?name=Tolimoli%20M810';
        iosPanel.hidden=false;
      }
    }
    const panel=document.getElementById('tlmDailyM810Panel');
    const prepare=document.getElementById('tlmDailyM810Prepare');
    const link=document.getElementById('tlmDailyM810Link');
    const status=document.getElementById('tlmDailyM810Status');
    if(!panel||!prepare||!link||!status)return;
    panel.hidden=true; link.hidden=true; link.removeAttribute('href'); status.textContent='';
    prepare.disabled=false; prepare.onclick=null;
    if(location.origin!==HOST || !/Android/i.test(navigator.userAgent) ||
        typeof orderId!=='string'||!/^ORD-\d{8}-[A-Za-z0-9_-]{1,32}$/.test(orderId))return;
    const token=typeof window.getAdminToken==='function'?window.getAdminToken():'';
    if(typeof token!=='string'||!/^auth_\d{13}_[a-f0-9]{64}$/.test(token))return;
    const current=()=>generation===active&&window.getAdminToken()===token;
    const call=(method,headers)=>fetch(API,{method,headers,cache:'no-store',credentials:'same-origin',redirect:'error'});
    call('GET',{'x-m810-action':'available'}).then(async r=>{
      if(!r.ok||!(await r.json()).available||!current())return;
      panel.hidden=false;
      prepare.onclick=async function(){
        if(!current()||prepare.disabled)return;
        prepare.disabled=true; link.hidden=true; link.removeAttribute('href');
        const oldLabel=status.textContent='M810 ဖွင့်ရန် ပြင်ဆင်နေပါတယ်…';
        let code='M810-NETWORK';
        try {
          const r=await call('POST',{'x-m810-action':'prepare','x-admin-token':token,'x-m810-order':orderId});
          code='M810-'+r.status;
          const reply=r.ok?await r.json():{};
          if(!current())return;
          if(typeof reply.ticket!=='string'||!/^[A-Za-z0-9_-]{56,234}$/.test(reply.ticket))throw Error();
          const standalone=typeof window.matchMedia==='function'&&
            window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
          const intent=standalone&&typeof window.tlmM810AppIntent==='function'?window.tlmM810AppIntent(reply.ticket):'';
          link.href=intent||HOST+'/m810-print/#'+reply.ticket;
          link.hidden=false;
          status.textContent='M810 app ဖွင့်ပြီး Waybill ကို အရင်စစ်ပါ။';
        } catch {
          if(current()&&status.textContent===oldLabel)status.textContent=code==='M810-401'
            ? 'Admin အကောင့် ပြန်ဝင်ပြီး စမ်းပါ။ (M810-401)'
            : 'M810 link မရသေးပါ ('+code+')။ မူလ Waybill / Share / Save ကို ဆက်သုံးနိုင်ပါတယ်။';
        } finally { if(current())prepare.disabled=false; }
      };
    }).catch(()=>{});
  };
})();
