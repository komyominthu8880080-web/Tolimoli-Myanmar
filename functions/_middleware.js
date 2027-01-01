import {ADMIN_ORIGIN} from '../client/admin-origin.mjs';
import {adminOriginEntry} from '../server/business/admin-origin-entry.mjs';
import {productionEntry} from '../server/business/production-entry.mjs';
import {releaseActive,BUSINESS_ORIGIN,BUSINESS_SCOPE} from '../server/business/release-gate.mjs';
import {candidateHold} from '../server/m810/lib/cutover-hold.mjs';
import {googleStorefrontResponse} from '../server/business/google-storefront-response.mjs';
import {catalogShareResponse,shareRequest} from '../server/business/catalog-share.mjs';
const paths=new Set(["/client/catalog-share.mjs","/client/share-landing.mjs","/client/buyer-cod-notice.mjs","/m810-print/","/m810-print/index.html","/js/m810-launch.js","/.well-known/assetlinks.json","/client/m810-admin-link.mjs","/","/index.html","/admin","/admin/","/admin/index.html","/admin/manifest.webmanifest","/admin/install.mjs","/admin/sw.js","/admin/icon-192.png","/admin/icon-512.png","/admin/icon-maskable-512.png","/logo.webp","/original/","/original/index.html","/original/runtime.mjs","/original/admin-runtime.mjs","/original/profile.mjs","/original/logo.webp","/original/logo.png","/original/icon-192.png","/original/css/style.css","/original/css/luxury-ux.css","/original/css/luxury-theme.css","/original/css/close-controls.css","/client/admin-origin.mjs","/client/checkout-client.mjs","/client/existing-admin-order-ui.mjs","/client/waybill-artwork.mjs","/client/myanmar-phone.mjs","/client/existing-checkout-ui.mjs","/client/existing-history-ui.mjs","/client/existing-receipt-ui.mjs","/client/payment-details-ui.mjs","/client/order-notification-ui.mjs","/client/order-presentation-install-ui.mjs","/client/existing-stock-ui.mjs","/client/workbook-count-ui.mjs","/client/existing-product-ui.mjs","/client/existing-chat-ui.mjs","/client/community-ui.mjs","/client/promotion-wheel-preview.mjs","/client/checkout-emergency-ui.mjs","/client/existing-storefront-ui.mjs","/client/buyer-stock.mjs","/client/delivery-directory.mjs","/client/checkout-delivery-ui.mjs","/client/delivery-fallback.mjs","/kpay-qr.webp","/wave-qr.webp","/cbpay-qr.webp","/ayapay-qr.webp","/uabpay-qr.webp"]);
export async function onRequest(context){
 const {request,env}=context,u=new URL(request.url);
 if(u.origin===ADMIN_ORIGIN)return adminOriginEntry(context);
 if(u.origin==='https://tolimolimyanmar.com'&&['GET','HEAD'].includes(request.method)&&(!u.search&&paths.has(u.pathname)||shareRequest(u)))return new Response(null,{status:308,headers:{Location:BUSINESS_ORIGIN+u.pathname+u.search,'Cache-Control':'no-store'}});
 if(u.origin!==BUSINESS_ORIGIN)return new Response('Not available',{status:404});
 // The candidate is inert by default. Do not enable without release verification.
 if(env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.BUSINESS_UI_READY!=='1'||!env.TLM_BUSINESS_DB?.prepare)return candidateHold(request,{phase:'frozen'});
 try{if(!await releaseActive(env.TLM_BUSINESS_DB))return candidateHold(request,{phase:'frozen'});}catch{return candidateHold(request,{phase:'frozen'});}
 if(shareRequest(u))return catalogShareResponse(request,env.TLM_BUSINESS_DB);
 if(u.pathname.startsWith('/api/'))return productionEntry(context);
 if(u.search||!paths.has(u.pathname)||!['GET','HEAD'].includes(request.method))return new Response('Not available',{status:404,headers:{'Cache-Control':'no-store'}});
 if(u.pathname==='/admin')return new Response(null,{status:308,headers:{Location:BUSINESS_ORIGIN+'/admin/','Cache-Control':'no-store'}});
 return googleStorefrontResponse(context,u.pathname);
}
