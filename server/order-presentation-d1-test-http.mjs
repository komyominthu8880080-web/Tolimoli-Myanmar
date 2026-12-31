import {verifiedTestOwner} from './group-migration-rehearsal/test-owner.mjs';
import {runSuite} from './order-presentation-d1-test/suite.mjs';
const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
export const config=e=>e.APP_ENV==='rehearsal'&&e.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&e.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&!e.TLM_BUSINESS_DB&&!!e.TLM_REHEARSAL_DB?.prepare&&!!e.TLM_REHEARSAL_DB?.batch;
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
export function orderPresentationD1Gate({request,env}){
 const u=new URL(request.url),staticPaths=['/order-presentation-d1-test','/order-presentation-d1-test.html','/order-presentation-d1-test-assets/app.mjs'],api='/api/order-presentation-d1-test/run';
 if(!u.pathname.startsWith('/order-presentation-d1-test')&&!u.pathname.startsWith('/api/order-presentation-d1-test'))return null;
 return config(env)&&u.origin===ORIGIN&&!u.search&&(staticPaths.includes(u.pathname)&&['GET','HEAD'].includes(request.method)||u.pathname===api&&request.method==='POST');
}
export async function orderPresentationD1TestHttp(context){
 const {request,env}=context;if(!orderPresentationD1Gate(context)||request.method!=='POST'||request.headers.get('origin')!==ORIGIN||request.headers.get('content-type')?.split(';')[0]!=='application/json'||!await verifiedTestOwner(request))return out(403,{ok:false,testOnly:true,code:'test_owner_required'});
 const text=await request.text();if(text.length>100||text!=='{"ack":"TEST ONLY ORDER PRESENTATION"}')return out(400,{ok:false,testOnly:true,code:'invalid_request'});
 try{return out(200,await runSuite(env.TLM_REHEARSAL_DB));}catch(e){return out(409,{ok:false,testOnly:true,code:/^[a-zA-Z0-9_]{1,100}$/.test(e?.message)?e.message:'qa_unconfirmed'});}
}
