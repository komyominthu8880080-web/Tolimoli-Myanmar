// Strict synthetic static fixture; no production or network calls.
const paths=new Set(['/checkout-recovery-test','/checkout-recovery-test.html','/checkout-recovery-test-assets/app.mjs','/checkout-recovery-test-assets/order-notification-ui.mjs','/checkout-recovery-test-assets/style.css','/checkout-recovery-test-assets/sample-qr.svg','/checkout-recovery-test-assets/delivery-checkout.mjs','/checkout-recovery-test-assets/delivery-fallback.mjs','/checkout-recovery-test-assets/payment-copy.mjs','/checkout-recovery-test-assets/existing-receipt-ui.mjs']);
export function checkoutRecoveryTestGate({request,env}) {
 const u=new URL(request.url);if(!u.pathname.startsWith('/checkout-recovery-test')) return null;
 return paths.has(u.pathname)&&['GET','HEAD'].includes(request.method)&&u.origin==='https://tolimoli-business-rehearsal-20261223.pages.dev'&&!u.search&&env?.APP_ENV==='rehearsal'&&env?.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env?.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&!env?.TLM_BUSINESS_DB;
}
