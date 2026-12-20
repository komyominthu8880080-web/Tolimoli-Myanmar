const TEST_DB = 'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
const testOrders = Object.freeze([
  Object.freeze({id:'QA-DEMO-01', payment:'COD', total:71000, collection:'COD: 71,000 MMK'}),
  Object.freeze({id:'QA-DEMO-02', payment:'KBZPay', total:71000, collection:'DO NOT COLLECT'})
]);
const strictHeaders = Object.freeze({'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'"});
function reply(status, result, extra={}) {
  return new Response(JSON.stringify(result), {status,headers:{...strictHeaders,...extra}});
}
function matchProof(left, right) {
  if (!/^[a-f0-9]{64}$/.test(left) || !/^[a-f0-9]{64}$/.test(right)) return false;
  let diff=0;
  for (let i=0;i<64;i++) diff |= left.charCodeAt(i)^right.charCodeAt(i);
  return diff===0;
}
export async function verifyFirebasePreview({request,env}, transport=fetch, now=Date.now()) {
  const url=new URL(request.url);
  if (url.protocol!=='https:' || url.hostname!=='qa-m810-preview.tolimoli-myanmar.pages.dev' ||
      url.pathname!=='/qa-firebase-check' || url.search ||
      env.APP_ENV!=='preview' || env.FIREBASE_DB_URL!==TEST_DB) return reply(404,{ok:false});
  if (request.method!=='GET') return reply(405,{ok:false},{allow:'GET'});
  if (!matchProof(request.headers.get('x-m810-preview-proof')||'',env.M810_PREVIEW_PROOF||'')) return reply(404,{ok:false});
  const expires = Date.parse(env.M810_TEST_READER_EXPIRES_AT||'');
  const token = env.M810_TEST_READER_TOKEN||'';
  if (!Number.isFinite(expires) || expires-now<=0 || expires-now>3600000 ||
      !/^[A-Za-z0-9._~-]{32,4096}$/.test(token)) return reply(503,{ok:false,error:'Test reader inactive'});
  try {
    const result=await Promise.all(testOrders.map(async expected=>{
      const res=await transport(TEST_DB+'/qa_m810_waybills/'+expected.id+'.json',{
        method:'GET',headers:{authorization:'Bearer '+token,accept:'application/json'},
        redirect:'error',signal:AbortSignal.timeout(5500)
      });
      if (!res.ok) throw Error('Firebase read failed');
      const row=await res.json();
      if (row?.id!==expected.id || row.payment!==expected.payment || row.total!==expected.total ||
          row.customer!=='စမ်းသပ်သူ' || row.phone!=='09000000000') throw Error('Expected fixture mismatch');
      return {id:expected.id,collection:expected.collection};
    }));
    return reply(200,{ok:true,source:'test-firebase',orders:result});
  } catch {
    return reply(502,{ok:false,error:'Test order verification failed'});
  }
}
