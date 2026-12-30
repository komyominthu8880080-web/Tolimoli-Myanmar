// Exact, server-gated production shopper UI. The checked-in static profile and
// static CSP remain dormant. No auth configuration or user input is embedded
// in a script; the browser still obtains public configuration from its API.
import {googleShopperAuthority} from './google-shopper-auth.mjs';
import {profile} from '../../original/profile.mjs';
import {BUSINESS_SCOPE} from './release-gate.mjs';
import {COMMUNITY_POLICY} from './community.mjs';
// Group infrastructure remains independently disabled until an exact installed
// manifest exists; operational OFF still keeps privacy/leave UI accessible.
export const COMMUNITY_INSTALLED_SCHEMA_SHA='3285f3e8f2014ef2cd91350cd0e448a1e0d390854bd1d818403cfbced20158b1';
async function communityUiReady(env){
 if(env.BUSINESS_COMMUNITY_READY!=='1'||env.BUSINESS_COMMUNITY_INSTALL_READY==='1')return false;
 try{
  const r=await env.TLM_BUSINESS_DB.prepare("SELECT 1 AS ready FROM bo_community_migration_manifest m JOIN bo_release_gate g ON g.singleton=1 AND g.source_sha=m.release_source_sha JOIN bo_community_config c ON c.singleton=1 WHERE m.singleton=1 AND m.revision='community-v1' AND m.scope=? AND m.schema_sha=? AND c.policy=? AND c.enabled IN (0,1) AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1").bind(BUSINESS_SCOPE,COMMUNITY_INSTALLED_SCHEMA_SHA,COMMUNITY_POLICY).first();
  return r?.ready===1;
 }catch{return false;}
}
const paths=new Set(['/','/index.html','/original/','/original/index.html']);
const profilePath='/original/profile.mjs';
const base="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' https://identitytoolkit.googleapis.com; media-src 'self' blob: https://*.b-cdn.net; frame-src https://iframe.mediadelivery.net https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const storefrontBase=base.replace('https://www.youtube-nocookie.com','https://www.youtube-nocookie.com https://www.youtube.com');
export const googleStorefrontCsp=domain=>storefrontBase.replace("script-src 'self';","script-src 'self' https://www.gstatic.com/firebasejs/13.5.1/ https://apis.google.com;").replace("connect-src 'self' https://identitytoolkit.googleapis.com;","connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://www.gstatic.com https://"+domain+";").replace("https://player.vimeo.com;","https://player.vimeo.com https://"+domain+" https://accounts.google.com;");
const canonical=x=>x?.trim().replace(/;\s*$/,'').replace(/\s+/g,' ');
export async function googleStorefrontResponse(context,path){
 if(!paths.has(path)&&path!==profilePath)return context.next();
 const authority=await googleShopperAuthority(context.env);
 if(path===profilePath){
  const group=await communityUiReady(context.env);
  if(!authority&&!group)return context.next();
  const headers={'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  // The old static password configuration remains unchanged; only this
  // boolean is gated, not shopper project credentials or real identity data.
  const body='export const profile=Object.freeze('+JSON.stringify({...profile,...(authority?{googleAuth:{enabled:true}}:{}),...(group?{community:true}:{})})+');\n';
  return new Response(context.request.method==='HEAD'?null:body,{headers});
 }
 if(!authority)return context.next();
 const response=await context.next();
 if(response.status!==200||!/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type')??''))return response;
 const current=response.headers.get('Content-Security-Policy');
 const opener=response.headers.get('Cross-Origin-Opener-Policy');
 // Don't overwrite unexpected site policy. A known absent or exact baseline
 // is anticipated from Pages asset responses; an unknown policy fails closed.
 if(current&&![canonical(base),canonical(storefrontBase)].includes(canonical(current))||opener&&opener!=='same-origin-allow-popups')return response;
 const headers=new Headers(response.headers);
 headers.set('Content-Security-Policy',googleStorefrontCsp(authority.config.authDomain));
 headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups');
 headers.set('Cache-Control','private, no-store, max-age=0');
 headers.set('Referrer-Policy','no-referrer');
 headers.set('X-Content-Type-Options','nosniff');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
