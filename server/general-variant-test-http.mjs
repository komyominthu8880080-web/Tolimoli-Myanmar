// New dedicated TEST binding only. Existing authenticated TEST Owner grants
// permission to run fixed synthetic cases, never arbitrary SQL or actor IDs.
import {verifiedTestOwner} from './group-migration-rehearsal/test-owner.mjs';
import {TEST_DB_ID,executeStage,status} from './general-variant-rehearsal/suite.mjs';
import {costActions,runCost} from './general-variant-rehearsal/full-size.mjs';
import {runtimeActions,runRuntime} from './general-variant-rehearsal/full-runtime.mjs';
export const ORIGIN='https://tolimoli-business-rehearsal-20261223.pages.dev';
const prefix='/api/general-variant-test/';
const actions=['status','setup','v1','v2','case-a','case-b',...costActions,...runtimeActions];
const out=(status,body)=>Response.json({...body,testOnly:true},{status,headers:{'Cache-Control':'private,no-store,max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
export function generalTestConfig(e){
 return e.APP_ENV==='rehearsal'&&e.BUSINESS_RELEASE_SCOPE==='tolimoli-business-rehearsal-v1'&&e.REHEARSAL_DB_ID==='5c0ad4a1-819d-40c3-987a-002508d5a7a2'&&e.QA_GENERAL_VARIANT_ENABLED==='1'&&e.QA_GENERAL_VARIANT_DB_ID===TEST_DB_ID&&!!e.QA_GENERAL_VARIANT_DB?.prepare&&!!e.QA_GENERAL_VARIANT_DB?.batch&&[e.TLM_REHEARSAL_DB,e.QA_VARIANT_TOPOLOGY_DB,e.QA_GROUP_MIGRATION_DB,e.TLM_BUSINESS_DB].every(other=>!other||e.QA_GENERAL_VARIANT_DB!==other);
}
function metered(db,costOnly=false){
 const metrics={rowsRead:0,rowsWritten:0,maxSqlMs:0,queries:0,known:true,failedBatches:0};
 const guard=()=>{if(metrics.rowsRead>=(costOnly?750000:100000)||metrics.rowsWritten>=4000||metrics.maxSqlMs>=10000||!metrics.known)throw Error('qa_meter_limit')};
 const record=r=>{const m=r?.meta;metrics.queries++;if(!Number.isFinite(m?.rows_read)||!Number.isFinite(m?.rows_written)||!Number.isFinite(m?.timings?.sql_duration_ms??m?.duration)){metrics.known=false;return r;}metrics.rowsRead+=m.rows_read;metrics.rowsWritten+=m.rows_written;metrics.maxSqlMs=Math.max(metrics.maxSqlMs,m.timings?.sql_duration_ms??m.duration);return r;};
 const wrap=raw=>({raw,bind(...a){return wrap(raw.bind(...a))},async all(){guard();return record(await raw.all())},async first(){guard();return record(await raw.all()).results?.[0]??null},async run(){guard();return record(await raw.run())}});
 return {metrics,db:{prepare:q=>wrap(db.prepare(q)),async batch(q){guard();try{return (await db.batch(q.map(x=>x.raw))).map(record)}catch(e){metrics.failedBatches++;throw e;}}}};
}
export async function generalVariantTestHttp({request,env},{transport=fetch,clock=Date.now}={}){
 const u=new URL(request.url),action=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
 if(u.origin!==ORIGIN||u.search||request.method!=='POST'||!actions.includes(action)||request.headers.get('origin')!==ORIGIN||!generalTestConfig(env))return out(404,{ok:false,code:'test_boundary'});
 if(!await verifiedTestOwner(request,{transport,clock}))return out(401,{ok:false,code:'test_owner_required'});
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json'||!request.body)return out(400,{ok:false,code:'invalid_request'});
 let body;try{const rdr=request.body.getReader();let total=0,parts=[];for(;;){const x=await rdr.read();if(x.done)break;total+=x.value.length;if(total>160){await rdr.cancel();return out(400,{ok:false,code:'invalid_request'});}parts.push(x.value);}const b=new Uint8Array(total);let i=0;for(const p of parts){b.set(p,i);i+=p.length;}body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));}catch{return out(400,{ok:false,code:'invalid_request'});}
 if((costActions.includes(action)||runtimeActions.includes(action))&&!['cost-status','runtime-status'].includes(action)&&new Date(clock()).toISOString().slice(0,10)!=='2026-12-25')return out(409,{ok:false,code:'qa_cost_grant_expired'});
 const ack='TEST ONLY GENERAL COLOR D1';const isStatus=action==='status'||action==='cost-status'||action==='runtime-status';
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==(isStatus?0:1)||(!isStatus&&body.ack!==ack))return out(400,{ok:false,code:'invalid_request'});
 const m=metered(env.QA_GENERAL_VARIANT_DB,costActions.includes(action)||runtimeActions.includes(action));try{const state=runtimeActions.includes(action)?await runRuntime(m.db,action):costActions.includes(action)?await runCost(m.db,action):action==='status'?await status(m.db):await executeStage(m.db,action);if(!m.metrics.known)return out(409,{ok:false,code:'qa_meter_unconfirmed',metrics:m.metrics});return out(200,{ok:true,...state,metrics:m.metrics});}catch(e){const code=String(e?.message??'');return out(409,{ok:false,code:/^qa_[a-z0-9_]{1,110}$/.test(code)?code:'qa_stage_unconfirmed',metrics:m.metrics});}
}
