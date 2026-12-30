import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
import schema from '../server/business/schema.mjs';import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';import {BUSINESS_SCOPE,BUSINESS_ORIGIN as origin} from '../server/business/release-gate.mjs';
import {profile} from '../original/profile.mjs';
import {communityInstallDigest} from '../server/business/community-schema-install.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=new URL('../',import.meta.url);
const now=1797984000000,owner='fixture-owner',sha='c'.repeat(64);
const token='e30.'+Buffer.from(JSON.stringify({sub:owner,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',auth_time:now/1000,iat:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:'password'}})).toString('base64url')+'.dGVzdA';
const photo=origin+'/original/logo.webp';
function fixture(extraEnv={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const products=[
 {id:'P1',sku:'QA-P1-SKU',name:'နမူနာ Care',name_en:'Fixture Care',price:15000,cost:8000,description:'Fixture description '.repeat(80),category:'Care',categories:['Care'],images:[photo],videos:{0:'https://youtu.be/FIXTUREabcd?si=fixture#vertical',2:'<iframe src="https://www.youtube-nocookie.com/embed/ABCDEFGHIJK?rel=0"></iframe>',3:'https://example.test/video?token=DO_NOT_PROJECT'},youtube:'https://www.youtube.com/watch?v=FIXTUREabcd&feature=share',colors:[]},
 {id:'P2',sku:'QA-P2-SKU',name:'နမူနာ Bag',price:20000,cost:10000,category:'Travel',categories:['Travel'],images:[photo],colors:['Red','Blue'],isNonCod:true},
 {id:'P3',sku:'QA-P3-SKU',name:'Fixture Hidden',price:9000,cost:5000,category:'Travel',categories:['Travel'],images:[photo],isHidden:true,colors:[]}
 ];
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 const docs=[...products.map(p=>['product',p.id,p]),['config','shop_delivery_config',{companies:[{id:'carrier1',name:'Fixture Delivery',townDetails:[{name:'Yangon',fee:3000,cod:true}]}]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_categories',{'1':'Care','2':'Travel'}],['config','shop_vip_config',{enabled:false}]];
 for(const [kind,key,body] of docs)sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(kind,key,JSON.stringify(body));
 for(const p of products)for(const color of p.colors.length?p.colors:[''])sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run(p.id,color);
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,4,?)').run(sha,'[]');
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
try{for(const width of [320,390,1440])await test('actual buyer/admin final Preview UI and stock/color guard '+width,async()=>{
 const f=fixture(),buyer=await browser.newPage({viewport:{width,height:850}}),admin=await browser.newPage({viewport:{width,height:850}}),stock=f.snapshot();
 try{
 await f.setup(buyer);await f.setup(admin);await buyer.goto(origin+'/');await buyer.locator('#productGrid .product-card').first().waitFor();
 assert.equal(await buyer.locator('#productGrid .product-card').count(),2);assert.ok(await buyer.locator('#productGrid').evaluate(e=>e.getBoundingClientRect().top<innerHeight*.65));assert.equal(await buyer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 const card=buyer.locator('#productGrid .product-card').filter({hasText:'QA-P1-SKU'});assert.match(await card.textContent(),/15,000 Ks/);assert.equal(await card.locator('.tlm-card-cart').isDisabled(),true);
 assert.equal(await buyer.locator('#productGrid .product-card').filter({hasText:'Fixture Hidden'}).count(),0);
 const search=buyer.locator('#tlmOverlaySearchInput');assert.equal(await search.getAttribute('autocomplete'),'off');await search.fill('example@example.test');assert.equal(await search.inputValue(),'');
 await search.evaluate(e=>{e.value='silent@example.test';e.dispatchEvent(new AnimationEvent('animationstart',{animationName:'tlmSearchAutofill'}));});assert.equal(await search.inputValue(),'');
 await search.fill('QA-P2-SKU');assert.equal(await buyer.locator('#productGrid .product-card').count(),1);await buyer.locator('#tlmOverlaySearchClear').click();assert.equal(await buyer.locator('#productGrid .product-card').count(),2);
 await search.fill('not-found-fixture');await buyer.getByRole('button',{name:'ပစ္စည်းအားလုံး ပြန်ကြည့်မည်',exact:true}).click();assert.equal(await search.inputValue(),'');assert.equal(await buyer.locator('#productGrid .product-card').count(),2);
 const browse=f.requests.find(x=>x.path.endsWith('/browse'));assert.ok(browse);const p=browse.body.products.find(x=>x.id==='P1');assert.equal(p.videoOrientation,'9:16');assert.equal(p.videos.length,3);assert.ok(p.videos.every(v=>!/[#<>]|si=|feature=|token=/.test(v)));assert.equal('cost'in p,false);assert.equal(p.stock,0);
 await card.locator('.shop-view').click();await buyer.locator('#productDetailModal.active').waitFor();assert.equal(await buyer.locator('#detailSku').textContent(),'SKU: QA-P1-SKU');assert.equal(await buyer.locator('#detailAddToCartBtn').isDisabled(),true);
 assert.equal(await buyer.locator('#detailGalleryThumbs button[aria-label^=Video]').count(),3);
 const foot=buyer.locator('.shop-detail-foot'),before=await foot.boundingBox();assert.ok(before.y+before.height<=850+2);
 assert.ok(await buyer.locator('.shop-detail-scroll').evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollHeight>e.clientHeight&&e.scrollTop>0;}));const after=await foot.boundingBox();assert.ok(Math.abs(before.y-after.y)<=2);assert.ok(await buyer.locator('#detailChatBtn').isVisible());assert.ok(await buyer.locator('#detailAddToCartBtn').isVisible());
 // Programmatic selection is not user consent. Keep this UI test inert; the separate video regression tests real click with a mocked provider.
 assert.ok(await buyer.locator('#shopYouTubeConsent').isVisible());await buyer.locator('#detailGalleryThumbs button[aria-label^=Video]').first().evaluate(b=>b.click());assert.ok(await buyer.locator('.shop-video-play').isVisible());assert.equal(await buyer.locator('#detailMediaContainer video,#detailMediaContainer iframe').count(),0);
 await buyer.locator('#detailChatBtn').click();await buyer.locator('#liveChatModal.active').waitFor();const draft=await buyer.locator('#liveChatUserInput').inputValue();for(const t of ['နမူနာ Care','QA-P1-SKU','15,000 Ks'])assert.ok(draft.includes(t));assert.equal(await buyer.locator('#btnSendChatMsg').isDisabled(),true);
 await buyer.locator('.shop-chat-login summary').click();await buyer.locator('#liveChatModal').getByRole('button',{name:'အကောင့်အသစ်ဖွင့်မည်',exact:true}).click();await buyer.locator('#shopAuxModal.active').waitFor();await buyer.locator('#shopAuxModal .shop-aux-close').click();assert.equal(await buyer.locator('#liveChatUserInput').inputValue(),draft);await buyer.locator('#liveChatModal .modal-close').first().click();
 const menu=async id=>{await buyer.locator('button[data-tlm-action="menu"]').first().click();await buyer.locator('#'+id).click();};
 const closeAux=async()=>{await buyer.locator('#shopAuxModal.active').waitFor();await buyer.locator('#shopAuxModal .shop-aux-close').click();};
 await menu('shopMenuPrivacy');for(const sel of ['#productGrid .product-card img','#productGrid .product-title','#productGrid .shop-sku','#categoryContainer button'])assert.match(await buyer.locator(sel).first().evaluate(e=>getComputedStyle(e).filter),/blur/);
 await card.locator('.shop-view').click();assert.match(await buyer.locator('#detailTitle').evaluate(e=>getComputedStyle(e).filter),/blur/);await buyer.locator('#productDetailModal .modal-close').first().click();
 await menu('shopMenuPrivacy');assert.equal(await buyer.locator('#productGrid .product-title').first().evaluate(e=>getComputedStyle(e).filter),'none');
 await menu('shopMenuAccount');assert.equal(await buyer.locator('#shopGoogleLoginButton').count(),0);await closeAux();
 await menu('shopMenuArticles');await buyer.locator('#knowledgeListModal.active').waitFor();await buyer.locator('#knowledgeListModal .tlm-knowledge-close').first().click();
 await menu('shopMenuChat');await buyer.locator('#liveChatModal.active').waitFor();await buyer.locator('#liveChatModal .modal-close').first().click();
 await menu('shopMenuDeli');await buyer.getByRole('searchbox',{name:'Delivery directory search'}).fill('Yangon');assert.match(await buyer.locator('.shop-delivery-directory').textContent(),/3,000 Ks.*COD/);await closeAux();
 await menu('shopMenuPrivacyInfo');await closeAux();await menu('shopMenuHelp');assert.equal(await buyer.locator('#shopAuxModal .shop-faq').count(),4);await closeAux();
 await menu('shopMenuTrack');assert.ok(await buyer.getByRole('textbox',{name:'Order ID'}).isVisible());await closeAux();
 await menu('shopMenuFavorites');await closeAux();await menu('shopMenuCod');assert.equal(await buyer.locator('#productGrid .product-card').count(),1);await buyer.locator('#tlmFilterReset').click();assert.equal(await buyer.locator('#productGrid .product-card').count(),2);
 await menu('shopMenuLanguage');assert.match(await card.locator('.product-title').textContent(),/Fixture Care/);assert.match(await buyer.locator('#productGrid .product-card').filter({hasText:'QA-P2-SKU'}).locator('.product-title').textContent(),/နမူနာ Bag/);await menu('shopMenuLanguage');
 const soundBefore=await buyer.locator('#shopMenuSound').getAttribute('aria-pressed');await menu('shopMenuSound');assert.notEqual(await buyer.locator('#shopMenuSound').getAttribute('aria-pressed'),soundBefore);await menu('shopMenuSound');assert.equal(await buyer.locator('#shopMenuSound').getAttribute('aria-pressed'),soundBefore);
 await buyer.locator('button[data-tlm-action="menu"]').first().click();assert.equal(await buyer.locator('#shopMenuGroup').count(),0);assert.equal(await buyer.getByText('Lucky Wheel',{exact:true}).count(),0);
 for(const [name,scheme] of [['Viber','viber:'],['Telegram','https:'],['Facebook','https:'],['TikTok','https:']])assert.ok((await buyer.locator('.shop-menu-social').getByRole('link',{name,exact:true}).getAttribute('href')).startsWith(scheme));
 assert.ok((await buyer.locator('#shopMenuPhone').getAttribute('href')).startsWith('tel:'));await buyer.getByRole('button',{name:'Close Menu'}).click();
 await buyer.locator('button[data-tlm-action="cart"]').first().click();assert.equal(await buyer.locator('#btnSubmitOrder').isDisabled(),true);
 assert.ok(f.requests.some(x=>x.path.endsWith('/policy')&&x.status===503));assert.equal(f.requests.filter(x=>/\/(guest|checkout|quote|community|google-config|chat)$/.test(x.path)).length,0);
 assert.deepEqual(f.external,[]);
 assert.deepEqual(f.issues,[]);assert.ok(!f.requests.some(x=>JSON.stringify(x.command).includes('example.test')));
 // Owner actual shell with synthetic password only. Product topology guard is UI-only copy/routing; stock untouched.
 await admin.goto(origin+'/admin/');await admin.locator('#originalOwnerLogin').waitFor();await admin.locator('#originalOwnerLogin input[type=email]').fill('owner@example.test');await admin.locator('#originalOwnerLogin input[type=password]').fill('fixture-only');await admin.getByRole('button',{name:'Owner login',exact:true}).click();await admin.locator('#adminModal.active').waitFor();
 if(width<700)await admin.locator('#ownerMobileSection').selectOption('productsTab');else await admin.getByRole('button',{name:'Items & Products',exact:true}).click();
 const view=async sku=>{await admin.locator('#adminProductTableContainer tr').filter({hasText:sku}).getByRole('button',{name:'ပစ္စည်းပြင်မည်',exact:true}).click();await admin.waitForFunction(s=>document.getElementById('pSku').value===s,sku);};
 const saves=()=>f.requests.filter(x=>x.command.type==='catalog_edit').length;
 await view('QA-P1-SKU');assert.match(await admin.locator('#tlmExistingVariantRows').textContent(),/အရောင်မခွဲထားပါ.*0/);assert.ok(await admin.locator('#pStock').evaluate(e=>e.readOnly));assert.equal(await admin.locator('#tlmExistingVariantRows input').count(),0);
 await admin.locator('#safeProductColors').fill('Red');await admin.locator('#btnSubmitProduct').click();await admin.locator('#tlmProductSaveError').waitFor({state:'visible'});await admin.waitForFunction(()=>document.getElementById('tlmProductSaveError').textContent.includes('ယခင်က အရောင်မခွဲထားပါ'));
 assert.equal(await admin.locator('#originalOwnerStatus').textContent(),'');assert.equal(await admin.locator('#ownerInlineStatus').textContent(),'');assert.equal(saves(),0);assert.equal(f.snapshot(),stock);
 await admin.locator('#tlmClearNewVariantDraft').click();assert.equal(await admin.locator('#safeProductColors').inputValue(),'');assert.equal(await admin.locator('#tlmProductSaveError').isHidden(),true);
 await view('QA-P2-SKU');assert.match(await admin.locator('#tlmExistingVariantRows').textContent(),/Red.*0/);assert.match(await admin.locator('#tlmExistingVariantRows').textContent(),/Blue.*0/);
 await admin.locator('#safeProductColors').fill('Red');await admin.locator('#btnSubmitProduct').click();await admin.waitForFunction(()=>document.getElementById('tlmProductSaveError').textContent.includes('ရှိပြီးသား အရောင်အမည်'));
 assert.equal(await admin.locator('#originalOwnerStatus').textContent(),'');assert.equal(await admin.locator('#ownerInlineStatus').textContent(),'');assert.equal(saves(),0);assert.equal(f.snapshot(),stock);
 await admin.locator('#tlmClearNewVariantDraft').click();await admin.locator('#pName').fill('Fixture metadata only');await admin.locator('#btnSubmitProduct').click();await admin.waitForFunction(()=>document.getElementById('tlmProductSaveError').textContent.includes('အတည်ပြု သိမ်းပြီး'));
 assert.equal(saves(),1);const saved=f.requests.find(x=>x.command.type==='catalog_edit');assert.deepEqual(saved.command.fields,{name:'Fixture metadata only'});assert.deepEqual(saved.command.counts,[]);assert.equal('addColors'in saved.command,false);assert.equal(f.snapshot(),stock);
 assert.equal(JSON.parse(f.sql.prepare("SELECT body FROM bo_documents WHERE kind='product' AND key='P2'").get().body).name,'Fixture metadata only');assert.deepEqual(f.issues,[]);
 assert.equal(profile.googleAuth.enabled,false);assert.equal(profile.community,undefined);assert.equal(profile.promotionPreview,undefined);
 }finally{await buyer.close();await admin.close();f.sql.close();}
})
for(const width of [390,1440])await test('actual owner isolated Group installer panel, exact guarded action and preserved stock '+width,async()=>{
 const id='01234567-89ab-cdef-0123-456789abcdef',packet={ownerUid:owner,databaseId:id,sourceSha:sha,backupSha:'b'.repeat(64),reviewedCommit:'d'.repeat(40),bookmarkSha:'e'.repeat(64),day:new Date(now).toISOString().slice(0,10),approvedAt:now-100};
 const digest=await communityInstallDigest(packet),f=fixture({BUSINESS_COMMUNITY_INSTALL_READY:'1',BUSINESS_COMMUNITY_INSTALL_DB_ID:id,BUSINESS_COMMUNITY_INSTALL_PACKET:JSON.stringify(packet),BUSINESS_COMMUNITY_INSTALL_DIGEST:digest});
 const admin=await browser.newPage({viewport:{width,height:850}}),stock=f.snapshot();
 try{
  await f.setup(admin);await admin.goto(origin+'/admin/');await admin.locator('#originalOwnerLogin').waitFor();await admin.locator('#originalOwnerLogin input[type=email]').fill('owner@example.test');await admin.locator('#originalOwnerLogin input[type=password]').fill('fixture-only');await admin.getByRole('button',{name:'Owner login',exact:true}).click();await admin.locator('#adminModal.active').waitFor();
  if(width<700)await admin.locator('#ownerMobileSection').selectOption('liveChatAdminTab');else await admin.getByRole('button',{name:'Live Chat (Inbox)',exact:true}).click();
  const panel=admin.locator('#communityInstallPanel'),button=panel.getByRole('button',{name:'Group Chat သီးခြားဇယား ပြင်ဆင်မည်'});await panel.waitFor();assert.ok(await button.isDisabled());
  await panel.locator('input[type=checkbox]').check();assert.ok(await button.isEnabled());await button.click();await panel.getByText('သီးခြား Group Chat ဇယားများ အတည်ပြုပြီးပါပြီ။',{exact:false}).waitFor();
  const c=f.requests.filter(x=>x.command.type==='community_schema_install');assert.equal(c.length,1);assert.deepEqual(c[0].command,{type:'community_schema_install',approvalDigest:digest,confirmInstall:true});
  assert.equal(f.sql.prepare('SELECT enabled FROM bo_community_config WHERE singleton=1').get().enabled,0);
  assert.equal(f.sql.prepare('SELECT checkout_enabled FROM bo_stock_opening_mode WHERE singleton=1').get().checkout_enabled,0);assert.equal(f.snapshot(),stock);assert.equal(f.sql.prepare('SELECT phase FROM bo_release_gate WHERE singleton=1').get().phase,'active');
  assert.equal(await button.isVisible(),false);assert.deepEqual(f.issues,[]);
 }finally{await admin.close();f.sql.close();}
});
}finally{await browser.close()}
