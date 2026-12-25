// Admin-only worker. Network-only; never persist user data, auth, pages,
// scripts, or API traffic. No cache storage, eager fetches, or background sync.
// More specific /admin/ scope keeps the storefront's worker and app distinct.
const OFFLINE_HTML='<!doctype html><html lang="my"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0c1320"><title>Tolimoli Admin · Offline</title><style>body{margin:0;background:#0c1320;color:#e9cf94;font:16px/1.7 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center}main{max-width:340px;padding:26px;text-align:center}a{display:inline-block;background:#e6c58b;color:#0c1320;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold}</style><main><h1>Tolimoli Admin</h1><p>အင်တာနက် ဆက်သွယ်မှု မရသေးပါ။ Stock / အော်ဒါကို Offline မှာ မပြင်နိုင်ပါ။</p><p>အင်တာနက် ရပြီဆိုရင် Admin ကို ပြန်ဖွင့်ပါ။</p><a href="/admin/">ပြန်ဖွင့်မည်</a></main></html>';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 // No intercept, queue, replay or caching of data and API calls, or buyer pages.
 if(req.method!=='GET'||req.mode!=='navigate')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin||!/^\/admin\/(?:index\.html)?$/.test(url.pathname)||url.search)return;
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>new Response(OFFLINE_HTML,{status:503,headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
 }})));
});
