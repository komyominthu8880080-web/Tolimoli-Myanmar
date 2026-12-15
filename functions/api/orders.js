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
    } catch (_) { return false; }
  }
  return false;
}

const _orderRateMap = new Map();
function checkOrderRateLimit(ip, maxPerWindow = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const key = String(ip || 'unknown');
  let entry = _orderRateMap.get(key);
  if (!entry || now - entry.start > windowMs) {
    entry = { start: now, count: 0 };
  }
  entry.count += 1;
  _orderRateMap.set(key, entry);
  if (_orderRateMap.size > 5000) {
    for (const [k, v] of _orderRateMap) {
      if (now - v.start > windowMs) _orderRateMap.delete(k);
    }
  }
  return entry.count <= maxPerWindow;
}

function maskPhone(phone) {
  const s = String(phone || '').trim();
  if (s.length <= 6) return '***';
  return s.slice(0, 4) + '****' + s.slice(-3);
}

export async function onRequest(context) {
  const { request, env } = context;
  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE_URL = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
  const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;

  if (request.method === 'POST') {
    try {
      const clientIp = (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
      if (!checkOrderRateLimit(clientIp)) {
        return jsonResponse({ error: 'Order requests too frequent. Please wait a few minutes.' }, 429, cors);
      }
      const orderData = await request.json();
      if (!orderData || !orderData.id || !Array.isArray(orderData.items) || orderData.items.length === 0) {
        return jsonResponse({ error: 'Order data, ID, or items missing' }, 400, cors);
      }

      const orderUrl = withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(orderData.id)}.json`, env);
      const existingRes = await fetch(orderUrl);
      const existingOrder = existingRes.ok ? await existingRes.json() : null;
      if (existingOrder) {
        return jsonResponse({ error: 'Order ID already exists' }, 409, cors);
      }

      const prodRes = await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_products.json`, env));
      const rawProducts = prodRes.ok ? await prodRes.json() : null;
      const productEntries = rawProducts
        ? (Array.isArray(rawProducts)
            ? rawProducts.map((p, idx) => [String(idx), p]).filter(([, p]) => Boolean(p))
            : Object.entries(rawProducts).filter(([, p]) => Boolean(p)))
        : [];

      let verifiedSubTotal = 0;
      const verifiedItems = [];
      const outOfStockItems = [];
      const stockUpdates = [];

      for (const item of orderData.items) {
        const qty = Math.max(1, Math.min(999, Math.floor(Number(item.qty) || 1)));
        const matchedEntry = productEntries.find(([, p]) => p && String(p.id) === String(item.id));
        const matchedKey = matchedEntry ? matchedEntry[0] : null;
        const matched = matchedEntry ? matchedEntry[1] : null;

        if (matched && matched.stock !== undefined && matched.stock !== null && matched.stock !== '') {
          const currentStock = Number(matched.stock);
          if (!Number.isNaN(currentStock)) {
            if (currentStock < qty) {
              outOfStockItems.push({
                id: matched.id,
                name: matched.name || item.name || 'ပစ္စည်း',
                available: Math.max(0, currentStock),
                requested: qty
              });
            } else if (matchedKey !== null) {
              stockUpdates.push({ key: matchedKey, newStock: Math.max(0, currentStock - qty) });
            }
          }
        }

        if (matched && Number(matched.price) > 0) {
          const realPrice = Number(matched.price);
          verifiedSubTotal += realPrice * qty;
          verifiedItems.push({ ...item, name: matched.name || item.name, price: realPrice, qty });
        } else {
          const fallbackPrice = Math.max(100, Number(item.price) || 0);
          verifiedSubTotal += fallbackPrice * qty;
          verifiedItems.push({ ...item, price: fallbackPrice, qty });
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
        status: 'အော်ဒာ့လက်ခံရရှိ (Pending)',
        serverVerifiedAt: Date.now()
      };

      const response = await fetch(orderUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(safeOrder)
      });

      if (!response.ok) throw new Error('Firebase Order Write Failed');

      if (stockUpdates.length > 0) {
        await Promise.all(
          stockUpdates.map(u =>
            fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_products/${encodeURIComponent(u.key)}.json`, env), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ stock: u.newStock })
            }).catch(() => {})
          )
        );
        await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_settings/catalogVersion.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Date.now())
        }).catch(() => {});
      }

      return jsonResponse({ success: true, orderId: safeOrder.id, total: verifiedTotal }, 200, cors);
    } catch (error) {
      return jsonResponse({ error: error.message }, 500, cors);
    }
  }

  if (request.method === 'PUT') {
    try {
      if (!SERVER_ADMIN_PIN) {
        return jsonResponse({ error: 'Server Admin PIN is not configured' }, 500, cors);
      }

      const authHeader = request.headers.get('x-admin-token') || request.headers.get('x-admin-pin');
      const isAdmin = await verifyAdminAuth(authHeader, SERVER_ADMIN_PIN);
      if (!isAdmin) {
        return jsonResponse({ error: 'Unauthorized: Admin authentication failed' }, 401, cors);
      }

      const orderData = await request.json();
      if (!orderData || !orderData.id) {
        return jsonResponse({ error: 'Order data or ID missing' }, 400, cors);
      }

      const orderUrl = withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(orderData.id)}.json`, env);
      const response = await fetch(orderUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      if (!response.ok) throw new Error('Firebase Order Update Failed');
      return jsonResponse({ success: true, orderId: orderData.id }, 200, cors);
    } catch (error) {
      return jsonResponse({ error: error.message }, 500, cors);
    }
  }

  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      const id = url.searchParams.get('id');
      const authHeader = request.headers.get('x-admin-token') || request.headers.get('x-admin-pin');
      const isAdmin = await verifyAdminAuth(authHeader, SERVER_ADMIN_PIN);

      if (id) {
        const directRes = await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders/${encodeURIComponent(id)}.json`, env));
        let data = directRes.ok ? await directRes.json() : null;

        if (!data) {
          const allRes = await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders.json`, env));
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
        return jsonResponse({ error: 'Unauthorized: Admin authentication failed' }, 401, cors);
      }

      const response = await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders.json`, env));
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
      return jsonResponse({ error: error.message }, 500, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}
