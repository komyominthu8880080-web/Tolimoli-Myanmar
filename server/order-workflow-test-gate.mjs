// Static synthetic UI only: no authentication, no production data or DB, no mutations.
export const assetNames=['app.mjs','fixture.mjs','style.css','existing-admin-order-ui.mjs','existing-history-ui.mjs','order-notification-ui.mjs','waybill-artwork.mjs','delivery-fallback.mjs','order-notification-format.mjs','order-secondary-phone.mjs','myanmar-phone.mjs'];
const routes=new Set(['/order-workflow-test','/order-workflow-test.html',...assetNames.map(n=>'/order-workflow-test-assets/'+n)]);
export function orderWorkflowTestGate({request,env}){
 const u=new URL(request.url);if(!u.pathname.startsWith('/order-workflow-test')&&!u.pathname.startsWith('/api/order-workflow-test'))return null;
 return routes.has(u.pathname)&&['GET','HEAD'].includes(request.method)&&u.origin==='https://tolimoli-business-rehearsal-20261223.pages.dev'&&!u.search&&env?.APP_ENV==='rehearsal'&&env?.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env?.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&!env?.TLM_BUSINESS_DB;
}
