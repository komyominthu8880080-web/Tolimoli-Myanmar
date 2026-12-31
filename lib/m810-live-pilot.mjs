import { waybillFields } from './m810-waybill-raster.mjs';

export const LIVE = 'https://www.tolimolimyanmar.com';
const DB = 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
const ID = /^[A-Za-z0-9_-]{4,64}$/u;
const KEY = /^[A-Za-z0-9_-]{32,96}$/u;
const TOKEN = /^auth_\d{13}_[a-f0-9]{64}$/u;
const LIMIT = 2 * 3600 * 1000;
const fields = {
  customer: 160, address: 900, phone: 40, phone2: 12, township: 110, payment: 90, paymentMethod: 90,
  status: 110, deliveryService: 100, deliveryType: 100, busGateDetails: 160,
  busGate: 160, busLineName: 120, stationPhone: 40, voucherNo: 100,
};
function reply(status, body) {
  return Response.json(body, {status, headers: {
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy':'no-referrer',
    'X-M810-Pilot':'r1',
  }});
}
async function exactDevice(key,fingerprint) {
  if (!KEY.test(key||'') || !/^[a-f0-9]{64}$/u.test(fingerprint||'')) return false;
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
  const actual=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
  let mismatch=0; for(let i=0;i<actual.length;i++) mismatch|=actual.charCodeAt(i)^fingerprint.charCodeAt(i);
  return mismatch===0;
}
export function projectPrintable(row,id) {
  if (!row || typeof row!=='object' || Array.isArray(row) || row.id!==id) return null;
  if (!row.status || !row.customer || !row.address || !row.phone || !/^[0-9၀-၉+ ().-]{8,25}$/u.test(row.phone)) return null;
  if(row.phone2!==undefined&&row.phone2!==''&&(typeof row.phone2!=='string'||!/^09[0-9]{7,10}$/.test(row.phone2))) return null;
  const out={id};
  for (const [f,max] of Object.entries(fields)) {
    if (row[f]===undefined || row[f]===null || row[f]==='') continue;
    if (typeof row[f]!=='string' || row[f].length>max) return null;
    out[f]=row[f];
  }
  const total=typeof row.total==='number' ? row.total
    : typeof row.total==='string' && /^\d{1,15}$/u.test(row.total.trim()) ? Number(row.total) : NaN;
  if (!Number.isSafeInteger(total) || total<0) return null;
  out.total=total;
  try { waybillFields(out); } catch { return null; }
  return out;
}
export async function pilotRead({request,env}, {fetcher=fetch, now=Date.now, verifyAdmin}) {
  const url=new URL(request.url);
  const expire=Date.parse(env.M810_PILOT_EXPIRES_AT||'');
  const remaining=expire-now();
  const ids=typeof env.M810_PILOT_ORDER_IDS==='string' ? env.M810_PILOT_ORDER_IDS.split(',').map(v=>v.trim()) : [];
  const unavailable=()=>reply(404,{error:'Pilot unavailable'});
  if(url.origin!==LIVE || url.pathname!=='/api/m810-pilot' || url.search ||
     env.M810_PILOT_ENABLED!=='1' || env.M810_PILOT_DB_URL!==DB || (env.FIREBASE_DB_URL && env.FIREBASE_DB_URL!==DB) ||
     typeof env.FIREBASE_DB_SECRET!=='string'||!env.FIREBASE_DB_SECRET||
     !Number.isFinite(remaining)||remaining<=0||remaining>LIMIT||
     ids.length<1||ids.length>2||new Set(ids).size!==ids.length||ids.some(v=>!ID.test(v))||
     !/^[a-f0-9]{64}$/u.test(env.M810_PILOT_DEVICE_SHA256||'')) return unavailable();
  if(request.method!=='GET') return reply(405,{error:'Read only'});
  const id=request.headers.get('x-m810-order');
  const admin=request.headers.get('x-admin-token');
  if(!id||!ids.includes(id)||!TOKEN.test(admin||'')||
    !await exactDevice(request.headers.get('x-m810-device'),env.M810_PILOT_DEVICE_SHA256)) return unavailable();
  const capUrl=path=>{
    const target=new URL(path,DB);
    target.searchParams.set('auth',env.FIREBASE_DB_SECRET);
    return target;
  };
  // Manual mode is supported on older Pages runtimes. Reject every non-2xx
  // below without following Location or forwarding the Firebase credential.
  const get=target=>fetcher(target,{method:'GET',redirect:'manual',cache:'no-store',
    signal:AbortSignal.timeout(7000)});
  try {
    const pinResponse=await get(capUrl('/shop_admin_pin.json'));
    if(!pinResponse.ok) return reply(503,{error:'Pilot temporarily unavailable'});
    const pin=await pinResponse.json();
    const fallback=String(env.ADMIN_SECRET_PIN||env.ADMIN_PIN||'').trim();
    const currentPin=pin&&String(pin).trim().length>=4 ? String(pin).trim() : fallback;
    if(!currentPin||!await verifyAdmin(admin,currentPin)) return unavailable();
    if(now()>=expire) return unavailable();
    const r=await get(capUrl('/shop_orders/'+encodeURIComponent(id)+'.json'));
    if(!r.ok)return reply(503,{error:'Pilot temporarily unavailable'});
    const row=await r.json();
    if(now()>=expire) return unavailable();
    const order=projectPrintable(row,id);
    return order ? reply(200,{order}) : reply(422,{error:'Order not printable'});
  } catch { return reply(503,{error:'Pilot temporarily unavailable'}); }
}
