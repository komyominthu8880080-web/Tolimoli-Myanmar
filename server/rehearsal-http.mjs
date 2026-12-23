// Deployment wrapper only for the fresh synthetic D1. Guest-only, never
// accepts actual customer data, auth headers, or private proof uploads.
import {businessHttp} from './business-http.mjs';
import {BUSINESS_ORIGIN,BUSINESS_SCOPE,releaseActive} from './release-gate.mjs';
import seed from './seed.mjs';
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const no=()=>reply(404,{ok:false,code:'test_only_unavailable'});
export async function rehearsalHttp({request,env}){
 const u=new URL(request.url),db=env.TLM_REHEARSAL_DB;
 if(u.origin!==BUSINESS_ORIGIN||request.headers.get('origin')!==BUSINESS_ORIGIN||request.method!=='POST'||request.headers.has('authorization')||env.APP_ENV!=='rehearsal'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.REHEARSAL_DB_ID!=='5c0ad4a1-819d-40c3-987a-002508d5a7a2'||!db?.prepare||!db?.batch)return no();
 const name=u.pathname;
 if(!['/api/business/init','/api/business/catalog','/api/business/policy','/api/business/guest','/api/business/identity','/api/business/checkout','/api/business/recover','/api/business/receipt'].includes(name))return no();
 const read=async()=>{const reader=request.clone().body.getReader();let n=0,s='';const dec=new TextDecoder();for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>8192){await reader.cancel();throw Error();}s+=dec.decode(x.value,{stream:true});}return JSON.parse(s+dec.decode());};
 try{
  if(name.endsWith('/init')){
   const c=await read();if(typeof env.REHEARSAL_INIT!=='string'||env.REHEARSAL_INIT.length<24||c.key!==env.REHEARSAL_INIT||Object.keys(c).length!==1)return no();
   const progressTable=await db.prepare("SELECT name FROM sqlite_master WHERE name='qa_init_progress' AND type='table'").first();
   if(!progressTable){
    const empty=await db.prepare("SELECT count(*) n FROM sqlite_master WHERE type IN ('table','trigger','index','view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").first();
    if(empty.n!==0)return reply(409,{ok:false,code:'database_not_empty'});
    await db.batch([db.prepare('CREATE TABLE qa_init_progress(step INTEGER PRIMARY KEY CHECK(step BETWEEN 0 AND 3))'),db.prepare('INSERT INTO qa_init_progress VALUES(0)')]);
   }
   const row=await db.prepare('SELECT step FROM qa_init_progress').first();
   if(!row||!Number.isInteger(row.step)||row.step<0||row.step>3)return no();
   if(row.step===3)return reply(200,{ok:await releaseActive(db),testOnly:true,done:true});
   const chunk=seed.slice(row.step*30,(row.step+1)*30);
   await db.batch([...chunk.map(sql=>db.prepare(sql)),db.prepare('UPDATE qa_init_progress SET step=? WHERE step=?').bind(row.step+1,row.step)]);
   return reply(200,{ok:true,testOnly:true,done:row.step===2&&await releaseActive(db)});

  }
  if(name.endsWith('/checkout')){
   const c=await read(),p=c.pricing,contact=c.contact;
   if(c.proof!==undefined||c.cart?.length!==1||c.cart[0]?.id!=='QA-P1'||c.cart[0]?.qty!==1||c.cart[0]?.color!==''||p?.payment!=='COD'||p.memberCode!==null||p.useWallet!==false||p.pointsUsed!==0||p.couponCode!==null||p.giftId!==null||p.shipping?.carrierId!=='qa-carrier'||p.shipping?.township!=='Yangon'||contact?.customer!=='TEST receiver'||contact?.phone!=='09000000000'||contact?.address!=='TEST ONLY'||contact?.specialNote!==''||c.expectedTotal!==18000)return no();
  }
  return businessHttp({request,env:{...env,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar-test',FIREBASE_WEB_API_KEY:'REHEARSAL-NOT-A-REAL-API-KEY-0000000',BUSINESS_OWNER_UID:'synthetic-owner'}});
 }catch{return reply(503,{ok:false,code:'test_unconfirmed'});}
}
