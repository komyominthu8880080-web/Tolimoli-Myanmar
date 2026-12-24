// Existing TEST Owner credential identity, reverified by TEST Firebase lookup.
// No customer/business database lookups, no passwords stored in this route.
export const TEST_PROJECT='tolimoli-myanmar-test';
export const TEST_OWNER_WEB_API_KEY="AIzaSyCnXAi9HtugIyYP21yUCE5JkgSAj9EE3MQ";
const OWNER_UID="bckZYAKHSOce2BCK4qVSvYxILhm1";
export async function verifiedTestOwner(request,{transport=fetch,clock=Date.now}={}){
 const raw=request.headers.get('authorization')||'',m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(raw);if(!m||m[1].length>12000)return false;
 let c;try{c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return false}
 const t=Math.floor(clock()/1000);
 if(c.sub!==OWNER_UID||c.aud!==TEST_PROJECT||c.iss!=='https://securetoken.google.com/'+TEST_PROJECT||c.firebase?.sign_in_provider!=='password'||!Number.isInteger(c.exp)||!Number.isInteger(c.iat)||!Number.isInteger(c.auth_time)||c.exp<=t||c.iat>t+60||c.auth_time>t+60||t-c.auth_time>3600)return false;
 const u=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');u.searchParams.set('key',TEST_OWNER_WEB_API_KEY);
 try{const r=await transport(u.href,{method:'POST',redirect:'manual',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:m[1]}),signal:AbortSignal.timeout(4500)});if(r.status!==200)return false;
 const j=await r.json(),user=Array.isArray(j.users)&&j.users.length===1?j.users[0]:null;return !!user&&user.localId===OWNER_UID&&user.disabled!==true&&(user.validSince==null||Number.isFinite(Number(user.validSince))&&Number(user.validSince)<=c.auth_time);
 }catch{return false}
}
