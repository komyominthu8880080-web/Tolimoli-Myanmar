// Candidate only: exact separate host; use the existing owner-only business
// authorization boundary and the same gated D1. Never serve storefront from it.
import {ADMIN_ORIGIN} from '../../client/admin-origin.mjs';
import {BUSINESS_SCOPE,releaseActive} from './release-gate.mjs';
import {businessHttp} from './business-http.mjs';
import {productionM810} from '../m810/lib/m810-production-route.mjs';
import {candidateHold} from '../m810/lib/cutover-hold.mjs';
const assets=new Set([
 '/admin/','/admin/index.html','/admin/manifest.webmanifest','/admin/install.mjs','/admin/sw.js',
 '/admin/icon-192.png','/admin/icon-512.png','/admin/icon-maskable-512.png',
 '/original/profile.mjs','/original/admin-runtime.mjs','/original/logo.webp','/original/logo.png',
 '/original/css/style.css','/original/css/luxury-ux.css','/original/css/luxury-theme.css','/original/css/close-controls.css',
 '/client/admin-origin.mjs','/client/order-notification-ui.mjs','/client/order-presentation-install-ui.mjs',
 '/client/checkout-emergency-ui.mjs','/client/promotion-wheel-preview.mjs','/client/community-ui.mjs',
 '/client/existing-chat-ui.mjs','/client/existing-product-ui.mjs','/client/existing-history-ui.mjs',
 '/client/existing-admin-order-ui.mjs','/client/existing-stock-ui.mjs','/client/workbook-count-ui.mjs',
 '/client/waybill-artwork.mjs','/client/delivery-fallback.mjs','/client/m810-admin-link.mjs']);
const apis=new Set(['/api/business/admin','/api/business/notifications','/api/business/chat','/api/business/chat-media','/api/business/community','/api/business/payment-proof','/api/business/member']);
const h={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const nope=()=>new Response('Not available',{status:404,headers:h});
export async function adminOriginEntry(context,options={}){
 const {request,env}=context,u=new URL(request.url);
 if(u.origin!==ADMIN_ORIGIN||u.search)return nope();
 if(env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.BUSINESS_UI_READY!=='1'||!env.TLM_BUSINESS_DB?.prepare)return candidateHold(request,{phase:'frozen'});
 try{if(!await releaseActive(env.TLM_BUSINESS_DB))return candidateHold(request,{phase:'frozen'});}catch{return candidateHold(request,{phase:'frozen'});}
 if(u.pathname==='/api/m810-daily')return productionM810(context,options);
 if(apis.has(u.pathname))return businessHttp({...context,waitUntil:typeof context.waitUntil==='function'?context.waitUntil.bind(context):undefined},options);
 if(!['GET','HEAD'].includes(request.method))return nope();
 if(u.pathname==='/'||u.pathname==='/admin')return new Response(null,{status:308,headers:{...h,Location:ADMIN_ORIGIN+'/admin/'}});
 if(!assets.has(u.pathname))return nope();
 return context.next();
}
