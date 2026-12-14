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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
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

function normalizeMmPhone(phone) {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('959')) digits = '09' + digits.slice(3);
  else if (digits.startsWith('9') && !digits.startsWith('09')) digits = '0' + digits;
  else if (digits && !digits.startsWith('09')) digits = '09' + digits;
  return digits;
}

export async function onRequest(context) {
  const { request, env } = context;
  // Preview must never invoke production external services or share caches.
  if (env.APP_ENV === 'preview' || !['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(new URL(request.url).hostname)) {
    return new Response('Disabled outside production', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });
  if (request.method !== 'POST') return jsonResponse({ success: false, message: 'Method Not Allowed' }, 405, cors);

  try {
    const { phone, orderId, totalAmount, customerName } = (await request.json()) || {};

    if (!phone || !orderId) {
      return jsonResponse({ success: false, message: 'Phone and Order ID are required' }, 400, cors);
    }

    const formattedPhone = normalizeMmPhone(phone);
    if (!/^09\d{7,9}$/.test(formattedPhone)) {
      return jsonResponse({ success: false, message: 'Invalid Myanmar phone number' }, 400, cors);
    }

    const FIREBASE_BASE = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
    let matchedOrder = null;
    try {
      const directCheck = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_orders/${encodeURIComponent(orderId)}.json`, env));
      const directData = directCheck.ok ? await directCheck.json() : null;
      if (directData && (directData.id || directData.phone)) {
        matchedOrder = directData;
      } else {
        const allRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_orders.json`, env));
        const allData = allRes.ok ? await allRes.json() : null;
        const list = Array.isArray(allData) ? allData : Object.values(allData || {});
        matchedOrder = list.find(o => o && String(o.id) === String(orderId)) || null;
      }
    } catch (_) {}

    if (!matchedOrder) {
      return jsonResponse({ success: false, message: 'Valid order not found' }, 403, cors);
    }
    if (matchedOrder.phone && normalizeMmPhone(matchedOrder.phone) !== formattedPhone) {
      return jsonResponse({ success: false, message: 'Phone number does not match order' }, 403, cors);
    }
    if (matchedOrder.smsSent) {
      return jsonResponse({ success: true, skipped: 'SMS already sent for this order' }, 200, cors);
    }

    const SMS_KEY = env.SMSPOH_API_KEY || '';
    const SMS_SECRET = env.SMSPOH_API_SECRET || '';
    const SMS_SENDER = env.SMSPOH_SENDER || 'SMSPoh';

    if (!SMS_KEY || !SMS_SECRET) {
      return jsonResponse({ success: false, message: 'SMSPOH Credentials missing' }, 200, cors);
    }

    const base64Token = btoa(`${SMS_KEY}:${SMS_SECRET}`);
    const isTestMode = SMS_SENDER === 'SMSPoh';
    const verifiedTotal = Number(matchedOrder.total ?? totalAmount ?? 0);
    const verifiedName = matchedOrder.customer || customerName || '';
    const smsText = isTestMode
      ? 'This is a test message from SMSPoh'
      : `Tolimoli: Order ${orderId} confirmed (${verifiedTotal.toLocaleString()} Ks). Thank you${verifiedName ? ' ' + verifiedName : ''}!`;

    const response = await fetch('https://v3.smspoh.com/api/rest/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${base64Token}`
      },
      body: JSON.stringify({ to: formattedPhone, message: smsText, from: SMS_SENDER })
    });

    const smsResult = await response.json();

    if (response.ok) {
      await fetch(withFbAuth(`${FIREBASE_BASE}/shop_orders/${encodeURIComponent(orderId)}.json`, env), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ smsSent: true })
      }).catch(() => {});
    }

    return jsonResponse({ success: response.ok, status: response.status, result: smsResult }, 200, cors);
  } catch (error) {
    return jsonResponse({ success: false, error: error.message }, 500, cors);
  }
}