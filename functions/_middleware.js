import { readQaOrders } from '../lib/m810-qa-auth-reader.mjs';
import { verifyFirebasePreview } from '../lib/m810-firebase-check.mjs';
const previewHost = /^(?:[0-9a-f]{8}|qa-m810-preview)\.tolimoli-myanmar\.pages\.dev$/u;
const testDb = /^https:\/\/[a-z0-9-]+-test-default-rtdb\.[a-z0-9-]+\.firebasedatabase\.app\/?$/u;
const files = new Set(['/', '/index.html', '/qa.css', '/js/qa-fixture.mjs',
  '/js/admin-m810-handoff.mjs', '/js/m810-waybill-raster.mjs']);
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

function lockdown(headers) {
  headers.set('Cache-Control','no-store');
  headers.set('Content-Security-Policy',csp);
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
  headers.set('Referrer-Policy','no-referrer');
  return headers;
}
function deny(status, error, extra) {
  const headers = new Headers(extra);
  headers.set('Content-Type','text/plain; charset=utf-8');
  return new Response(error, {status, headers:lockdown(headers)});
}

export async function onRequest({request, env, next}) {
  const url = new URL(request.url);
  if (url.protocol !== 'https:' || !previewHost.test(url.hostname) ||
    env.APP_ENV !== 'preview' || !testDb.test(env.FIREBASE_DB_URL || '')) {
    return deny(503,'M810 synthetic preview disabled');
  }
  if (url.pathname === '/online-qa/config' && url.search === '' && request.method === 'GET') {
    const apiKey=env.M810_QA_WEB_API_KEY;
    if (env.FIREBASE_DB_URL!=='https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app' ||
        typeof apiKey!=='string' || !/^AIza[\w-]{35}$/u.test(apiKey)) return deny(503,'Test sign-in config not set');
    const headers=lockdown(new Headers({'Content-Type':'application/json; charset=utf-8'}));
    return new Response(JSON.stringify({apiKey,projectId:'tolimoli-myanmar-test'}),{headers});
  }
  if (/^\/online-qa\/order\//u.test(url.pathname)) return readQaOrders({request,env});
  if (url.pathname === '/qa-firebase-orders') return readQaOrders({request,env});
  if (url.pathname === '/qa-firebase-check') return verifyFirebasePreview({request, env});
  const isOnline=['/online-qa/','/online-qa/index.html','/online-qa/app.js','/online-qa/style.css'].includes(url.pathname);
  if (isOnline && url.search) return deny(404,'Not available');
  if (!isOnline && !files.has(url.pathname)) return deny(404,'Not available in M810 synthetic preview');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return deny(405,'Read-only synthetic preview', {'Allow':'GET, HEAD'});
  }
  const response = await next();
  if (isOnline && response.ok && response.status!==200) return deny(404,'Not available');
  const headers = lockdown(new Headers(response.headers));
  if (url.pathname.endsWith('.mjs') && response.ok) headers.set('Content-Type','text/javascript; charset=utf-8');
  if (isOnline) {
    headers.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src blob:; connect-src 'self' https://identitytoolkit.googleapis.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    headers.set('X-M810-Online-QA','v2-dashboard-controls');
  }
  headers.set('X-Tolimoli-Preview',isOnline?'m810-synthetic-test-auth':'m810-synthetic-no-data');
  return new Response(response.body, {status:response.status, statusText:response.statusText, headers});
}
