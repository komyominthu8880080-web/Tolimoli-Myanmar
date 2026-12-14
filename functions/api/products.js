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
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin'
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

export async function onRequest(context) {
  const { request, env } = context;
  const phaseHost = new URL(request.url).hostname;
  const phaseProduction = ['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(phaseHost) && env.APP_ENV !== 'preview';
  const phaseDb = String(env.FIREBASE_DB_URL || '').replace(/\/$/, '');
  if (!phaseProduction && (false || env.APP_ENV !== 'preview' || phaseDb !== 'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app')) {
    return new Response(JSON.stringify({ error: 'Preview operation disabled or environment invalid' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE = (phaseDb || (phaseProduction ? 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app' : ''));
  const FIREBASE_URL = withFbAuth(`${FIREBASE_BASE}/shop_products.json`, env);
  const VERSION_URL = withFbAuth(`${FIREBASE_BASE}/shop_settings/catalogVersion.json`, env);

  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      const hasVersion = Boolean(url.searchParams.get('v'));
      const cacheControl = hasVersion
        ? 'public, s-maxage=3600, stale-while-revalidate=86400'
        : 'public, s-maxage=300, stale-while-revalidate=600';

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
      const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;
      if (!SERVER_ADMIN_PIN) {
        return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
      }

      const clientPin = request.headers.get('x-admin-pin');
      if (!clientPin || String(clientPin).trim() !== String(SERVER_ADMIN_PIN).trim()) {
        return jsonResponse({ error: 'Unauthorized: Admin PIN မှားယွင်းနေပါသည်' }, 401, cors);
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