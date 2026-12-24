// Separate login authority only. Public Firebase web configuration is pinned by
// the operator after read-only console verification; no request can choose it.
const PROJECT_ID=/^tolimoli-shopper-auth-[a-z0-9]{3,8}$/;
const PROJECT_NUMBER=/^[1-9][0-9]{5,19}$/;
const WEB_KEY=/^AIza[A-Za-z0-9_-]{35}$/;
const APP_ID=/^1:[0-9]+:web:[a-f0-9]{12,64}$/;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export async function googleShopperAuthority(env){
 if(env.APP_ENV!=='production'||env.FIREBASE_AUTH_PROJECT!=='tolimoli-myanmar'||env.BUSINESS_GOOGLE_BUYER_ENABLED!=='1'||env.BUSINESS_GOOGLE_ACCOUNT_POLICY!=='separate-project-unbound-v1')return null;
 const projectId=env.GOOGLE_SHOPPER_AUTH_PROJECT,projectNumber=env.GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER,authDomain=env.GOOGLE_SHOPPER_AUTH_DOMAIN,appId=env.GOOGLE_SHOPPER_AUTH_APP_ID,apiKey=env.GOOGLE_SHOPPER_AUTH_WEB_API_KEY;
 if(![projectId,projectNumber,authDomain,appId,apiKey].every(x=>typeof x==='string')||
    !PROJECT_ID.test(projectId)||projectId===env.FIREBASE_AUTH_PROJECT||projectId==='tolimoli-myanmar-test'||!PROJECT_NUMBER.test(projectNumber)||projectNumber==='735927568202'||
    authDomain!==projectId+'.firebaseapp.com'||!APP_ID.test(appId)||!appId.startsWith('1:'+projectNumber+':web:')||
    !WEB_KEY.test(apiKey)||apiKey===env.FIREBASE_WEB_API_KEY)return null;
 const fingerprint=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([projectId,projectNumber,authDomain,appId,apiKey])))));
 if(env.GOOGLE_SHOPPER_AUTH_CONFIG_SHA256!==fingerprint)return null;
 return Object.freeze({config:Object.freeze({projectId,projectNumber,authDomain,appId,apiKey}),fingerprint});
}
