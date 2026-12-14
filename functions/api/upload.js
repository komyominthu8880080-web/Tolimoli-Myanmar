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

export async function onRequest(context) {
  const { request, env } = context;
  // Preview must never invoke production external services or share caches.
  if (env.APP_ENV === 'preview' || !['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(new URL(request.url).hostname)) {
    return new Response('Disabled outside production', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);

  try {
    const { image } = (await request.json()) || {};
    if (!image || typeof image !== 'string') {
      return jsonResponse({ error: 'No image data provided' }, 400, cors);
    }
    if (image.length > 8 * 1024 * 1024) {
      return jsonResponse({ error: 'Image size is too large (Max 6MB)' }, 413, cors);
    }

    const apiKey = env.IMGBB_API_KEY;
    if (!apiKey) return jsonResponse({ error: 'ImgBB API Key is not configured' }, 500, cors);

    const cleanBase64 = image.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const formData = new URLSearchParams();
    formData.append('image', cleanBase64);

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: 'POST',
      body: formData
    });
    const data = await response.json();

    if (data.success) {
      return jsonResponse({ url: data.data.url }, 200, cors);
    }
    return jsonResponse({ error: data.error?.message || 'ImgBB upload failed' }, 500, cors);
  } catch (error) {
    return jsonResponse({ error: error.message }, 500, cors);
  }
}