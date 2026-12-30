// Offline operator preflight only. No network, database, environment mutation,
// credential storage, deployment or generated file writes. Do not deploy this script.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {googleShopperAuthority} from '../server/business/google-shopper-auth.mjs';
import {BUSINESS_ORIGIN} from '../server/business/release-gate.mjs';
const keys=['GOOGLE_SHOPPER_AUTH_PROJECT','GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER','GOOGLE_SHOPPER_AUTH_DOMAIN','GOOGLE_SHOPPER_AUTH_APP_ID','GOOGLE_SHOPPER_AUTH_WEB_API_KEY','GOOGLE_SHOPPER_AUTH_CONFIG_SHA256'];
const storefront=['/','/index.html','/original/','/original/index.html'];
const deny=code=>({ok:false,code,mode:'offline-plan-only'});
const extras=domain=>({
 'script-src':['https://www.gstatic.com/firebasejs/13.5.1/','https://apis.google.com'],
 'connect-src':['https://securetoken.googleapis.com','https://www.googleapis.com','https://www.gstatic.com','https://'+domain],
 'frame-src':['https://'+domain,'https://accounts.google.com']
});
export async function googleActivationPlan({env,profile,headers}){
 if(!env||!profile||typeof headers!=='string')return deny('missing_input');
 // Prevent using the script to normalize an already-enabled deployment.
 if(profile.rehearsal!==false||profile.googleAuth?.enabled!==false||!/^AIza[A-Za-z0-9_-]{35}$/.test(profile.apiKey||'')||
    (![undefined,'','0'].includes(env.BUSINESS_GOOGLE_BUYER_ENABLED))||(env.APP_ENV&&env.APP_ENV!=='production')||
    (env.FIREBASE_AUTH_PROJECT&&env.FIREBASE_AUTH_PROJECT!=='tolimoli-myanmar')||
    (env.FIREBASE_WEB_API_KEY&&env.FIREBASE_WEB_API_KEY!==profile.apiKey)||
    (env.BUSINESS_GOOGLE_ACCOUNT_POLICY&&env.BUSINESS_GOOGLE_ACCOUNT_POLICY!=='separate-project-unbound-v1'))return deny('not_dormant_or_wrong_password_authority');
 const hypothetical=Object.fromEntries(keys.map(k=>[k,env[k]]));
 Object.assign(hypothetical,{APP_ENV:'production',FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',FIREBASE_WEB_API_KEY:profile.apiKey,BUSINESS_GOOGLE_BUYER_ENABLED:'1',BUSINESS_GOOGLE_ACCOUNT_POLICY:'separate-project-unbound-v1'});
 const authority=await googleShopperAuthority(hypothetical);
 if(!authority)return deny('configuration_pin_invalid_or_reserved_test');
 // Read only the current known strict default CSP. If changed, re-review the
 // entire header policy; do not infer an automatically safe activation draft.
 const lines=headers.trim().split('\n'),csps=lines.filter(x=>x.trimStart().startsWith('Content-Security-Policy:'));
 if(lines[0]!=='/*'||csps.length!==1+storefront.length||lines.filter(x=>x.trim()==='! Content-Security-Policy').length!==storefront.length||!csps[0].startsWith('  Content-Security-Policy: '))return deny('header_review_required');
 const baseline=csps[0].trim().slice('Content-Security-Policy: '.length);
 const storefrontBase=baseline.replace('https://www.youtube-nocookie.com','https://www.youtube-nocookie.com https://www.youtube.com');
 const blocks=headers.trim().split(/\n(?=\/)/g);
 for(const path of storefront){
  const match=blocks.filter(block=>block.split('\n')[0]===path);
  if(match.length!==1||match[0].trim()!==path+'\n  ! Content-Security-Policy\n  Content-Security-Policy: '+storefrontBase)return deny('header_review_required');
 }
 if(blocks.slice(1).some(block=>!storefront.includes(block.split('\n')[0])&&/(?:! )?Content-Security-Policy(?::|$)/m.test(block)))return deny('header_review_required');
 const parts=baseline.split(';').map(x=>x.trim()).filter(Boolean).map(x=>x.split(/\s+/));
 const directives=new Map(parts.map(([d,...v])=>[d,v]));
 const exact=(d,v)=>JSON.stringify(directives.get(d))===JSON.stringify(v);
 if(directives.size!==11||directives.size!==parts.length||!exact('style-src',["'self'","'unsafe-inline'"])||!exact('img-src',["'self'",'https:','data:','blob:'])||!exact('media-src',["'self'",'blob:','https://*.b-cdn.net'])||!exact('default-src',["'self'"])||!exact('script-src',["'self'"])||
    !exact('connect-src',["'self'",'https://identitytoolkit.googleapis.com'])||
    !exact('frame-src',['https://iframe.mediadelivery.net','https://www.youtube-nocookie.com','https://player.vimeo.com'])||
    !['object-src','frame-ancestors','base-uri','form-action'].every(d=>exact(d,["'none'"]))||
    lines.some(x=>x.trimStart().startsWith('Cross-Origin-Opener-Policy:')))return deny('header_review_required');
 directives.get('frame-src').splice(2,0,'https://www.youtube.com');
 const domain=authority.config.authDomain;
 for(const [d,values] of Object.entries(extras(domain)))directives.get(d).push(...values.filter(v=>!directives.get(d).includes(v)));
 const draft=[...directives].map(([d,v])=>d+' '+v.join(' ')).join('; ');
 return {ok:true,mode:'offline-plan-only',configurationFingerprint:authority.fingerprint,
   canonicalStorefront:BUSINESS_ORIGIN,authorizeExactHost:new URL(BUSINESS_ORIGIN).hostname,
   expectedOAuthHandler:'https://'+domain+'/__/auth/handler',
   storefrontOnlyCspDraft:storefront.map(path=>({path,removeInheritedCsp:true,contentSecurityPolicy:draft,crossOriginOpenerPolicy:'same-origin-allow-popups'})),
   adminCspUnchanged:true,previewAndTestOriginsNotAuthorized:true,passwordAuthorityUnchanged:true,
   activationNotAuthorized:true,rollback:['disable server Google gate first','set browser Google switch false','restore exact original CSP','disable only new shopper provider if required']};
}
async function cli(){
 if(process.argv.length!==3||process.argv[2]!=='--offline'){console.error('Usage: node scripts/google-shopper-preflight.mjs --offline');process.exitCode=2;return;}
 const {profile}=await import('../original/profile.mjs');
 const headers=await readFile(new URL('../_headers',import.meta.url),'utf8');
 const result=await googleActivationPlan({env:process.env,profile,headers});
 console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await cli();
