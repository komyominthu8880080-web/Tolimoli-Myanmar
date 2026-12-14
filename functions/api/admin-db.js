import { createPreviewFetch } from '../../lib/preview-fetch.js';
import { validateEnvironment, environmentBlocked } from '../../lib/environment.js';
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
  'support_chats', 'shop_settings', 'delivery_rates', 'shop_members', 'shop_member_config'
];

function safeDbPath(value) {
  if (typeof value !== 'string') return null;
  const parts = value.replace(/^\/+|\/+$/g, '').split('/');
  if (!ALLOWED_ROOT_PATHS.includes(parts[0]) ||
      parts.some(part => !part || /[.#$\[\]\\%?\u0000-\u001f\u007f]/u.test(part))) return null;
  return parts.map(encodeURIComponent).join('/');
}

// Reject malformed multipath updates before forwarding to privileged RTDB.
function validPatch(value, base) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  if (!keys.length) return false;
  const seen = new Set(keys);
  return keys.every(key => {
    const parts = key.split('/');
    if (parts.some(part => !part || ['__proto__','constructor','prototype'].includes(part))) return false;
    if (!safeDbPath(base + '/' + key)) return false;
    return !parts.slice(0,-1).some((_,i)=>seen.has(parts.slice(0,i+1).join('/')));
  });
}

function getCorsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin'
  };
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors, 'Cache-Control': 'no-store' }
  });
}

function withFbAuth(url, env) {
  const secret = env.FIREBASE_DB_SECRET;
  if (!secret) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(secret)}`;
}

export async function onRequest(context) {
  const { request } = context;
  const validated = validateEnvironment(request, context.env, false);
  if (!validated) return environmentBlocked();
  const env = validated.env;
  const dbFetch = createPreviewFetch(validated, context.env.TEST_FIREBASE_SERVICE_ACCOUNT);
  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;
  if (!SERVER_ADMIN_PIN) {
    return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
  }

  const clientPin = request.headers.get('x-admin-pin');
  if (!clientPin || String(clientPin).trim() !== String(SERVER_ADMIN_PIN).trim()) {
    return jsonResponse({ error: 'Unauthorized: Admin PIN မှားယွင်းနေပါသည်' }, 401, cors);
  }

  const FIREBASE_BASE = validated.db;

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const rawPath = safeDbPath(url.searchParams.get('path'));
    if (!rawPath) {
      return jsonResponse({ error: 'Path not allowed' }, 403, cors);
    }
    try {
      const fbRes = await dbFetch(withFbAuth(`${FIREBASE_BASE}/${rawPath}.json`, env));
      if (!fbRes.ok) return jsonResponse({ error: 'Database read failed' }, 502, cors);
      const data = await fbRes.json();
      return jsonResponse(data, 200, cors);
    } catch (err) {
      return jsonResponse({ error: 'Database operation failed' }, 502, cors);
    }
  }

  if (request.method === 'POST') {
    try {
      const { path, op, value } = (await request.json()) || {};
      const cleanPath = safeDbPath(path);

      if (!cleanPath) {
        return jsonResponse({ error: `Path "${cleanPath}" is not allowed` }, 403, cors);
      }

      const methodMap = { set: 'PUT', update: 'PATCH', push: 'POST', remove: 'DELETE' };
      const httpMethod = Object.hasOwn(methodMap, op) ? methodMap[op] : null;
      if (!httpMethod) return jsonResponse({ error: 'Invalid operation' }, 400, cors);

      if (httpMethod === 'PATCH' && !validPatch(value, path.replace(/^\/+|\/+$/g, ''))) {
        return jsonResponse({ error: 'Invalid update paths' }, 400, cors);
      }
      if (httpMethod !== 'DELETE' && value === undefined) {
        return jsonResponse({ error: 'Missing value' }, 400, cors);
      }
      const fetchOpts = { method: httpMethod, headers: { 'Content-Type': 'application/json' } };
      if (httpMethod !== 'DELETE') {
        fetchOpts.body = JSON.stringify(value === undefined ? null : value);
      }

      const fbRes = await dbFetch(withFbAuth(`${FIREBASE_BASE}/${cleanPath}.json`, env), fetchOpts);
      if (!fbRes.ok) {
        const errTxt = await fbRes.text();
        throw new Error(errTxt || 'Firebase Admin Write Failed');
      }
      const data = await fbRes.json();
      return jsonResponse({ success: true, data }, 200, cors);
    } catch (err) {
      return jsonResponse({ error: 'Database operation failed' }, 502, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}