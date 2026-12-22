import {prepareNativeWaybill,readNativeWaybill,prepareCodFixture} from './hosted-release/native-handoff.mjs';
import {hostedCodWaybill} from './hosted-release/cod-waybill.mjs';
import {firebaseRoundtrip} from './hosted-release/firebase-roundtrip.mjs';
import {hostedWriterProof} from './hosted-release/writer-proof.mjs';
import {hostedBrowserCheckout} from './hosted-release/browser-checkout.mjs';
import {hostedBenefits} from './hosted-release/benefits-rehearsal.mjs';
import {hostedWallet} from './hosted-release/wallet-rehearsal.mjs';
import {hostedRehearsal} from './hosted-release/rehearsal.mjs';
import {stockPreview} from './stock-preview.mjs';
import {storageResult} from './owner-storage.mjs';
const PROJECT='tolimoli-myanmar-test';
const HOST='qa-admin-owner.tolimoli-myanmar.pages.dev';
const DB='https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app';
const configOK=env=>env.APP_ENV==='preview'&&env.FIREBASE_DB_URL===DB&&
  /^AIza[\w-]{35}$/u.test(env.M810_QA_WEB_API_KEY||'')&&/^[A-Za-z0-9_-]{8,128}$/u.test(env.TLM_ADMIN_QA_OWNER_UID||'');
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const fixturePaths=new Set([
 '/qa-storefront/','/qa-storefront/index.html','/qa-storefront/fixture.js','/qa-storefront/bridge.js','/qa-storefront/logo.webp',
 ...['css/close-controls.css','css/luxury-theme.css','css/luxury-ux.css','css/style.css',
 'js/app-core.js','js/checkout-steps.js','js/customer-nav.js','js/free-gift-system.js','js/gallery-1688.js','js/helpers.js',
 'js/lang-toggle.js','js/m810-daily.js','js/m810-launch.js','js/perf-booster.js','js/perf-cache.js',
 'js/sales-analytics-pro.js','js/tlm-pro-suite.js','js/ui-features.js','js/ui-shell.js','js/vip-member.js'].map(p=>'/qa-storefront/'+p)
]);
const fixtureCsp=`default-src 'none'; script-src https://${HOST} 'unsafe-inline'; style-src https://${HOST} 'unsafe-inline'; img-src https://${HOST} data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; frame-ancestors https://${HOST}; base-uri 'none'; sandbox allow-scripts`;
function headers(prior){
  const h=new Headers(prior);
  for(const [k,v] of Object.entries({'Content-Security-Policy':csp,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','X-Tolimoli-Preview':'admin-owner-qa-v20-native-cod'}))h.set(k,v);
  return h;
}
function out(status,data){
  const h=headers();
  h.set('Content-Type','application/json; charset=utf-8');
  return new Response(JSON.stringify(data),{status,headers:h});
}
function claimsForRouting(token,now){
  if(typeof token!=='string'||token.length>8000||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/u.test(token))return null;
  try{
    const jwt=token.slice(7);
    const claims=JSON.parse(atob(jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    // These unverified claims only reject irrelevant input. Only the Firebase lookup below grants access.
    if(claims.aud!==PROJECT||claims.iss!=='https://securetoken.google.com/'+PROJECT||
       typeof claims.sub!=='string'||!Number.isFinite(claims.exp)||claims.exp<=now||
       !Number.isFinite(claims.auth_time)||claims.auth_time>now+60||now-claims.auth_time>3600)return null;
    return {jwt,claims};
  }catch{return null;}
}
async function readAction(request,maxBytes=256){
  const reader=request.body?.getReader();
  if(!reader)throw Error('missing body');
  let data='',length=0;
  const decoder=new TextDecoder();
  for(;;){
    const {value,done}=await reader.read();
    if(done)return JSON.parse(data+decoder.decode());
    length+=value.byteLength;
    if(length>maxBytes){await reader.cancel();throw Error('body too large');}
    data+=decoder.decode(value,{stream:true});
  }
}
export async function handleOwnerQa({request,env,next},{transport=fetch,clock=()=>Date.now()/1000}={}){
  const url=new URL(request.url);
  if(url.origin!=='https://'+HOST||env.APP_ENV!=='preview'||env.FIREBASE_DB_URL!==DB||(url.search&&!(fixturePaths.has(url.pathname)&&/^\?v=[A-Za-z0-9_-]{1,40}$/.test(url.search))))return out(404,{ok:false});
  if(fixturePaths.has(url.pathname)&&['GET','HEAD'].includes(request.method)){
    const r=await next();
    const h=headers(r.headers);
    h.set('Content-Security-Policy',fixtureCsp);
    h.set('Permissions-Policy','payment=(), camera=(), microphone=(), geolocation=()');
    return new Response(r.body,{status:r.status,headers:h});
  }
  if(url.pathname==='/qa-native-waybill'){
    if(request.method!=='POST'||request.headers.has('origin')||request.headers.get('content-type')!=='application/json')return out(404,{ok:false});
    let input;try{input=await readAction(request,16);}catch{return out(404,{ok:false});}
    if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).length!==0)return out(404,{ok:false});
    const r=await readNativeWaybill({db:env.TLM_STOCK_QA_DB,now:Math.floor(clock()*1000),authorization:request.headers.get('authorization')});
    return out(r.status,r.body);
  }
  if(url.pathname==='/qa-config'&&request.method==='GET'){
    if(!configOK(env))return out(503,{ok:false,reason:'owner-not-configured'});
    return out(200,{ok:true,projectId:PROJECT,apiKey:env.M810_QA_WEB_API_KEY});
  }
  if(['/qa-session','/qa-action','/qa-stock','/qa-release','/qa-migrate'].includes(url.pathname)&&request.method==='POST'){
    if(!configOK(env))return out(503,{ok:false});
    const site=request.headers.get('sec-fetch-site');
    if(request.headers.get('origin')!==url.origin||(site!==null&&site!=='same-origin'))return out(403,{ok:false});
    const read=claimsForRouting(request.headers.get('authorization'),clock());
    if(!read)return out(401,{ok:false});
    const staffUid=env.TLM_ADMIN_QA_STAFF_UID;
    const role=read.claims.sub===env.TLM_ADMIN_QA_OWNER_UID?'owner':
      (/^[A-Za-z0-9_-]{8,128}$/u.test(staffUid||'')&&read.claims.sub===staffUid?'staff':null);
    if(!role)return out(401,{ok:false});
    try{
      const target=new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');
      target.searchParams.set('key',env.M810_QA_WEB_API_KEY);
      // Workers on older compatibility dates reject redirect: 'error' before sending.
      // Manual mode never forwards the ID token; reject any redirect below.
      const reply=await transport(target.href,{method:'POST',redirect:'manual',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:read.jwt}),signal:AbortSignal.timeout(4500)});
      if(reply.status>=300&&reply.status<400)return out(502,{ok:false});
      if(reply.status===400||reply.status===401||reply.status===403)return out(401,{ok:false});
      if(!reply.ok)return out(502,{ok:false});
      const data=await reply.json();
      const users=data?.users;
      const user=Array.isArray(users)&&users.length===1?users[0]:null;
      if(!user||user.localId!==read.claims.sub||user.disabled===true)return out(401,{ok:false});
      if(user.validSince!=null&&(!Number.isFinite(Number(user.validSince))||Number(user.validSince)>read.claims.auth_time))return out(401,{ok:false});
      if(url.pathname==='/qa-migrate'){
        if(role!=='owner')return out(403,{ok:false,code:'owner_required'});
        if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false});
        let input;try{input=await readAction(request,4096);}catch{return out(400,{ok:false});}
        if(!input||!['import','checkout','rollback'].includes(input.stage)||
          Object.keys(input).sort().join(',')!==(input.stage==='import'?'source,stage':'stage'))return out(400,{ok:false});
        const r=await firebaseRoundtrip({db:env.TLM_STOCK_QA_DB,actor:{role},stage:input.stage,source:input.source});
        return out(r.status,r.body);
      }
      if(url.pathname==='/qa-release'){
        if(role!=='owner')return out(403,{ok:false,code:'owner_required'});
        if(request.headers.get('content-type')!=='application/json')return out(400,{ok:false});
        let command;try{command=await readAction(request);}catch{return out(400,{ok:false});}
        if(command&&['m810_cod_init','m810_cod_checkout','m810_cod_pack'].includes(command.stage)){
          if(Object.keys(command).join(',')!=='stage')return out(400,{ok:false});
          const r=await prepareCodFixture({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage});
          return out(r.status,r.body);
        }
        if(command&&['m810_native_prepare','m810_native_cod_prepare'].includes(command.stage)){
          if(Object.keys(command).join(',')!=='stage')return out(400,{ok:false});
          const r=await prepareNativeWaybill({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),cod:command.stage==='m810_native_cod_prepare'});
          return out(r.status,r.body);
        }
        if(command&&['m810_init','m810_checkout','m810_pack','m810_before','m810_deliver','m810_settle','m810_after'].includes(command.stage)){
          if(Object.keys(command).join(',')!=='stage')return out(400,{ok:false});
          const r=await hostedCodWaybill({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage});
          return out(r.status,r.body);
        }
        if(command&&['writer_init','writer_quote','writer_place','writer_pack','writer_cancel','writer_confirm'].includes(command.stage)){
          if(Object.keys(command).sort().join(',')!==(command.stage==='writer_place'?'expectedTotal,stage':'stage'))return out(400,{ok:false});
          const r=await hostedWriterProof({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage,expectedTotal:command.expectedTotal});
          return out(r.status,r.body);
        }
        if(command&&['wallet_init','wallet_quote','wallet_place','wallet_return'].includes(command.stage)){
          const place=command.stage==='wallet_place';
          if(Object.keys(command).sort().join(',')!==(place?'expectedTotal,stage':'stage')||
             (place&&!Number.isSafeInteger(command.expectedTotal)))return out(400,{ok:false});
          const r=await hostedWallet({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage,expectedTotal:command.expectedTotal});
          return out(r.status,r.body);
        }
        if(command&&['browser_init','browser_quote','browser_place','browser_lookup','browser_pack','browser_cancel'].includes(command.stage)){
          const place=command.stage==='browser_place';
          if(Object.keys(command).sort().join(',')!==(place?'expectedTotal,stage':'stage')||
             (place&&!Number.isSafeInteger(command.expectedTotal)))return out(400,{ok:false});
          const r=await hostedBrowserCheckout({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage,expectedTotal:command.expectedTotal});
          return out(r.status,r.body);
        }
        if(command&&['benefits_init','benefits_quote','benefits_place','benefits_return'].includes(command.stage)){
          const place=command.stage==='benefits_place';
          if(Object.keys(command).sort().join(',')!==(place?'expectedTotal,stage':'stage')||
             (place&&!Number.isSafeInteger(command.expectedTotal)))return out(400,{ok:false});
          const r=await hostedBenefits({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage,expectedTotal:command.expectedTotal});
          return out(r.status,r.body);
        }
        if(command&&['full_init','full_quote','full_place','full_lookup','full_pack','full_cancel'].includes(command.stage)){
          const place=command.stage==='full_place';
          if(Object.keys(command).sort().join(',')!==(place?'expectedTotal,stage':'stage')||
             (place&&!Number.isSafeInteger(command.expectedTotal)))return out(400,{ok:false});
          const r=await hostedBrowserCheckout({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage.replace('full_','browser_'),fullStorefront:true,expectedTotal:command.expectedTotal});
          return out(r.status,{...r.body,stage:command.stage});
        }
        if(command&&['benefits_init','benefits_quote','benefits_place','benefits_return'].includes(command.stage)){
          const place=command.stage==='benefits_place';
          if(Object.keys(command).sort().join(',')!==(place?'expectedTotal,stage':'stage')||
             (place&&!Number.isSafeInteger(command.expectedTotal)))return out(400,{ok:false});
          const r=await hostedBenefits({db:env.TLM_STOCK_QA_DB,actor:{role},now:Math.floor(clock()*1000),stage:command.stage.replace('full_','browser_'),fullStorefront:true,expectedTotal:command.expectedTotal});
          return out(r.status,{...r.body,stage:command.stage});
        }
        if(!command||Object.keys(command).join(',')!=='stage'||!['init','checkout','packing','return','sheet','reconcile'].includes(command.stage))return out(400,{ok:false});
        const result=await hostedRehearsal({db:env.TLM_STOCK_QA_DB,actor:{role,uid:user.localId},now:Math.floor(clock()*1000),stage:command.stage});
        return out(result.status,result.body);
      }
      if(url.pathname==='/qa-stock'){
        if(role!=='owner')return out(403,{ok:false,code:'owner_required'});
        if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>1024)return out(400,{ok:false});
        let stockAction;
        try{stockAction=await readAction(request,1024);}catch{return out(400,{ok:false});}
        if(['checkout','cart_checkout','receipt_checkout'].includes(stockAction?.type)&&request.headers.get('x-tlm-checkout-protocol')!=='9')return out(409,{ok:false,code:'checkout_client_outdated'});
        const observed=await stockPreview({db:env.TLM_STOCK_QA_DB,actor:{uid:user.localId,role},clock:Math.floor(clock()*1000),action:stockAction});
        return out(observed.status,observed.body);
      }
      let action=null;
      if(url.pathname==='/qa-action'){
        if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>256)return out(400,{ok:false});
        try{
          action=await readAction(request);
          if(!action||Object.keys(action).sort().join(',')!=='id,revision,type'||typeof action.id!=='string'||!/^QA-DASH-0[1-3]$/.test(action.id)||
             !['pack','deliver','settle'].includes(action.type)||!Number.isInteger(action.revision)||action.revision<0||action.revision>5)return out(400,{ok:false});
        }catch{return out(400,{ok:false});}
      }
      if(role==='staff'&&action&&action.type!=='pack')return out(403,{ok:false,reason:'role-denied'});
      const stored=await storageResult({db:env.TLM_OWNER_QA_DB,actorUid:user.localId,ownerUid:env.TLM_ADMIN_QA_OWNER_UID,role,action,now:Math.floor(clock()*1000)});
      return out(stored.status,stored.body);
    }catch{return out(502,{ok:false});}
  }
  if(!['/','/index.html','/style.css','/app.js','/checkout-journal.js','/qa-waybill.mjs'].includes(url.pathname)||!['GET','HEAD'].includes(request.method))return out(404,{ok:false});
  const result=await next();
  return new Response(result.body,{status:result.status,headers:headers(result.headers)});
}
