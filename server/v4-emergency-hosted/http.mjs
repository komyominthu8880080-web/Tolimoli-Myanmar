import {verifiedTestOwner} from '../group-migration-rehearsal/test-owner.mjs';
import {runSuite,TEST_STAGES} from './suite.mjs';
const ORIGIN='https://qa-v4-emergency-hosted-20261229.tolimoli-business-rehearsal-20261223.pages.dev';
const DB_ID='8ab6267f-879e-413a-9c63-f2f6dcb98350';
const prefix='/api/v4-emergency-hosted/';
const out=(status,body)=>Response.json({...body,testOnly:true},{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
export async function hostedV4({request,env}){
 const u=new URL(request.url),action=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'',db=env.QA_V4_DB;
 if(u.origin!==ORIGIN||request.headers.get('origin')!==ORIGIN||u.search||request.method!=='POST'||!['status','force-off',...TEST_STAGES].includes(action)||env.APP_ENV!=='rehearsal'||env.QA_V4_ENABLED!=='1'||env.QA_V4_DB_ID!==DB_ID||env.TLM_BUSINESS_DB||!db?.prepare||!db?.batch)return out(404,{ok:false,code:'test_boundary'});
 if(!await verifiedTestOwner(request))return out(401,{ok:false,code:'test_owner_required'});
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return out(400,{ok:false,code:'invalid_body'});
 const body=await request.text();if(body.length>80||body!==JSON.stringify({ack:'TEST ONLY V4 EMERGENCY D1'}))return out(400,{ok:false,code:'ack_required'});
 // Match previously verified, immutable, synthetic-only QA evidence. Never query any unprefixed business records.
 try{const marker=await db.prepare("SELECT phase,fault,json_array_length(checks) n FROM qa_general_variant_hosted_stage").first();if(marker?.phase!=='complete'||marker.fault!==0||marker.n!==19)return out(409,{ok:false,code:'test_fixture_boundary'});
 const result=await runSuite(db,action);if(result.result?.cookie)delete result.result.cookie;
 return out(result.code?409:200,{ok:!result.code,...result});
 }catch(e){return out(409,{ok:false,code:/^qa_[a-z0-9_]+$/.test(String(e.message))?String(e.message):'test_stage_unconfirmed'});}
}
