const ALLOWED_ORIGINS = [
  'https://www.tolimolimyanmar.com',
  'https://tolimolimyanmar.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

function getCorsHeaders(request, methods = 'POST, OPTIONS', headers = 'Content-Type') {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': headers
  };
}

function jsonResponse(data, status, corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders }
  });
}

function withFbAuth(url, env) {
  const secret = env.FIREBASE_DB_SECRET;
  if (!secret) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(secret)}`;
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function getActiveServerPin(env) {
  const envPin = String(env.ADMIN_SECRET_PIN || env.ADMIN_PIN || '').trim();
  const fbBase = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
  try {
    const res = await fetch(withFbAuth(`${fbBase}/shop_admin_pin.json`, env));
    if (res.ok) {
      const dbPin = await res.json();
      if (dbPin && String(dbPin).trim().length >= 4) {
        return String(dbPin).trim();
      }
    }
  } catch (_) {}
  return envPin;
}

export async function onRequest(context) {
  const { request, env } = context;
  const cors = getCorsHeaders(request, 'POST, OPTIONS', 'Content-Type');

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);

  let body = {};
  try { body = await request.json(); } catch (_) {}

  const { pin } = body;
  const activePin = await getActiveServerPin(env);

  if (!activePin) {
    return jsonResponse({ success: false, error: 'Server Admin PIN is not configured' }, 500, cors);
  }

  if (pin && String(pin).trim() === activePin) {
    const ts = String(Date.now());
    const sig = await hmacSha256Hex(activePin, ts);
    return jsonResponse({ success: true, token: `auth_${ts}_${sig}` }, 200, cors);
  }

  return jsonResponse({ success: false, error: 'PIN နံပါတ် မှားယွင်းနေပါသည်' }, 401, cors);
}