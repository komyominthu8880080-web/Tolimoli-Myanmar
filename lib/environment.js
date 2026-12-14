export const PROD_DB = 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';
export const TEST_DB = 'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
export function validateEnvironment(request, env = {}, productionOnly = false) {
  const host = new URL(request.url).hostname;
  const production = ['www.tolimolimyanmar.com','tolimolimyanmar.com'].includes(host);
  const db = String(env.FIREBASE_DB_URL || '').replace(/\/$/, '');
  if (production) {
    if ((env.APP_ENV && env.APP_ENV !== 'production') || db !== PROD_DB) return null;
    return { db, production: true, env };
  }
  // Exact deployment host allowlist; empty configuration fails closed.
  const allowedHosts = String(env.PREVIEW_ALLOWED_HOSTS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (new URL(request.url).protocol !== 'https:' || !allowedHosts.includes(host)) return null;
  if (productionOnly || env.APP_ENV !== 'preview' || db !== TEST_DB ||
      !env.TEST_FIREBASE_SERVICE_ACCOUNT || !env.TEST_ADMIN_PIN) return null;
  return { db, production: false, env: {
    APP_ENV: 'preview', FIREBASE_DB_URL: TEST_DB,
    ADMIN_SECRET_PIN: env.TEST_ADMIN_PIN
  }};
}
export function environmentBlocked() {
  return new Response(JSON.stringify({error:'Environment unavailable'}), {status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}
