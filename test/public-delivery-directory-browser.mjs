import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
import schema from '../server/business/schema.mjs';import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';import {BUSINESS_SCOPE,BUSINESS_ORIGIN as origin} from '../server/business/release-gate.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=new URL('../',import.meta.url);
const now=1797984000000,owner='fixture-owner',sha='c'.repeat(64);
const token='e30.'+Buffer.from(JSON.stringify({sub:owner,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',auth_time:now/1000,iat:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:'password'}})).toString('base64url')+'.dGVzdA';
const photo=origin+'/original/logo.webp';
function fixture(extraEnv={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const products=[{id:'P1',sku:'FIXTURE',name:'Synthetic Bag',price:1000,cost:500,category:'Care',images:[photo],colors:[]}];
 const stations={bus:{id:'bus1',type:'bus',name:'Fixture Bus',deliFee:800,publicAddress:'Public Bus Street',publicAddressApproved:true,address:'PRIVATE LEGACY BUS ADDRESS',phone:'PRIVATE PHONE'},office:{id:'office1',type:'deli',name:'Fixture Deli Branch',deliFee:900,address:'PRIVATE LEGACY BRANCH ADDRESS',phone:'PRIVATE PHONE',deliNote:'PRIVATE NOTE'}};
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 const docs=[...products.map(p=>['product',p.id,p]),['config','shop_delivery_config',{companies:[{id:'carrier1',name:'Fixture Delivery',townDetails:[{name:'Yangon',fee:3000,cod:true}]}]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_categories',{'1':'Care','2':'Travel'}],['config','shop_vip_config',{enabled:false}],['config','shop_delivery_stations',stations]];
 for(const [kind,key,body] of docs)sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(kind,key,JSON.stringify(body));
 for(const p of products)for(const color of p.colors.length?p.colors:[''])sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run(p.id,color);
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now,JSON.stringify(products.flatMap(p=>(p.colors.length?p.colors:['']).map(variantKey=>({productId:p.id,variantKey,qty:0})))),'[]');
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',sha,1,1);
 sql.prepare('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)').run('zero_pending',0,owner,now);
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 const statement=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}}},bind(...args){return statement(q,args)}});
 const db={prepare:statement,batch:async xs=>{sql.exec('BEGIN');try{const r=[];for(const x of xs)r.push({success:true,...await x.all()});sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:db,BUSINESS_UI_READY:'1',...extraEnv};
 const opts={clock:()=>now,transport:async(u,r)=>{assert.equal(new URL(u).origin,'https://identitytoolkit.googleapis.com');assert.equal(JSON.parse(r.body).idToken,token);return Response.json({users:[{localId:owner,emailVerified:true,providerUserInfo:[{providerId:'password'}]}]});}};
 const snapshot=()=>JSON.stringify(sql.prepare('SELECT * FROM bo_stock ORDER BY product_id,variant_key').all());
 const requests=[],external=[],issues=[];
 async function setup(page){
  page.on('pageerror',e=>issues.push(e.message));
  await page.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());
   if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('signInWithPassword'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:JSON.stringify({idToken:token,localId:owner})});
   if(u.origin!==origin){external.push(u.origin+u.pathname);return route.abort();}
   if(u.pathname.startsWith('/api/business/')){
    const command=JSON.parse(q.postData()||'{}');const req=new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:JSON.stringify(command)});
    const r=await businessHttp({env,request:req},opts);const data=await r.text();requests.push({path:u.pathname,command,status:r.status,body:JSON.parse(data)});
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:data});}
   let path=u.pathname==='/'?'index.html':u.pathname==='/admin/'?'admin/index.html':u.pathname.slice(1);
   if(path.includes('..'))return route.abort();
   try{return route.fulfill({status:200,contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'image/webp',body:await readFile(new URL(path,root))});}catch{return route.abort();}
  });
 }
 return {sql,requests,external,issues,snapshot,setup};
}
const browser=await chromium.launch({headless:true,...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [390,1440])await test('real Deli menu and owner address controls — '+width,async()=>{
 const f=fixture(),buyer=await browser.newPage({viewport:{width,height:850}}),admin=await browser.newPage({viewport:{width,height:850}}),initial=f.snapshot();
 try{
 await f.setup(buyer);await f.setup(admin);await buyer.goto(origin+'/');await buyer.locator('#productGrid .product-card').first().waitFor();
 const open=async()=>{await buyer.locator('button[data-tlm-action="menu"]').first().click();await buyer.locator('#shopMenuDeli').click();await buyer.getByRole('searchbox',{name:'Delivery directory search'}).waitFor();};
 await open();const result=buyer.locator('.shop-delivery-directory'),search=buyer.getByRole('searchbox',{name:'Delivery directory search'});
 await search.fill('Yangon');assert.match(await result.textContent(),/3,000 Ks.*COD/);
 await search.fill('Public Bus Street');assert.match(await result.textContent(),/Fixture Bus.*800 Ks.*Public Bus Street/);assert.doesNotMatch(await result.textContent(),/PRIVATE LEGACY|PRIVATE PHONE/);assert.equal(await result.locator('details').count(),1);
 assert.equal(await buyer.locator('#shopAuxModal').evaluate(e=>e.scrollWidth<=innerWidth+1),true);
 await buyer.locator('#shopAuxModal .shop-aux-close').click();
 await admin.goto(origin+'/admin/');await admin.locator('#originalOwnerLogin').waitFor();await admin.locator('#originalOwnerLogin input[type=email]').fill('owner@example.test');await admin.locator('#originalOwnerLogin input[type=password]').fill('fixture-only');await admin.getByRole('button',{name:'Owner login',exact:true}).click();await admin.locator('#adminModal.active').waitFor();
 if(width<700)await admin.locator('#ownerMobileSection').selectOption('logisticsTab');else await admin.getByRole('button',{name:/Settings.*Logistics|Settings.*Delivery/}).click();
 await admin.locator('#verifiedStationSelect').waitFor();await admin.locator('#verifiedStationSelect').selectOption('office');assert.equal(await admin.locator('#verifiedStationPublicAddress').inputValue(),'');assert.equal(await admin.locator('#verifiedStationPublicAddressConsent').isChecked(),false);
 await admin.locator('#verifiedStationPublicAddress').fill('Deli Public Street');await admin.locator('#verifiedStationPublicAddressConsent').check();admin.once('dialog',d=>d.accept());await admin.locator('#verifiedStationPublicAddressSave').click();
 await admin.waitForFunction(()=>document.body.textContent.includes('Settings သိမ်းပြီး'));
 await open();await search.fill('Deli Public Street');assert.match(await result.textContent(),/Fixture Deli Branch.*900 Ks.*Deli Public Street/);assert.doesNotMatch(await result.textContent(),/PRIVATE LEGACY|PRIVATE PHONE|PRIVATE NOTE/);assert.equal(await result.locator('details').count(),1);
 assert.equal(f.snapshot(),initial);assert.equal(f.requests.filter(x=>x.command.type==='edit_delivery_public_address').length,1);
 assert.deepEqual(f.external,[]);assert.deepEqual(f.issues,[]);
 }finally{await buyer.close();await admin.close();f.sql.close();}
});}finally{await browser.close();}
