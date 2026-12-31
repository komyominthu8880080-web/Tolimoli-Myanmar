self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname!=='/admin-install-test/'||event.request.mode!=='navigate')return;event.respondWith(fetch(event.request).catch(()=>new Response('TEST ONLY · Internet connection required. No production data.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})));});
