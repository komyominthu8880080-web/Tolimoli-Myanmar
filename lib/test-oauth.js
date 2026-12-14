// Test-only OAuth credential preparation. No production fallback.
export function parseTestAccount(raw) {
  const a = JSON.parse(raw || '{}');
  if (a.project_id !== 'tolimoli-myanmar-test' ||
      typeof a.client_email !== 'string' ||
      !a.client_email.endsWith('@tolimoli-myanmar-test.iam.gserviceaccount.com') ||
      typeof a.private_key !== 'string' ||
      !a.private_key.startsWith('-----BEGIN PRIVATE KEY-----')) throw new Error('Invalid test service account');
  return a;
}
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const encode = value => b64(new TextEncoder().encode(JSON.stringify(value)));
export async function getTestAccessToken(raw) {
  const a = parseTestAccount(raw);
  const now = Math.floor(Date.now()/1000);
  const endpoint = 'https://oauth2.googleapis.com/token';
  const unsigned = encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:a.client_email,scope:'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',aud:endpoint,iat:now,exp:now+300});
  const pem = a.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const key = await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(unsigned));
  const res = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+b64(new Uint8Array(signature))}),redirect:'error'});
  if (!res.ok) throw new Error('Test OAuth exchange failed');
  const token = await res.json();
  if (typeof token.access_token !== 'string' || !token.access_token || String(token.token_type).toLowerCase() !== 'bearer') throw new Error('Invalid OAuth response');
  if (!Number.isFinite(token.expires_in) || token.expires_in <= 30 || token.expires_in > 3600) throw new Error('Invalid OAuth expiry');
  return token.access_token;
}
