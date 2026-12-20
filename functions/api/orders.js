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

export async function verifyAdminAuth(headerValue, serverPin) {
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

function normalizeMyanmarPhone(raw) {
  if (!raw) return '';
  const mmMap = { '၀':'0','၁':'1','၂':'2','၃':'3','၄':'4','၅':'5','၆':'6','၇':'7','၈':'8','၉':'9' };
  let digits = String(raw).replace(/[၀-၉]/g, ch => mmMap[ch] || ch).replace(/[^0-9]/g, '');
  if (digits.startsWith('959')) digits = '0' + digits.slice(2);
  else if (digits.startsWith('95') && digits.length >= 10) digits = '0' + digits.slice(2);
  return digits;
}

function maskPhone(phone) {
  const s = normalizeMyanmarPhone(phone) || String(phone || '').trim();
  if (s.length <= 6) return '***';
  return s.slice(0, 4) + '****' + s.slice(-3);
}

function isProductNonCodServer(p) {
  if (!p || typeof p !== 'object') return false;
  if (p.isNonCod === true || p.nonCod === true || p.codDisabled === true || p.prepaidOnly === true) return true;
  const cats = Array.isArray(p.categories) ? p.categories : (p.category ? [p.category] : []);
  return cats.some(c => {
    const s = String(c || '').toLowerCase();
    return s.includes('cod မရ') || s.includes('codမရ') || s.includes('ငွေချေမရ') || s.includes('non-cod') || s.includes('no-cod') || s.includes('prepaid');
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE_URL = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
  const SERVER_ADMIN_PIN = await getActiveServerPin(env, FIREBASE_BASE_URL);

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

      const normalizedPhone = normalizeMyanmarPhone(orderData.phone);
      if (normalizedPhone.length < 8 || normalizedPhone.length > 12) {
        return jsonResponse({ error: 'ဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်သွင်းပေးပါ (ဥပမာ- 09xxxxxxxxx)' }, 400, cors);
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
      let hasNonCodProduct = false;

      for (const item of orderData.items) {
        const qty = Math.max(1, Math.min(999, Math.floor(Number(item.qty) || 1)));
        const matchedEntry = productEntries.find(([, p]) => p && String(p.id) === String(item.id));
        const matchedKey = matchedEntry ? matchedEntry[0] : null;
        const matched = matchedEntry ? matchedEntry[1] : null;

        if (matched && isProductNonCodServer(matched)) {
          hasNonCodProduct = true;
        }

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
              const patchPayload = { stock: Math.max(0, currentStock - qty) };
              if (item.color && Array.isArray(matched.colorVariants)) {
                patchPayload.colorVariants = matched.colorVariants.map(v => {
                  if (v && String(v.color).trim() === String(item.color).trim()) {
                    return { ...v, qty: Math.max(0, (Number(v.qty) || 0) - qty) };
                  }
                  return v;
                });
              }
              stockUpdates.push({ key: matchedKey, patchPayload });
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

      const payStr = String(orderData.payment || orderData.paymentMethod || '').toLowerCase();
      if (hasNonCodProduct && (payStr === 'cod' || payStr.includes('ပစ္စည်းရောက်'))) {
        return jsonResponse({
          error: 'COD မရသော ပစ္စည်း ပါဝင်နေသဖြင့် KPay / WavePay / Banking ဖြင့်သာ ငွေကြိုလွှဲမှာယူနိုင်ပါသည်'
        }, 400, cors);
      }

      if (outOfStockItems.length > 0) {
        const msgList = outOfStockItems.map(x => `${x.name} (လက်ကျန် ${x.available} ခုသာ ရှိတော့သည်)`).join(', ');
        return jsonResponse({ error: `ပစ္စည်းလက်ကျန် မလုံလောက်ပါ: ${msgList}`, outOfStockItems }, 409, cors);
      }

      const rawDiscount = Math.max(0, Number(orderData.discount || orderData.discountAmount) || 0);
      const maxAllowedDiscount = Math.round(verifiedSubTotal * 0.5);
      const safeDiscount = Math.min(verifiedSubTotal, rawDiscount, maxAllowedDiscount);
      const safeDeliveryFee = Math.max(0, Number(orderData.deliveryFee ?? orderData.deliFee) || 0);
      const verifiedTotal = Math.max(0, verifiedSubTotal - safeDiscount) + safeDeliveryFee;

      const safeOrder = {
        ...orderData,
        phone: normalizedPhone,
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
              body: JSON.stringify(u.patchPayload)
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
      const phoneQuery = normalizeMyanmarPhone(url.searchParams.get('phone') || '');
      const authHeader = request.headers.get('x-admin-token') || request.headers.get('x-admin-pin');
      const isAdmin = await verifyAdminAuth(authHeader, SERVER_ADMIN_PIN);

      if (id || phoneQuery) {
        const allRes = await fetch(withFbAuth(`${FIREBASE_BASE_URL}/shop_orders.json`, env));
        const allData = allRes.ok ? await allRes.json() : null;
        const list = allData
          ? (Array.isArray(allData) ? allData.filter(Boolean) : Object.keys(allData).map(k => ({ id: k, ...allData[k] })))
          : [];

        if (id) {
          const found = list.find(o => o && String(o.id).toLowerCase() === String(id).toLowerCase()) || null;
          if (!found) return jsonResponse(null, 200, cors);
          if (isAdmin) return jsonResponse(found, 200, cors);
          return jsonResponse({
            id: found.id,
            customer: found.customer,
            phone: maskPhone(found.phone),
            township: found.township || '',
            items: (found.items || []).map(it => ({ name: it.name, color: it.color || '', qty: it.qty, price: it.price })),
            subTotal: found.subTotal,
            discount: found.discount,
            deliveryFee: found.deliveryFee,
            total: found.total,
            payment: found.payment || found.paymentMethod || '',
            deliveryService: found.deliveryService || '',
            busLineName: found.busLineName || '',
            stationPhone: found.stationPhone || '',
            stationAddress: found.stationAddress || '',
            voucherNo: found.voucherNo || '',
            voucherImgUrl: found.voucherImgUrl || '',
            status: found.status,
            cancelRemark: found.cancelRemark || '',
            date: found.date
          }, 200, cors);
        }

        if (phoneQuery.length >= 8) {
          const matchedList = list.filter(o => o && normalizeMyanmarPhone(o.phone) === phoneQuery);
          if (isAdmin) return jsonResponse(matchedList, 200, cors);
          return jsonResponse(matchedList.map(found => ({
            id: found.id,
            customer: found.customer,
            phone: maskPhone(found.phone),
            township: found.township || '',
            items: (found.items || []).map(it => ({ name: it.name, color: it.color || '', qty: it.qty, price: it.price })),
            subTotal: found.subTotal,
            discount: found.discount,
            deliveryFee: found.deliveryFee,
            total: found.total,
            payment: found.payment || found.paymentMethod || '',
            deliveryService: found.deliveryService || '',
            busLineName: found.busLineName || '',
            stationPhone: found.stationPhone || '',
            stationAddress: found.stationAddress || '',
            voucherNo: found.voucherNo || '',
            voucherImgUrl: found.voucherImgUrl || '',
            status: found.status,
            cancelRemark: found.cancelRemark || '',
            date: found.date
          })), 200, cors);
        }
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