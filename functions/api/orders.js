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

function getCorsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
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

function maskPhone(phone) {
  const s = String(phone || '').trim();
  if (s.length <= 6) return '***';
  return s.slice(0, 4) + '****' + s.slice(-3);
}

export async function onRequest(context) {
  const { request } = context;
  const validated = validateEnvironment(request, context.env, false);
  if (!validated) return environmentBlocked();
  // Fail closed in preview until verified customer identity and ownership checks exist.
  if (!validated.production) return environmentBlocked();

  const env = validated.env;
  const dbFetch = createPreviewFetch(validated, context.env.TEST_FIREBASE_SERVICE_ACCOUNT);
  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE_URL = validated.db;

  if (request.method === 'POST') {
    try {
      const orderData = await request.json();
      if (!orderData || !orderData.id || !Array.isArray(orderData.items) || orderData.items.length === 0) {
        return jsonResponse({ error: 'Order data, ID, or items missing' }, 400, cors);
      }

      if (typeof orderData.id !== 'string' || !orderData.id.trim() || /[.#$\[\]\/\\%\u0000-\u001f\u007f]/u.test(orderData.id)) {
        return jsonResponse({ error: 'Invalid order ID' }, 400, cors);
      }
      const orderUrl = withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(orderData.id)}.json`, env);
      const existingRes = await dbFetch(orderUrl, { headers: { 'X-Firebase-ETag': 'true' } });
      const existingOrder = existingRes.ok ? await existingRes.json() : null;
      if (existingOrder) {
        return jsonResponse({ error: 'Order ID already exists' }, 409, cors);
      }

      const prodRes = await dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_products.json`, env));
      const rawProducts = prodRes.ok ? await prodRes.json() : null;
      const productEntries = rawProducts
        ? (Array.isArray(rawProducts)
            ? rawProducts.map((p, idx) => [String(idx), p]).filter(([, p]) => Boolean(p))
            : Object.entries(rawProducts).filter(([, p]) => Boolean(p)))
        : [];

      if (!prodRes.ok || !rawProducts) {
        return jsonResponse({ error: 'Product catalog unavailable' }, 503, cors);
      }
      if (!existingRes.ok) {
        return jsonResponse({ error: 'Order lookup unavailable' }, 503, cors);
      }

      let verifiedSubTotal = 0;
      const verifiedItems = [];
      const outOfStockItems = [];
      const stockUpdates = new Map();

      for (const item of orderData.items) {
        const qty = Number(item?.qty);
        if (!item || !Number.isSafeInteger(qty) || qty < 1 || qty > 999) {
          return jsonResponse({ error: 'Invalid item quantity' }, 400, cors);
        }
        const matchedEntry = productEntries.find(([, p]) => p && String(p.id) === String(item.id));
        const matchedKey = matchedEntry ? matchedEntry[0] : null;
        const matched = matchedEntry ? matchedEntry[1] : null;

        if (matched && matched.stock !== undefined && matched.stock !== null && matched.stock !== '') {
          const currentStock = stockUpdates.has(matchedKey) ? stockUpdates.get(matchedKey).newStock : Number(matched.stock);
          if (!Number.isSafeInteger(currentStock) || currentStock < 0) {
            return jsonResponse({ error: 'Product stock requires verification' }, 422, cors);
          }
          {
            if (currentStock < qty) {
              outOfStockItems.push({
                id: matched.id,
                name: matched.name || item.name || 'ပစ္စည်း',
                available: Math.max(0, currentStock),
                requested: qty
              });
            } else if (matchedKey !== null) {
              stockUpdates.set(matchedKey, { key: matchedKey, newStock: Math.max(0, currentStock - qty) });
            }
          }
        }

        if (matched && Number.isFinite(Number(matched.price)) && Number(matched.price) > 0) {
          const realPrice = Number(matched.price);
          verifiedSubTotal += realPrice * qty;
          verifiedItems.push({ ...item, name: matched.name || item.name, price: realPrice, qty });
        } else {
          return jsonResponse({ error: 'Product price requires verification' }, 422, cors);
        }
      }

      if (outOfStockItems.length > 0) {
        const msgList = outOfStockItems.map(x => `${x.name} (လက်ကျန် ${x.available} ခုသာ ရှိတော့သည်)`).join(', ');
        return jsonResponse({ error: `ပစ္စည်းလက်ကျန် မလုံလောက်ပါ: ${msgList}`, outOfStockItems }, 409, cors);
      }

      const safeDiscount = Math.max(0, Math.min(verifiedSubTotal, Number(orderData.discount || orderData.discountAmount) || 0));
      const safeDeliveryFee = Math.max(0, Number(orderData.deliveryFee ?? orderData.deliFee) || 0);
      const verifiedTotal = Math.max(0, verifiedSubTotal - safeDiscount) + safeDeliveryFee;

      const safeOrder = {
        ...orderData,
        items: verifiedItems,
        subTotal: verifiedSubTotal,
        subtotal: verifiedSubTotal,
        discount: safeDiscount,
        discountAmount: safeDiscount,
        deliveryFee: safeDeliveryFee,
        deliFee: safeDeliveryFee,
        total: verifiedTotal,
        status: 'အော်ဒါလက်ခံရရှိ (Pending)',
        serverVerifiedAt: Date.now()
      };

      const orderETag = existingRes.headers.get('ETag');
      if (!orderETag) return jsonResponse({ error: 'Order concurrency check unavailable' }, 503, cors);
      const response = await dbFetch(orderUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'If-Match': orderETag },
        body: JSON.stringify(safeOrder)
      });

      if (response.status === 412) return jsonResponse({ error: 'Order ID already exists or changed' }, 409, cors);
      if (!response.ok) throw new Error('Firebase Order Write Failed');

      if (stockUpdates.size > 0) {
        await Promise.all(
          Array.from(stockUpdates.values()).map(u =>
            dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_products/${encodeURIComponent(u.key)}.json`, env), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ stock: u.newStock })
            }).catch(() => {})
          )
        );
        await dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_settings/catalogVersion.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Date.now())
        }).catch(() => {});
      }

      return jsonResponse({ success: true, orderId: safeOrder.id, total: verifiedTotal }, 200, cors);
    } catch (error) {
      return jsonResponse({ error: 'Order operation failed' }, 500, cors);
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

      const orderData = await request.json();
      if (!orderData || !orderData.id) {
        return jsonResponse({ error: 'Order data or ID missing' }, 400, cors);
      }

      if (typeof orderData.id !== 'string' || !orderData.id.trim() || /[.#$\[\]\/\\%\u0000-\u001f\u007f]/u.test(orderData.id)) {
        return jsonResponse({ error: 'Invalid order ID' }, 400, cors);
      }
      const orderUrl = withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(orderData.id)}.json`, env);
      const response = await dbFetch(orderUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      if (!response.ok) throw new Error('Firebase Order Update Failed');
      return jsonResponse({ success: true, orderId: orderData.id }, 200, cors);
    } catch (error) {
      return jsonResponse({ error: 'Order operation failed' }, 500, cors);
    }
  }

  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      const id = url.searchParams.get('id');
      const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;
      const clientPin = request.headers.get('x-admin-pin');
      const isAdmin = Boolean(SERVER_ADMIN_PIN && clientPin && String(clientPin).trim() === String(SERVER_ADMIN_PIN).trim());

      if (id) {
        const directRes = await dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(id)}.json`, env));
        let data = directRes.ok ? await directRes.json() : null;

        if (!data) {
          const allRes = await dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders.json`, env));
          const allData = allRes.ok ? await allRes.json() : null;
          if (allData) {
            const list = Array.isArray(allData) ? allData : Object.values(allData);
            data = list.find(o => o && String(o.id).toLowerCase() === String(id).toLowerCase()) || null;
          }
        }

        if (data && !isAdmin) {
          data = {
            id: data.id,
            customer: data.customer,
            phone: maskPhone(data.phone),
            township: data.township || '',
            items: data.items || [],
            subTotal: data.subTotal,
            discount: data.discount,
            deliveryFee: data.deliveryFee,
            total: data.total,
            paymentMethod: data.paymentMethod,
            deliveryService: data.deliveryService,
            trackingCode: data.trackingCode || '',
            status: data.status,
            date: data.date
          };
        }
        return jsonResponse(data, 200, cors);
      }

      if (!SERVER_ADMIN_PIN) {
        return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
      }
      if (!isAdmin) {
        return jsonResponse({ error: 'Unauthorized: လျှို့ဝှက် Admin PIN မှားယွင်းနေပါသည်' }, 401, cors);
      }

      const response = await dbFetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders.json`, env));
      if (!response.ok) throw new Error('Failed to fetch all orders');
      const data = await response.json();

      let ordersArray = [];
      if (data) {
        ordersArray = Array.isArray(data)
          ? data.filter(Boolean)
          : Object.keys(data).map(k => ({ id: k, ...data[k] }));
      }
      return jsonResponse(ordersArray, 200, cors);
    } catch (error) {
      return jsonResponse({ error: 'Order operation failed' }, 500, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}