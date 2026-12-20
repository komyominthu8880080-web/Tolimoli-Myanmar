(function () {
  'use strict';
  const host='www.tolimolimyanmar.com';
  const origin='https://'+host;
  const path='/m810-print/';
  const pkg='mm.tolimoli.printtest.adminlivepilot';
  window.tlmM810AppIntent=function(ticket) {
    if(typeof ticket!=='string'||ticket.length<56||ticket.length>234||/[^A-Za-z0-9_-]/.test(ticket))return '';
    return 'intent://'+host+path+'#'+ticket+'#Intent;scheme=https;package='+pkg+
      ';S.browser_fallback_url='+encodeURIComponent(origin+path)+';end';
  };
  const link=document.getElementById('tlmM810Retry');
  if(!link||location.origin!==origin||location.pathname!==path||!/Android/i.test(navigator.userAgent))return;
  const target=window.tlmM810AppIntent(location.hash.slice(1));
  if(target){link.href=target;link.hidden=false;}
})();
