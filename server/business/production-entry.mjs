// Real route dispatch candidate. Do not mount in root until full storefront,
// Admin and ancillary private feature parity has been verified.
import {businessHttp} from './business-http.mjs';
import {productionM810,nativeM810Pair} from '../m810/lib/m810-production-route.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE,releaseActive} from './release-gate.mjs';
import {candidateHold} from '../m810/lib/cutover-hold.mjs';
import {catalogShareResponse,shareRequest} from './catalog-share.mjs';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const no=(status,code)=>Response.json({ok:false,code},{status,headers});
const businessPaths=new Set(['/api/business/guest','/api/business/identity','/api/business/quote','/api/business/checkout','/api/business/recover','/api/business/admin','/api/business/payment-proof','/api/business/catalog','/api/business/receipt','/api/business/policy','/api/business/member','/api/business/chat','/api/business/chat-media','/api/business/notifications','/api/business/news','/api/business/browse','/api/business/delivery-info','/api/business/community','/api/business/google-config']);
export async function productionEntry(context,options={}){
 const {request,env}=context,u=new URL(request.url);
 if(u.origin!==BUSINESS_ORIGIN)return no(404,'unavailable');
 if(env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||!env.TLM_BUSINESS_DB?.prepare)return no(503,'release_not_active');
 // No phase set by the client and no old request forwarded. Unknown paths
 // remain closed until a separately verified production UI router is installed.
 try{if(!await releaseActive(env.TLM_BUSINESS_DB))return candidateHold(request,{phase:'frozen'});}catch{return candidateHold(request,{phase:'frozen'});}
 if(shareRequest(u))return catalogShareResponse(request,env.TLM_BUSINESS_DB);
 if(businessPaths.has(u.pathname))return businessHttp({...context,waitUntil:typeof context.waitUntil==='function'?context.waitUntil.bind(context):undefined},options);
 if(u.pathname==='/api/m810-daily')return productionM810(context,options);
 if(u.pathname==='/api/admin-auth')return nativeM810Pair(context,options);
 return no(410,'legacy_or_unverified_route_closed');
}
