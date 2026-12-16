const ALLOWED_ORIGINS = [
  'https://www.tolimolimyanmar.com',
  'https://tolimolimyanmar.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

const ALLOWED_ROOT_PATHS = [
  'shop_stock_config', 'shop_min_order_presets', 'shop_products', 'products',
  'shop_vip_config', 'shop_categories', 'shop_delivery_config', 'shop_delivery_stations',
  'shop_discounts', 'foc_campaign_settings', 'articles', 'lucky_draws',
  'chat_quick_replies', 'chat_qr_accounts', 'shop_coupon_categories',
  'shop_community_threads', 'shop_bot_faq_chips', 'shop_bot_keyword_rules',
  'order_updates', 'loyalty_settings', 'customer_points_adjustments',
  'combo_deals', 'shop_promo_status', 'shop_station_types',
  'shop_discount_reason_presets', 'shop_auto_approve_comm', 'shop_news',
  'support_chats', 'shop_settings', 'delivery_rates', 'shop_members',
  'shop_member_config', 'shop_admin_pin', 'shop_bot_config', 'admin_customer_notes'
];

function getCorsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin, x-admin-token'
  };
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors }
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
  const activePin = await getActiveServerPin(env, FIREBASE_BASE);

  if (!activePin) {
    return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
  }

  const authHeader = request.headers.get('x-admin-token') || request.headers.get('x-admin-pin');
  const isAuthorized = await verifyAdminAuth(authHeader, activePin);
  if (!isAuthorized) {
    return jsonResponse({ error: 'Unauthorized: Admin authentication failed' }, 401, cors);
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const rawPath = String(url.searchParams.get('path') || '').replace(/^\/+|\/+$/g, '');
    const rootNode = rawPath.split('/')[0];
    if (!ALLOWED_ROOT_PATHS.includes(rootNode)) {
      return jsonResponse({ error: 'Path not allowed' }, 403, cors);
    }
    try {
      const fbRes = await fetch(withFbAuth(`${FIREBASE_BASE}/${rawPath}.json`, env));
      const data = await fbRes.json();
      return jsonResponse(data, 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  if (request.method === 'POST') {
    try {
      const { path, op, value } = (await request.json()) || {};
      const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
      const rootNode = cleanPath.split('/')[0];

      if (!cleanPath || !ALLOWED_ROOT_PATHS.includes(rootNode)) {
        return jsonResponse({ error: `Path "${cleanPath}" is not allowed` }, 403, cors);
      }

      const methodMap = { set: 'PUT', update: 'PATCH', push: 'POST', remove: 'DELETE' };
      const httpMethod = methodMap[op];
      if (!httpMethod) return jsonResponse({ error: 'Invalid operation' }, 400, cors);

      const fetchOpts = { method: httpMethod, headers: { 'Content-Type': 'application/json' } };
      if (httpMethod !== 'DELETE') {
        fetchOpts.body = JSON.stringify(value === undefined ? null : value);
      }

      const fbRes = await fetch(withFbAuth(`${FIREBASE_BASE}/${cleanPath}.json`, env), fetchOpts);
      if (!fbRes.ok) {
        const errTxt = await fbRes.text();
        throw new Error(errTxt || 'Firebase Admin Write Failed');
      }
      const data = await fbRes.json();
      return jsonResponse({ success: true, data }, 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}