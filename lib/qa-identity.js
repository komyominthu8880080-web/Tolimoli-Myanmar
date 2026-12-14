// Preview-only identity verification using Firebase Identity Toolkit.
export async function verifyQaIdentity(request, apiKey, transport = fetch) {
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('Authorization') || '');
  if (!match || !apiKey || match[1].length > 8192) return null;
  try {
    const claims = JSON.parse(atob(match[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    const now = Math.floor(Date.now()/1000);
    if (claims.aud !== 'tolimoli-myanmar-test' || claims.iss !== 'https://securetoken.google.com/tolimoli-myanmar-test' || typeof claims.sub !== 'string' || !claims.sub || !Number.isFinite(claims.exp) || claims.exp <= now || claims.qa !== true) return null;
    const res = await transport('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:match[1]}),redirect:'error'});
    if (!res.ok) return null;
    const data = await res.json();
    const user = data.users?.[0];
    if (!user || user.disabled || user.localId !== claims.sub) return null;
    // Reject sessions issued before the account's token revocation boundary.
    if (user.validSince != null) {
      const validSince = Number(user.validSince);
      if (!Number.isFinite(validSince) || !Number.isFinite(claims.auth_time) || claims.auth_time < validSince) return null;
    }
    const roles = JSON.parse(user.customAttributes || '{}');
    if (roles.qa !== true) return null;
    return {uid:user.localId,admin:claims.admin === true && roles.admin === true};
  } catch { return null; }
}
export function ownsRecord(identity, record) {
  return Boolean(identity && record && typeof identity.uid === 'string' && identity.uid && (identity.admin === true || record.ownerUid === identity.uid));
}
