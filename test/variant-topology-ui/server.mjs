// Local standalone TEST only. No Cloudflare function, env, Firebase, production credentials or data.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {enableRestrictedSyntheticFixture,inspectRestrictedSyntheticUI,convertRestrictedSyntheticUI} from './restricted-mode.mjs';
import {makeScenarios} from '../fixtures/variant-topology-ui-fixture.mjs';
import {syntheticOwner,syntheticMode,inspectSyntheticTopology} from '../fixtures/variant-topology-preview.mjs';
const PATH='/variant-topology-test';
const token=()=>randomBytes(32).toString('hex');
const equal=(a,b)=>typeof a==='string'&&/^[a-f0-9]{64}$/.test(a)&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fail=code=>({ok:false,code});
const operation=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
export async function startVariantPreview({restricted=false}={}){
 if(typeof restricted!=='boolean')throw Error('invalid_local_preview_mode');
 const scenarios=await makeScenarios();if(restricted)enableRestrictedSyntheticFixture(scenarios);
 const page=await readFile(new URL('./index.html',import.meta.url));const js=await readFile(new URL('./app.mjs',import.meta.url));const css=await readFile(new URL('./style.css',import.meta.url));
 let secret=token(),session=null,origin=null;let attempted=0;
 const maxAge=30*60*1000;
 const inspect=f=>restricted?inspectRestrictedSyntheticUI(f):inspectSyntheticTopology({db:f.db,mode:syntheticMode,actor:syntheticOwner,productId:'P1'});
 const server=createServer(async(req,res)=>{
  const out=(status,value,headers={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer','permissions-policy':'camera=(),microphone=(),geolocation=()',...headers});res.end(Buffer.isBuffer(value)?value:JSON.stringify(value));};
  try{
   if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==new URL(origin).host||req.headers['x-forwarded-host']||req.headers['x-forwarded-for']||req.headers.forwarded)return out(403,fail('local_only'));
   if(req.method==='GET'&&[PATH,PATH+'/app.mjs',PATH+'/style.css'].includes(req.url)){const i=req.url===PATH?0:req.url.endsWith('mjs')?1:2;return out(200,[page,js,css][i],{'content-type':['text/html; charset=utf-8','text/javascript; charset=utf-8','text/css; charset=utf-8'][i]});}
   if(req.method!=='POST'||!req.url.startsWith(PATH+'/api/'))return out(404,fail('not_found'));
   if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return out(403,fail('origin_or_content_type'));
   let body='';for await(const c of req){body+=c;if(body.length>16000)return out(413,fail('request_too_large'));}
   let data;try{data=JSON.parse(body)}catch{return out(400,fail('invalid_json'));}
   const action=req.url.slice((PATH+'/api/').length);
   if(action==='login'){
    if(++attempted>10)return out(429,fail('restart_required'));
    if(!secret||!exact(data,['token'])||!equal(data.token,secret))return out(403,fail('owner_required'));
    secret=null;session={id:token(),expires:Date.now()+maxAge};return out(200,{ok:true},{'set-cookie':'qa_variant_owner='+session.id+'; HttpOnly; SameSite=Strict; Path='+PATH+'; Max-Age=1800'});
   }
   const cookie=(req.headers.cookie||'').split('; ').find(x=>x.startsWith('qa_variant_owner='))?.slice(17);
   if(!session||session.expires<Date.now()||!equal(cookie,session.id))return out(401,fail('owner_required'));
   if(action==='logout'){session=null;return out(200,{ok:true},{'set-cookie':'qa_variant_owner=; HttpOnly; SameSite=Strict; Path='+PATH+'; Max-Age=0'});}
   const f=Object.hasOwn(scenarios,data?.scenario)?scenarios[data.scenario]:null;if(!f)return out(400,fail('unknown_synthetic_scenario'));
   if(action==='inspect'&&exact(data,['scenario']))return out(200,await inspect(f));
   if(action==='convert'&&exact(data,['scenario','command'])&&data.command?.productId==='P1'){
    const result=restricted?await convertRestrictedSyntheticUI(f,data.command):await f.convert(data.command);return out(result.ok?200:409,{...result,state:await inspect(f)});
   }
   if(action==='count'&&exact(data,['scenario','id','name','counted','expectedVersion'])&&operation(data.id)){
    const s=await inspect(f);if(!s.ok||!s.receipt)return out(409,fail('convert_first'));
    const draft=s.receipt.draft.find(x=>x.name===data.name),row=s.stocks.find(x=>x.variant_key===data.name);
    if(!draft||!row||draft.counted!==data.counted||!Number.isSafeInteger(data.expectedVersion))return out(409,fail('count_must_match_reviewed_draft'));
    if(row.receipt_id){return out(409,{...fail('already_counted'),state:s});}
    const r=await f.admin({id:data.id,type:'count',rows:[{productId:'P1',variantKey:data.name,counted:data.counted,expectedVersion:data.expectedVersion}]});return out(r.ok?200:409,{...r,state:await inspect(f)});
   }
   return out(400,fail('invalid_synthetic_request'));
  }catch{return out(500,fail('synthetic_action_unconfirmed'));}
 });
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
 return {url:origin+PATH,ownerToken:secret,close:async()=>{await new Promise(resolve=>server.close(resolve));Object.values(scenarios).forEach(f=>f.sql.close());}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const restricted=process.argv.slice(2).includes('--restricted');if(process.argv.slice(2).some(x=>x!=='--restricted'))throw Error('unknown local TEST option');const s=await startVariantPreview({restricted});console.log((restricted?'RESTRICTED ADMIN TEST ONLY':'BROAD SYNTHETIC PROOF ONLY')+' (loopback) '+s.url+'\nOne-time local owner token: '+s.ownerToken+'\nNever enter real credentials or real stock. Ctrl+C closes and erases all fixtures.');}
