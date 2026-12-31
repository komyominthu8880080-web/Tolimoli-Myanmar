// Static synthetic preview only; never touches any database or API.
const pages=new Set(['/admin-orders-review-test','/admin-orders-review-test.html','/admin-orders-review-assets/app.mjs','/admin-orders-review-assets/fixture.mjs','/admin-orders-review-assets/existing-admin-order-ui.mjs','/admin-orders-review-assets/existing-history-ui.mjs','/admin-orders-review-assets/style.css']);
export function adminOrdersReviewTestGate({request,env}){
 const u=new URL(request.url);
 if(!u.pathname.startsWith('/admin-orders-review-test')&&!u.pathname.startsWith('/admin-orders-review-assets'))return null;
 return pages.has(u.pathname)&&['GET','HEAD'].includes(request.method)&&u.origin==='https://tolimoli-business-rehearsal-20261223.pages.dev'&&!u.search&&env?.APP_ENV==='rehearsal'&&env?.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env?.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&!env?.TLM_BUSINESS_DB;
}
