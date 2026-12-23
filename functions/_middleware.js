// Offline candidate only. This gate is intentionally NOT wired into the live
// middleware. Deploying it would pause sales and must be approved separately.
// It covers Pages requests, not direct Firebase requests or cached PWA UI.
const approvedHosts=new Set(['https://www.tolimolimyanmar.com','https://tolimolimyanmar.com']);
const noStore={'Cache-Control':'private, no-store, max-age=0','Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
export function candidateHold(request,{phase}={}){
 const url=new URL(request.url);
 if(!approvedHosts.has(url.origin)||phase!=='frozen')return new Response('Not available.',{status:404,headers:noStore});
 // Deny every HTTP method and every path; no static HTML/JS or service-worker
 // cache refresh, no legacy /api prefix exceptions, no redirect to old writers.
 const body=request.method==='HEAD'?null:'ပြုပြင်ထိန်းသိမ်းမှု ပြုလုပ်နေပါသည်။ အော်ဒါအသစ် မတင်ပါနှင့်။';
 return new Response(body,{status:503,headers:{...noStore,'Retry-After':'300'}});
}

export async function onRequest({request}) { return candidateHold(request,{phase:'frozen'}); }
