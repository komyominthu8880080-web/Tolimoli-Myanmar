// Separate login authority only. Public Firebase web configuration is pinned by
// the operator after read-only console verification; no request can choose it.
const PROJECT_ID=/^tolimoli-shopper-auth-[a-z0-9]{3,8}$/;
const PROJECT_NUMBER=/^[1-9][0-9]{5,19}$/;
const WEB_KEY=/^AIza[A-Za-z0-9_-]{35}$/;
const APP_ID=/^1:[0-9]+:web:[a-f0-9]{12,64}$/;
// Known non-production authority projects must never satisfy the production pin,
 // even if their public configuration is copied verbatim by mistake.
const FORBIDDEN_PROJECTS=new Set(['tolimoli-myanmar','tolimoli-myanmar-test','tolimoli-shopper-auth-qa24']);
const FORBIDDEN_NUMBERS=new Set(['735927568202','335018722434','863659181413']);
const FORBIDDEN_TEST_KEY_SHA256=new Set(['1e81be18f59a7f2b33ff86a6e4a3f12d08af4931a65fa24ed583f4cdc53b4890','3e97309d5c6c797927666237c5981968bb273b70f1268824bf3d4c1f37c6db59']);
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export async function googleShopperAuthority(env){
 if(env.APP_ENV!=='production'||env.FIREBASE_AUTH_PROJECT!=='tolimoli-myanmar'||env.BUSINESS_GOOGLE_BUYER_ENABLED!=='1'||env.BUSINESS_GOOGLE_ACCOUNT_POLICY!=='separate-project-unbound-v1')return null;
 const projectId=env.GOOGLE_SHOPPER_AUTH_PROJECT,projectNumber=env.GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER,authDomain=env.GOOGLE_SHOPPER_AUTH_DOMAIN,appId=env.GOOGLE_SHOPPER_AUTH_APP_ID,apiKey=env.GOOGLE_SHOPPER_AUTH_WEB_API_KEY;
 if(![projectId,projectNumber,authDomain,appId,apiKey].every(x=>typeof x==='string')||
    !PROJECT_ID.test(projectId)||FORBIDDEN_PROJECTS.has(projectId)||!PROJECT_NUMBER.test(projectNumber)||FORBIDDEN_NUMBERS.has(projectNumber)||
    authDomain!==projectId+'.firebaseapp.com'||!APP_ID.test(appId)||!appId.startsWith('1:'+projectNumber+':web:')||
    !WEB_KEY.test(apiKey)||apiKey===env.FIREBASE_WEB_API_KEY)return null;
 const keyHash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(apiKey))));
 if(FORBIDDEN_TEST_KEY_SHA256.has(keyHash))return null;
 const fingerprint=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([projectId,projectNumber,authDomain,appId,apiKey])))));
 if(env.GOOGLE_SHOPPER_AUTH_CONFIG_SHA256!==fingerprint)return null;
 return Object.freeze({config:Object.freeze({projectId,projectNumber,authDomain,appId,apiKey}),fingerprint});
}
