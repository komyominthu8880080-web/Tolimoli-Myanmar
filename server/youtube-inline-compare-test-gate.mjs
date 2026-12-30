export const TEST_ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
const paths=new Set(['/youtube-inline-compare-test','/youtube-inline-compare-test.html','/youtube-inline-compare-test-assets/app.mjs','/youtube-inline-compare-test-assets/style.css']);
export function youtubeInlineCompareGate(context){const {request,env}=context,u=new URL(request.url);
 if(!paths.has(u.pathname))return null;
 return u.origin===TEST_ORIGIN&&!u.search&&['GET','HEAD'].includes(request.method)&&env.APP_ENV==='rehearsal'&&env.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&env.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&!env.TLM_BUSINESS_DB;
}
