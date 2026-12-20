const PROJECT = 'tolimoli-myanmar-test';
const DB = 'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
const HOST = /^(?:qa-m810-preview|[0-9a-f]{8})\.tolimoli-myanmar\.pages\.dev$/u;
const FIXTURES = Object.freeze([
  {id:'QA-DEMO-01',payment:'COD',total:71000,collection:'COD: 71,000 MMK'},
  {id:'QA-DEMO-02',payment:'KBZPay',total:71000,collection:'DO NOT COLLECT'}
]);
const headers={'x-m810-auth-rev':'manual-redirect','content-type':'application/json; charset=utf-8','cache-control':'no-store',
  'x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',
  'referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'"};
function json(status,result,extra) { return new Response(JSON.stringify(result),{status,headers:{...headers,...extra}}); }
function testIdToken(request) {
  const value=request.headers.get('authorization')||'';
  if(value.length>8200 || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/u.test(value)) return null;
  const token=value.slice(7);
  try {
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    // Routing guard only: the authenticated read itself is verified by Firebase Rules.
    if(claims.aud!==PROJECT || claims.iss!=='https://securetoken.google.com/'+PROJECT ||
       typeof claims.sub!=='string' || !claims.sub || !Number.isFinite(claims.exp) || claims.exp<=Date.now()/1000) return null;
    return token;
  } catch { return null; }
}
function safeFixture(record, expected) {
  if(!record || record.id!==expected.id || record.payment!==expected.payment || record.total!==expected.total ||
     record.customer!=='စမ်းသပ်သူ' || record.phone!=='09000000000' ||
     record.address!=='စမ်းသပ်လမ်း အမှတ် ၁၂၃' || record.township!=='စမ်းသပ်မြို့' ||
     (expected.id==='QA-DEMO-02' && (record.deliveryService!=='ကားဂိတ်ချ Deli' || record.busGate!=='စမ်းသပ်ကားဂိတ်')))
    throw Error('Not an expected test order');
  return {id:record.id,customer:record.customer,phone:record.phone,address:record.address,township:record.township,
    payment:record.payment,total:record.total,collection:expected.collection,
    ...(expected.id==='QA-DEMO-02' ? {deliveryService:record.deliveryService,busGate:record.busGate} : {})};
}
export async function readQaOrders({request,env},transport=fetch) {
  const url=new URL(request.url);
  if(url.protocol!=='https:' || !HOST.test(url.hostname) || url.pathname!=='/qa-firebase-orders' ||
     url.search || env.APP_ENV!=='preview' || env.FIREBASE_DB_URL!==DB) return json(404,{ok:false});
  if(request.method!=='GET') return json(405,{ok:false},{allow:'GET'});
  const token=testIdToken(request);
  if(!token) return json(401,{ok:false,error:'Test sign-in required'});
  try {
    const orders=await Promise.all(FIXTURES.map(async expected=>{
      const target=new URL(DB+'/qa_m810_waybills/'+expected.id+'.json');
      target.searchParams.set('auth',token);
      const res=await transport(target.toString(),{method:'GET',headers:{accept:'application/json'},
        signal:AbortSignal.timeout(5500),redirect:'manual',cache:'no-store'});
      if(res.status===401 || res.status===403) throw new DOMException('Tests only','NotAllowedError');
      if(!res.ok) throw Error('Read failed');
      return safeFixture(await res.json(),expected);
    }));
    return json(200,{ok:true,source:'test-firebase',orders});
  } catch(e) {
    return e?.name==='NotAllowedError' ? json(403,{ok:false,error:'Test account has no access'}) :
      json(502,{ok:false,error:'Test order verification failed'});
  }
}
