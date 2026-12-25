// Exact, server-gated production shopper UI. The checked-in static profile and
// static CSP remain dormant. No auth configuration or user input is embedded
// in a script; the browser still obtains public configuration from its API.
import {googleShopperAuthority} from './google-shopper-auth.mjs';
import {profile} from '../../original/profile.mjs';
const paths=new Set(['/','/index.html','/original/','/original/index.html']);
const profilePath='/original/profile.mjs';
const base="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' https://identitytoolkit.googleapis.com; media-src 'self' blob: https://*.b-cdn.net; frame-src https://iframe.mediadelivery.net https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
export const googleStorefrontCsp=domain=>base.replace("script-src 'self';","script-src 'self' https://www.gstatic.com/firebasejs/13.5.1/ https://apis.google.com;").replace("connect-src 'self' https://identitytoolkit.googleapis.com;","connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://www.gstatic.com https://"+domain+";").replace("https://player.vimeo.com;","https://player.vimeo.com https://"+domain+" https://accounts.google.com;");
const canonical=x=>x?.trim().replace(/;\s*$/,'').replace(/\s+/g,' ');
export async function googleStorefrontResponse(context,path){
 if(!paths.has(path)&&path!==profilePath)return context.next();
 const authority=await googleShopperAuthority(context.env);
 if(!authority)return context.next();
 if(path===profilePath){
  const headers={'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  // The old static password configuration remains unchanged; only this
  // boolean is gated, not shopper project credentials or real identity data.
  const body='export const profile=Object.freeze('+JSON.stringify({...profile,googleAuth:{enabled:true}})+');\n';
  return new Response(context.request.method==='HEAD'?null:body,{headers});
 }
 const response=await context.next();
 if(response.status!==200||!/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type')??''))return response;
 const current=response.headers.get('Content-Security-Policy');
 const opener=response.headers.get('Cross-Origin-Opener-Policy');
 // Don't overwrite unexpected site policy. A known absent or exact baseline
 // is anticipated from Pages asset responses; an unknown policy fails closed.
 if(current&&canonical(current)!==canonical(base)||opener&&opener!=='same-origin-allow-popups')return response;
 const headers=new Headers(response.headers);
 headers.set('Content-Security-Policy',googleStorefrontCsp(authority.config.authDomain));
 headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups');
 headers.set('Cache-Control','private, no-store, max-age=0');
 headers.set('Referrer-Policy','no-referrer');
 headers.set('X-Content-Type-Options','nosniff');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
