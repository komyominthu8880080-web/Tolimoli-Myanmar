const ALLOWED_ORIGINS = [
  'https://www.tolimolimyanmar.com',
  'https://tolimolimyanmar.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

function getCorsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin, x-admin-token'
  };
}

function jsonResponse(data, status, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders }
  });
}

function withFbAuth(url, env) {
  const secret = env.FIREBASE_DB_SECRET;
  if (!secret) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(secret)}`;
}

async function getActiveServerPin(env, fbBase) {
  const envPin = String(env.ADMIN_SECRET_PIN || env.ADMIN_PIN || '').trim();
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

async function verifyAdminAuth(headerValue, serverPin) {
  if (!headerValue || !serverPin) return false;
  const val = String(headerValue).trim();
  if (val === String(serverPin).trim()) return true;
  if (val.startsWith('auth_')) {
    const parts = val.split('_');
    if (parts.length !== 3) return false;
    const ts = parts[1];
    const sig = parts[2];
    const tsNum = Number(ts);
    if (!tsNum || Math.abs(Date.now() - tsNum) > 24 * 60 * 60 * 1000) return false;
    try {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(serverPin), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(ts));
      const expected = Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
      return expected === sig;
    } catch (_) {
      return false;
    }
  }
  return false;
}

export async function onRequest(context) {
  const { request, env } = context;
  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
  const FIREBASE_URL = withFbAuth(`${FIREBASE_BASE}/shop_products.json`, env);
  const VERSION_URL = withFbAuth(`${FIREBASE_BASE}/shop_settings/catalogVersion.json`, env);

  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      const hasVersion = Boolean(url.searchParams.get('v'));
      const cacheControl = hasVersion
        ? 'public, s-maxage=3600, stale-while-revalidate=86400'
        : 'public, s-maxage=120, stale-while-revalidate=300';

      const response = await fetch(FIREBASE_URL);
      if (!response.ok) throw new Error('Firebase Fetch Failed');
      const data = await response.json();
      return jsonResponse(data, 200, { ...cors, 'Cache-Control': cacheControl });
    } catch (error) {
      return jsonResponse({ error: error.message }, 500, cors);
    }
  }

  if (request.method === 'PUT') {
    try {
      const activePin = await getActiveServerPin(env, FIREBASE_BASE);
      if (!activePin) {
        return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
      }

      const authHeader = request.headers.get('x-admin-token') || request.headers.get('x-admin-pin');
      const isAuthorized = await verifyAdminAuth(authHeader, activePin);
      if (!isAuthorized) {
        return jsonResponse({ error: 'Unauthorized: Admin authentication failed' }, 401, cors);
      }

      const updatedProducts = await request.json();
      if (!Array.isArray(updatedProducts)) {
        return jsonResponse({ error: 'Invalid products data format' }, 400, cors);
      }

      const response = await fetch(FIREBASE_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProducts)
      });

      if (!response.ok) throw new Error('Failed to update products');

      const newVersion = Date.now();
      await fetch(VERSION_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newVersion)
      }).catch(() => {});

      return jsonResponse({ success: true, catalogVersion: newVersion }, 200, cors);
    } catch (error) {
      return jsonResponse({ error: error.message }, 500, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}