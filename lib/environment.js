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
  if (productionOnly || env.APP_ENV !== 'preview' || db !== TEST_DB ||
      !env.TEST_FIREBASE_DB_SECRET || !env.TEST_ADMIN_PIN) return null;
  return { db, production: false, env: {
    APP_ENV: 'preview', FIREBASE_DB_URL: TEST_DB,
    FIREBASE_DB_SECRET: env.TEST_FIREBASE_DB_SECRET,
    ADMIN_SECRET_PIN: env.TEST_ADMIN_PIN
  }};
}
export function environmentBlocked() {
  return new Response(JSON.stringify({error:'Environment unavailable'}), {status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}
