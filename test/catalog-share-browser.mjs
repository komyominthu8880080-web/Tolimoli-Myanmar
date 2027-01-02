import {catalogShareResponse,shareRequest} from '../server/business/catalog-share.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
import schema from '../server/business/schema.mjs';import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';import {BUSINESS_SCOPE,BUSINESS_ORIGIN as origin} from '../server/business/release-gate.mjs';
import {emergencySchema,emergencyInitialInsert} from '../server/business/checkout-emergency.mjs';
import {profile} from '../original/profile.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=new URL('../',import.meta.url);
const now=1797984000000,owner='fixture-owner',sha='c'.repeat(64);
const token='e30.'+Buffer.from(JSON.stringify({sub:owner,aud:'tolimoli-myanmar',iss:'https://securetoken.google.com/tolimoli-myanmar',auth_time:now/1000,iat:now/1000,exp:now/1000+3600,firebase:{sign_in_provider:'password'}})).toString('base64url')+'.dGVzdA';
const photo=origin+'/test/fixtures/catalog-share/care.png',sampleUrl='https://fixture-video.b-cdn.net/sample.mp4',sampleB64='AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAVzbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAABJ50cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAWgAAAKAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAEAAABAAAAAAQWbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAwAAAAYABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAADwW1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAA4FzdGJsAAAAwXN0c2QAAAAAAAAAAQAAALFhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAWgCgABIAAAASAAAAAAAAAABFUxhdmM2MS4xOS4xMDEgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAN2F2Y0MBZAAe/+EAGmdkAB6s2UFwUeXwEQAAAwABAAADADAPFi2WAQAGaOvjyyLA/fj4AAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAELMAAAAAAAAABhzdHRzAAAAAAAAAAEAAAAwAAACAAAAABRzdHNzAAAAAAAAAAEAAAABAAABiGN0dHMAAAAAAAAALwAAAAEAAAQAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAAAEAAAoAAAAAAQAABAAAAAABAAAAAAAAAAEAAAIAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAAAEAAAoAAAAAAQAABAAAAAABAAAAAAAAAAEAAAIAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAAAEAAAoAAAAAAQAABAAAAAABAAAAAAAAAAEAAAIAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAAAEAAAgAAAAAAgAAAgAAAAAcc3RzYwAAAAAAAAABAAAAAQAAADAAAAABAAAA1HN0c3oAAAAAAAAAAAAAADAAAAruAAAALwAAABIAAAASAAAAEgAAACEAAAAUAAAAEgAAABIAAAAcAAAAFAAAABIAAAASAAAAHAAAABQAAAASAAAAEgAAAOEAAAA0AAAAKQAAABMAAAAwAAAAFQAAABMAAAASAAAALAAAABQAAAASAAAAEgAAACAAAAAUAAAAEgAAABIAAACAAAAALQAAACcAAAAVAAAAGwAAABgAAAAVAAAAFQAAABoAAAAYAAAAFQAAABUAAAAaAAAAFwAAABUAAAAUc3RjbwAAAAAAAAABAAAFowAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjEuNy4xMDMAAAAIZnJlZQAAELttZGF0AAACrwYF//+r3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwOCAzMWUxOWY5IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTEgcmVmPTMgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MzoweDExMyBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEzIGxvb2thaGVhZF90aHJlYWRzPTIgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MyBiX3B5cmFtaWQ9MiBiX2FkYXB0PTEgYl9iaWFzPTAgZGlyZWN0PTEgd2VpZ2h0Yj0xIG9wZW5fZ29wPTAgd2VpZ2h0cD0yIGtleWludD0yNTAga2V5aW50X21pbj0yNCBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAACDdliIQAO//+46v4FNghXHLI+ioStGNPzxSXbPITNxyv/gd9NWAAAA5oTqUMcRkKlFEACSZHwQgbyEp95vtTS7kDpcH6xHbSpQ6ByB63nBKSCMNd3ArcqqGxL3Gh75clDnWg0lgLopD3078AAAMDkSJkdh2bZWJL9AibYGFL7V29L/9kEZU7QRpvf7yG0SF3t989QXNrjYJGxXJzZj+lAEhn0ETnZQTnzGzDSj9I2FhxWx9ZOVFIrHdsbsrfBGNuc1iXHQ9lxWvao7k1E01Ol8b4tJ5pU4l7ktM6dZLCNnm3TvDbbqg2B5gSdoIACjWYP16dWAbF3S/O0OmEcR311xx0E0HXIaICdzLTHepOPdO6bJ+imeQ2ke9AQVK+RgzouOyCZzz67UAVWWcpRNrl6unLudcEtmez1ZYSaKgWZunMUFmbpzPBZm6c1VeYPpreGVj6bEhlY+mzhQulBA6F+z0IMSu/YhfgYCdYHf1Z5Fdwdi/Ro0ET7PquSKNLnf29ANOhCyoz3YQM0STw3Uvm6gKIIEYVw7fVxaizInP0lNKpMBcUKLPEB7zzl+qka9EALKjSU1gEm+rCx/khldbTmD0v68fRAVj/cxMjf15SaXUAxbPvE8hZsbVt/dRLXc4ZexXZ78MbynZFTmpj0whPjDhcOAHRymJUeijp0EfeNQ3S7xmzNYySfN0u27rnIfT8l3zcLdfJUVg1qkGIbsfrFVh7TFAdHrpUW3YaTgKj2BkX4jSSYsYa9Sr9YXmAnj8H9Gs/e1VXic9w8SeVSm+2UlDLaaF6pvejc+XtGZKZKHg1E7T09bowDW70MQpkazKW/gpyLy0HS1J4yG7z/JoysCBjaNsCEbGDoUYCHOzCxZ2EguZQkI5OW1fszTD2IDKj6Sz5bbLKSsMgCjRiT2MuLt7PQ7HAE7WA7v5b08BHZ6f0aqRQVSmk/BEB8LgiPFvtwX36k/Q5m2zVzF6ndzTLDsrFGG9Q8FGQ9oOD/1zf0l88B8yY0dBWdMpyOqhOyOr9SM9yp07dTvHmcCeyhLxktrtDFhQaepR0OcBayz+8J65FHT+GqxAPUxhnVuN+f9C0CObh8xBjlgdIdFaBX1zrA1VAyTblksC1AlTWsM9ZLtTngE853CPAt9caSEUMABkZbG4KoWa2ykbE8ZltswbZYrh0R7uWsqkWEXkXjhP53VdIDWW/hVi3jH6NQ+AVUun9aLCkIfm1D09+lRz615w33yT7tDsEKxOsNV/u6hbBaN/5kR+Rosf0+FITRYX8yzfzU3FBtyDUAvoWYzjJ0/3DK81dzBMEv2j3hZC8eGHLu74AGRS0MAQsnEn36A/P1HkB0g5VcNa+r9W5Pfa0VvPzpQMYfyvrCRCp0Axe9yeKelFLQF14VyvbMGjTME8FlISaArYgAWCAqKNb4umEp0+7gvNRo7NgkFqI+6FKTbC8kByLFVV6ZsEeDRfFQ1A4oUX+QgL324aJXg2cf/dZ5wMbASqAapCCPFYFuF40JHZeDw9sk7sNskEQ9pSqmhD+GN+WY40qVl2Rz4//81HDYxZdFhaN26upjR7dBaqyJg+9fiu8M6FcVhUx7XDi439K9EnGaUzyeVhfB0OszKm/Sin3xzCCR3zNLwBgkiG//eb1LgvL88XpGav6FVATCm3CrqMIh5Lmvvu6vQ5u6ETkvuymIJYvoufEkXDyLgTEgb9MArzrFjL9q9SwhW7cLIXqYw1TN0BApSFz4zVbMe68+hjacLuVcQT7F+Q8bifc9bkSiCtlo2+gqdxmM1zOEuiV9ddVQqQWyr18yR/6ZDqw60MV8EQppOgeuWNsh19AVcyoFZzhDDjpmDBJUGQ5ODPNiXQaOTAFSru7sBX0kfFqGIVVCaTWn5+6a++7RJNLPrvrCwvHsHwnKEXCpHW7abEYQDLbSSCwkmVhwAZpE3x/eMvXjkjxtzTTlTA4WTrvPAV1c08yURgaqXBA8L74L8bLFMLxWmrkrQN6w9Un47/I7gaKRTMPSYtuTCXlDktboCOnxFlAM2Hx5mDx+PuF1uNH5q+BWzEesu93qEnOJ3Ld2X9bdoJFasDfuKmeVnfi9TJr6H8i9EXrdcKYMxT2ze1m5msIW51KtrqRNOCmFFZc4aTSJ05utVJ60rvbJB3XYVPLtwxH+p0CJzC6Knp0kc7ROlq760NokVQnGUsGV1R7wNTqVuWiqemphH9bxlFNHzhzAPwRru7QQlN2H712h0qhiRpEJOqIef3iV/VwSxH28upBfoC7OvrSVYGAyfdDrWQV0yc0mXDvUfXfZzY3MBVN7Gq1aWneWoBrgpmTTG6jRRWPdOXWphmdXv6Y1OgFzaTsBx27R4DV7HZDyVbVWddLGKtuz+vG3qCceZl6dIO1+PVRWn487DsxLe5/4dMKeVfk7tYIfar9qoQ/Av2cB7zMESRptIfnUATQAP+OKZKDqK909t0UpmomheiTExi7L6f5LC23h0AL8tIZ6yFy68toEMs9DsbAGGxgAZyMiX2ahpro8hQbukDSnZ3tCuEV8UfAWALXSuCqYe2swCKvb8dp9ITfSDDVX2Qdf1FpwAdYD/r9PvQWIB8TxxJGCzjf9z9/CpgrXwRcsY+s0kSBf0Sbcywfw4qASJN18kWlCrQX0zwBa9Xnoac/J+prSGy9Ik7A2MWt0L72q0rm4QysWpexRaaVG71Hsc7ve6KdnXlqXqYs1l08htNSwAQuMJZfzEzTax5bwR5HVhfzAYOl7G1xK/aD0CRfGUxyQYD7TRWCnkN3TTydBSy9Nz3TDqwufi1U6GRVedjtucAACUkAAAArQZokbEO//qmWAAADAABQQ+iAK04CCh3qaFadkUbbkCZYIU1eku+qMStjgAAAAA5BnkJ4hf8AAAMAAAMBDwAAAA4BnmF0Qr8AAAMAAAMBdwAAAA4BnmNqQr8AAAMAAAMBdwAAAB1BmmhJqEFomUwId//+qZYAAAMAEIM9KIJZmw6BSQAAABBBnoZFESwv/wAAAwAAAwEPAAAADgGepXRCvwAAAwAAAwF3AAAADgGep2pCvwAAAwAAAwF3AAAAGEGarEmoQWyZTAh3//6plgAAAwAAAwDlgAAAABBBnspFFSwv/wAAAwAAAwEPAAAADgGe6XRCvwAAAwAAAwF3AAAADgGe62pCvwAAAwAAAwF3AAAAGEGa8EmoQWyZTAh3//6plgAAAwAAAwDlgQAAABBBnw5FFSwv/wAAAwAAAwEPAAAADgGfLXRCvwAAAwAAAwF3AAAADgGfL2pCvwAAAwAAAwF3AAAA3UGbNEmoQWyZTAh3//6plgABQvgGzdeW+3a5hn+TikbG0sDD/oCk3LJb9AUM5s9VD5KQVFzODYWgM9V5g4af0b6KRurCnXpyGocv54egnmY5mE9hAYZeclgaEZkLFDSgr4KNTD5TF2yjOrP3EYZcB2lmaKhrIlPKXWxat6RQENtiiBHg1zOvhc8jgg/sjACWppqRdsV1THuwwswV96rQsNlN03Po7XffwGzSqYvQhp3upHYto0ac4p6iO9zm45xgX7aX/6fvRU8YjUOdQEa6xedVwk49/gHUjGuoQA6YAAAAMEGfUkUVLC//AAF+C/12KOI1im5fUpuFKAA4rWqk1sYkI8+tFDoKe/wwq4H5SDcW0QAAACUBn3F0Qr8AAfvfVoKk9ZyshCh1EHDFsxb6F+LVcw2/4h/JRuLaAAAADwGfc2pCvwAA4rKbwAAsoAAAACxBm3hJqEFsmUwId//+qZYAALJyFoA3BbJp9J6B4PN7LRedmkbhOmHQ5AACpwAAABFBn5ZFFSwv/wAAqDDkoAAy4AAAAA8Bn7V0Qr8AAOJwG8AALKEAAAAOAZ+3akK/AAADAAADAXcAAAAoQZu8SahBbJlMCHf//qmWAACuBYTBEG1sFZw/lTWT/utqaM8RQAAUEAAAABBBn9pFFSwv/wAAAwAAAwEPAAAADgGf+XRCvwAAAwAAAwF3AAAADgGf+2pCvwAAAwAAAwF3AAAAHEGb4EmoQWyZTAh3//6plgAAAwAUnf8IF97ugQcAAAAQQZ4eRRUsL/8AAAMAAAMBDwAAAA4Bnj10Qr8AAAMAAAMBdwAAAA4Bnj9qQr8AAAMAAAMBdwAAAHxBmiRJqEFsmUwId//+qZYAALN8A2bry327XMM/ycUmRCur9VpXMUANWH22H/+VOcvrimmMdoBSIRK3FdkAIJqBUYQ7DdRWKUO585zmIwl9N2+ul+JpsDJkDhqifTk9/khYwVxYpBZbWigSKOn+8g/19EXPzQoCDZWVMBiwAAAAKUGeQkUVLC//AADTBf67FHEaxTcvqM4eF7C5oEa4b+a8pac1Tu0okIGBAAAAIwGeYXRCvwABHfBjPJG3po1Tw6iG9WJEJPeofG+o+olMo4toAAAAEQGeY2pCvwAAfFlN5UKKxArZAAAAF0GaaEmoQWyZTAhv//6nhAAAAwAAAwHHAAAAFEGehkUVLC//AABdMi/9FfkuYPmBAAAAEQGepXRCvwAAfDgN5UCZhg+ZAAAAEQGep2pCvwAAfFlN5UKKxArYAAAAFkGarEmoQWyZTAhn//6eEAAAAwAABvQAAAAUQZ7KRRUsL/8AAF0yL/0V+S5g+YEAAAARAZ7pdEK/AAB8OA3lQJmGD5gAAAARAZ7rakK/AAB8WU3lQorECtgAAAAWQZrvSahBbJlMCFf//jhAAAADAAAbMQAAABNBnw1FFSwr/wAAfGvS3YG6GIFbAAAAEQGfLmpCvwAAfFlN5UKKxArZ',sample=Buffer.from(sampleB64,'base64');
const headerSource=await readFile(new URL('_headers',root),'utf8');
const documentPolicy=headerSource.match(/^  Referrer-Policy: (.+)$/m)?.[1];
assert.equal(documentPolicy,'no-referrer');
const storefrontCsp=headerSource.match(/\n\/\n  ! Content-Security-Policy\n  Content-Security-Policy: (.+)/)?.[1];assert.ok(storefrontCsp);
const documentHeaders={'Referrer-Policy':documentPolicy,'Content-Security-Policy':storefrontCsp};
function fixture(extraEnv={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');for(const q of [...schema,...boundarySchema])sql.exec(q);
 const products=[
 {id:'P1',sku:'QA-P1-SKU',name:'နမူနာ Care',name_en:'Fixture Care',price:15000,cost:8000,description:'Fixture description '.repeat(80),category:'Care',categories:['Care'],images:[photo],videos:{0:'https://youtu.be/FIXTUREabcd?si=fixture#vertical',2:'<iframe src="https://www.youtube-nocookie.com/embed/ABCDEFGHIJK?rel=0"></iframe>',3:'https://example.test/video?token=DO_NOT_PROJECT',4:sampleUrl,5:'https://iframe.mediadelivery.net/embed/123/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',6:'https://vimeo.com/12345678',7:'https://untrusted.example.test/video.mp4'},youtube:'https://www.youtube.com/watch?v=FIXTUREabcd&feature=share',colors:[]},
 {id:'P2',sku:'QA-P2-SKU',name:'နမူနာ Bag',price:20000,cost:10000,category:'Travel',categories:['Travel'],images:[origin+'/test/fixtures/catalog-share/travel.png'],colors:['Red','Blue'],isNonCod:true},
 {id:'P3',sku:'QA-P3-SKU',name:'Fixture Hidden',price:9000,cost:5000,category:'Travel',categories:['Travel'],images:[photo],isHidden:true,colors:[]}
 ];
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(BUSINESS_SCOPE);
 const docs=[...products.map(p=>['product',p.id,p]),['config','shop_delivery_config',{companies:[{id:'carrier1',name:'Fixture Delivery',townDetails:[{name:'Yangon',fee:3000,cod:true}]}]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_categories',{'1':'Care','2':'Travel','3':'Empty','4':'COD မရပစ္စည်းများ'}],['config','shop_vip_config',{enabled:false}]];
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
 async function open(){
  const admin=async command=>{const r=await businessHttp({env,request:new Request(origin+'/api/business/admin',{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(command)})},opts);const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;};
  await db.batch([...emergencySchema,emergencyInitialInsert].map(q=>db.prepare(q)));
  const rows=sql.prepare('SELECT product_id AS productId,variant_key AS variantKey,version AS expectedVersion FROM bo_stock ORDER BY product_id,variant_key').all().map(r=>({...r,counted:r.productId==='P3'?0:5}));
  await admin({type:'count',id:'OP-'+ '1'.repeat(32),rows});assert.equal((await admin({type:'stock_recount_activate',confirmAllCounts:true})).checkoutEnabled,false);assert.equal((await admin({type:'checkout_emergency_set',id:'OP-'+ '2'.repeat(32),expectedVersion:0,paused:false,confirm:true})).checkoutEnabled,true);
 }
 const snapshot=()=>JSON.stringify(sql.prepare('SELECT * FROM bo_stock ORDER BY product_id,variant_key').all());
 const requests=[],external=[],issues=[],mediaRequests=[],iframeRequests=[],embedHeaders=[];
 async function setup(page){
  page.on('pageerror',e=>issues.push(e.message));
  await page.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());
   if(u.origin==='https://identitytoolkit.googleapis.com'&&u.pathname.endsWith('signInWithPassword'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:JSON.stringify({idToken:token,localId:owner})});
   if(u.href===sampleUrl){mediaRequests.push(u.href);const headers={'Accept-Ranges':'bytes'},r=q.headers()['range']?.match(/^bytes=(\d+)-(\d*)$/);if(r){const a=Number(r[1]),b=r[2]?Math.min(Number(r[2]),sample.length-1):sample.length-1;headers['Content-Range']=`bytes ${a}-${b}/${sample.length}`;return route.fulfill({status:206,headers,contentType:'video/mp4',body:sample.subarray(a,b+1)});}return route.fulfill({status:200,headers,contentType:'video/mp4',body:sample});}
   if(['https://www.youtube.com','https://www.youtube-nocookie.com','https://iframe.mediadelivery.net','https://player.vimeo.com'].includes(u.origin)){iframeRequests.push(u.href);embedHeaders.push({url:u.href,referer:(await q.allHeaders()).referer??null});return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><p>INERT SYNTHETIC PROVIDER</p>'});}
   if(u.origin!==origin){external.push(u.origin+u.pathname);return route.abort();}
   if(u.pathname==='/api/share'){const r=await catalogShareResponse(new Request(u.href,{method:q.method()}),db);return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});}
   if(u.pathname.startsWith('/api/business/')){
    const command=JSON.parse(q.postData()||'{}');const req=new Request(u.href,{method:'POST',headers:{origin,'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:JSON.stringify(command)});
    const r=await businessHttp({env,request:req},opts);const data=await r.text();requests.push({path:u.pathname,command,status:r.status,body:JSON.parse(data)});
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:data});}
   let path=u.pathname==='/'?'index.html':u.pathname==='/admin/'?'admin/index.html':u.pathname.slice(1);
   if(path.includes('..'))return route.abort();
   try{return route.fulfill({status:200,headers:path.endsWith('.html')?documentHeaders:{},contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':path.endsWith('.png')?'image/png':'image/webp',body:await readFile(new URL(path,root))});}catch{return route.abort();}
  });
 }
 return {sql,db,env,requests,external,issues,mediaRequests,iframeRequests,embedHeaders,snapshot,setup,open};
}
const f=fixture();
const req=(suffix,method='GET')=>catalogShareResponse(new Request(origin+suffix,{method}),f.db);
await test('product share exact id, old SKU alias, category photo, hidden and invalid requests',async()=>{
 for(const url of ['/api/share?product=P1','/api/share?product=QA-P1-SKU','/?product=P1']){
  const r=await req(url);assert.equal(r.status,200);const h=await r.text();assert.match(h,/og:image" content="https:\/\/www\.tolimolimyanmar\.com\/test\/fixtures\/catalog-share\/care\.png/);assert.match(h,/og:title" content="နမူနာ Care/);assert.match(h,/href="\/#product=P1"/);assert.doesNotMatch(h,/Fixture description|fixture-owner|8000|stockArchived/);assert.match(h,/twitter:image/);assert.match(h,/og:url" content="https:\/\/www\.tolimolimyanmar\.com\/api\/share\?product=P1/);
 }
 const cat=await req('/api/share?cat=Travel&v=5');assert.equal(cat.status,200);const html=await cat.text();assert.match(html,/og:image" content="https:\/\/www\.tolimolimyanmar\.com\/test\/fixtures\/catalog-share\/travel\.png/);assert.match(html,/href="\/#cat=Travel"/);
 for(const u of ['/api/share?product=P3','/api/share?product=bad','/api/share?cat=unknown','/api/share?product=P1&cat=Travel','/api/share?product=P1&token=private','/api/share?product=P1&product=P2'])assert.equal((await req(u)).status,404,u);
 assert.equal((await req('/api/share?product=P1','POST')).status,404);const head=await req('/api/share?product=P1','HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await catalogShareResponse(new Request('https://example.test/api/share?product=P1'),f.db)).status,404);
});
await test('real middleware allows only verified production-shaped TEST gate and legacy share URL',async()=>{
 const {onRequest}=await import('../functions/_middleware.js');
 const call=(url,env=f.env,method='GET')=>onRequest({request:new Request(url,{method}),env,next:async()=>new Response('asset ok')});
 const r=await call(origin+'/api/share?product=P1');assert.equal(r.status,200);assert.match(await r.text(),/og:image/);
 const root=await call(origin+'/?cat=Travel');assert.equal(root.status,200);
 assert.equal((await call(origin+'/?token=private')).status,404);
 assert.equal((await call('https://unknown.example.test/api/share?product=P1')).status,404);
 const alias=await call('https://tolimolimyanmar.com/api/share?product=P1');assert.equal(alias.status,308);assert.equal(alias.headers.get('Location'),origin+'/api/share?product=P1');
 const disabled=await call(origin+'/api/share?product=P1',{...f.env,BUSINESS_UI_READY:'0'});assert.doesNotMatch(await disabled.text(),/og:image/);
 assert.equal((await call(origin+'/client/share-landing.mjs')).status,200);
});
await test('metadata escapes user-managed title and refuses credentials in image URL',async()=>{
 const old=f.sql.prepare("SELECT body FROM bo_documents WHERE key='P1'").get().body;
 const p=JSON.parse(old);p.name='<script>alert(1)</script>';p.images=['https://example.test/photo.png?token=SECRET'];
 f.sql.prepare("UPDATE bo_documents SET body=? WHERE key='P1'").run(JSON.stringify(p));
 const h=await (await req('/api/share?product=P1')).text();assert.match(h,/&lt;script&gt;/);assert.doesNotMatch(h,/<script>alert|SECRET/);assert.match(h,/og:image" content="https:\/\/www\.tolimolimyanmar\.com\/original\/logo\.webp/);
 f.sql.prepare("UPDATE bo_documents SET body=? WHERE key='P1'").run(old);
});
await test('owner cover selection through existing guarded metadata editor',async()=>{
 const old=f.sql.prepare("SELECT version,body FROM bo_documents WHERE key='P1'").get(),stockBefore=f.snapshot();
 const payload={type:'catalog_edit',id:'OP-'+ 'f'.repeat(32),productId:'P1',expectedMetadataVersion:old.version,fields:{sharePreviewImage:photo,categoryCoverFor:['Care']},counts:[]};
 const actor={role:'owner',uid:owner,scope:BUSINESS_SCOPE,identityVerified:true};
 const {boundedAdmin}=await import('../server/business/bounded-admin.mjs');
 const r=await boundedAdmin({db:f.db,origin,mode:'production-candidate',actor,command:payload,now});
 assert.equal(r.ok,true,JSON.stringify(r));const saved=JSON.parse(f.sql.prepare("SELECT body FROM bo_documents WHERE key='P1'").get().body);
 assert.equal(saved.sharePreviewImage,photo);assert.deepEqual(saved.categoryCoverFor,['Care']);assert.equal(saved.categoryCoverUpdatedAt,now);assert.equal(f.snapshot(),stockBefore);
 const html=await (await req('/api/share?cat=Care')).text();assert.ok(html.includes('content="'+photo+'"'));
 const invalid={...payload,id:'OP-'+ 'e'.repeat(32),expectedMetadataVersion:old.version+1,fields:{categoryCoverFor:['Travel']}};
 const deny=await boundedAdmin({db:f.db,origin,mode:'production-candidate',actor,command:invalid,now});assert.equal(deny.ok,false);
 const staff={...actor,role:'staff'},forbidden=await boundedAdmin({db:f.db,origin,mode:'production-candidate',actor:staff,command:{...payload,id:'OP-'+ 'd'.repeat(32)},now});assert.equal(forbidden.ok,false);assert.equal(f.snapshot(),stockBefore);
});
if(process.env.TLM_BACKEND_ONLY==='1'){f.sql.close();}else{
await f.open();
const browser=await chromium.launch({headless:true,executablePath:process.env.TLM_CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND']});
try{
 await test('owner product form saves and reads back Preview and Category Cover, without stock writes',async()=>{
  const p=await browser.newPage({viewport:{width:390,height:850},serviceWorkers:'block'}),before=f.snapshot();
  const markup=(await readFile(new URL('admin/index.html',root),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<link\b[^>]*>/gi,'');
  const {boundedAdmin}=await import('../server/business/bounded-admin.mjs');
  const actor={role:'owner',uid:owner,scope:BUSINESS_SCOPE,identityVerified:true};
  const send=c=>boundedAdmin({db:f.db,origin,mode:'production-candidate',actor,command:c,now});
  try{
   await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/admin/')return route.fulfill({contentType:'text/html',body:markup});if(['/client/existing-product-ui.mjs','/client/admin-origin.mjs'].includes(u.pathname))return route.fulfill({contentType:'text/javascript',body:await readFile(new URL(u.pathname.slice(1),root),'utf8')});return route.abort();});
   await p.exposeFunction('syntheticOwnerSend',send);await p.goto(origin+'/admin/');
   await p.evaluate(async()=>{const {installProductUi}=await import('/client/existing-product-ui.mjs');const f=document.getElementById('productForm');for(let e=f;e;e=e.parentElement){e.hidden=false;e.style.display='block';e.style.visibility='visible';}window.ui=installProductUi({target:window,doc:document,storage:localStorage,locks:navigator.locks,send:syntheticOwnerSend,onNotice:s=>window.currentNotice=s,onConfirmed:async()=>{}});const view=await syntheticOwnerSend({type:'inventory_view'});window.ui.render(view.rows,view.categories,view.categoryVersion);await window.ui.open('P2');});
   const cover=p.locator('#safeProductCategoryCover'),preview=p.locator('#safeProductSharePreview');assert.equal(await cover.inputValue(),'');
   await cover.fill('Travel');await preview.fill(origin+'/test/fixtures/catalog-share/travel.png');
   await p.evaluate(async()=>window.ui.submit());
   const row=JSON.parse(f.sql.prepare("SELECT body FROM bo_documents WHERE key='P2'").get().body);assert.deepEqual(row.categoryCoverFor,['Travel']);assert.equal(row.sharePreviewImage,origin+'/test/fixtures/catalog-share/travel.png');assert.equal(f.snapshot(),before);
   await p.evaluate(async()=>window.ui.open('P2'));assert.equal(await cover.inputValue(),'Travel');assert.equal(await preview.inputValue(),origin+'/test/fixtures/catalog-share/travel.png');
   assert.match(await (await req('/api/share?cat=Travel')).text(),/travel\.png/);
  }finally{await p.close();}
 });
 for(const width of [390,1440])await test('slow module startup uses final navy shell, not legacy banner or skeleton '+width,async()=>{
  const p=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});let release;const waitModule=new Promise(r=>release=r);let intercepted=false;
  try{
   await f.setup(p);
   await p.route('**/original/runtime.mjs',async route=>{intercepted=true;await waitModule;await route.fallback();});
   await p.goto(origin+'/',{waitUntil:'commit'});await p.locator('#tlmBootToolbar').waitFor({state:'visible'});
   assert.equal(await p.locator('body').evaluate(b=>b.classList.contains('tlm-shop-lux')),true);
   assert.equal(await p.locator('.tlm-hero').isVisible(),false);assert.equal(await p.locator('.tlm-skeleton-grid').count(),0);assert.equal(await p.locator('#promoBannerBar').isVisible(),false);
   assert.equal(await p.locator('.tlm-header-actions [data-tlm-action=privacy] svg').count(),1);assert.equal(await p.locator('.tlm-bottom-pill [data-tlm-action=home] svg').count(),1);
   assert.equal(await p.locator('#tlmBootFilter').isDisabled(),true);
   assert.match(await p.locator('#productGrid .tlm-catalog-state').innerText(),/ပစ္စည်းစာရင်း ဖွင့်နေပါသည်/);
   if(width===390)await p.screenshot({path:'../startup-ui-mobile.png',fullPage:false});
   release();await p.locator('#productGrid .product-card').first().waitFor();assert.equal(intercepted,true);assert.equal(await p.locator('#tlmBootToolbar').count(),1);assert.equal(await p.locator('.shop-filter-button').count(),1);assert.equal(await p.locator('.shop-catalog-heading').count(),1);
   assert.equal(await p.locator('#tlmBootFilter').isDisabled(),false);assert.equal(await p.locator('#tlmKnowledgeHome').isVisible(),false);assert.equal(await p.locator('.tlm-hero').isVisible(),false);assert.equal(await p.locator('#categoryContainer .tlm-category-count').count(),5);
   if(width===390)await p.screenshot({path:'../startup-ui-loaded.png',fullPage:false});
  }finally{release();await p.close();}
 });
 await test('real startup displays first validated page while Google and last page are pending',async()=>{
  const p=await browser.newPage({viewport:{width:390,height:850},isMobile:true,hasTouch:true,serviceWorkers:'block'}),before=f.snapshot();
  const {publicCatalog}=await import('../server/business/storefront-read.mjs');const all=(await publicCatalog(f.db,'')).products;
  let releaseCatalog, releaseGoogle, googleStarted=false, catalogPending=false;
  const waitCatalog=new Promise(r=>releaseCatalog=r),waitGoogle=new Promise(r=>releaseGoogle=r);
  try{
   await f.setup(p);
   await p.route('**/original/profile.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export const profile=Object.freeze('+JSON.stringify({...profile,googleAuth:{enabled:true}})+');'}));
   await p.route('**/api/business/google-config',async route=>{googleStarted=true;await waitGoogle;await route.fulfill({status:404,contentType:'application/json',body:'{"ok":false}'}).catch(()=>{});});
   await p.route('**/api/business/catalog',async route=>{const {after}=JSON.parse(route.request().postData());if(after){catalogPending=true;await waitCatalog;}await route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,products:after?all.slice(1):all.slice(0,1),next:after?null:all[0].id})});});
   const start=Date.now();await p.goto(origin+'/',{waitUntil:'commit'});
   const cards=p.locator('#productGrid .product-card');await cards.first().waitFor({timeout:2000});const elapsed=Date.now()-start;
   assert.equal(googleStarted,true);assert.equal(catalogPending,true);assert.equal(await cards.count(),1);assert.equal(await cards.first().locator('.tlm-card-cart').isDisabled(),true);assert.equal(await cards.first().locator('.shop-view').isDisabled(),true);
   assert.match(await p.locator('#tlmCatalogCount').innerText(),/ထပ်မံ/);assert.equal(await p.locator('#categoryContainer .tlm-category-count').count(),0);
   console.log('Synthetic first product visible in '+elapsed+'ms while optional Google and remaining page are held.');
   releaseCatalog();await p.locator('#categoryContainer .tlm-category-count').first().waitFor();assert.equal(await cards.count(),2);assert.equal(await cards.first().locator('.shop-view').isDisabled(),false);
   assert.equal(await p.locator('#tlmCatalogCount').innerText(),'2 မျိုး');assert.equal(f.snapshot(),before);releaseGoogle();
  }finally{releaseCatalog();releaseGoogle();await p.close();}
 });
 for(const width of [390,1440])await test('actual storefront and link landing '+width,async()=>{
  const p=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'}),before=f.snapshot();
  await p.addInitScript(()=>{window.shareTest=[];Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{window.shareTest.push(d);}});Object.defineProperty(navigator,'canShare',{configurable:true,value:d=>Array.isArray(d.files)&&d.files.length===1});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.copyTest=v;}}});});
  try{
   await f.setup(p);await p.goto(origin+'/');const cards=p.locator('#productGrid .product-card');await cards.first().waitFor();assert.equal(await cards.count(),2);
   const totals=async()=>Object.fromEntries(await p.locator('#categoryContainer button[data-category]').evaluateAll(nodes=>nodes.map(b=>[b.dataset.category,b.querySelector('.tlm-category-count')?.textContent])));assert.deepEqual(await totals(),{All:'2',Care:'1',Travel:'1',Empty:'0','COD မရပစ္စည်းများ':'1'});const apiBefore=f.requests.length;await p.locator('#tlmOverlaySearchInput').fill('QA-P1-SKU');assert.equal(await cards.count(),1);assert.deepEqual(await totals(),{All:'2',Care:'1',Travel:'1',Empty:'0','COD မရပစ္စည်းများ':'1'});await p.locator('#tlmOverlaySearchInput').fill('');assert.equal(await cards.count(),2);assert.equal(f.requests.length,apiBefore);
   const cat=p.locator('#categoryContainer [data-category=Travel]');assert.equal(await cat.locator('img').getAttribute('src'),origin+'/test/fixtures/catalog-share/travel.png');
   await cat.click();assert.equal(await cards.count(),1);assert.deepEqual(await totals(),{All:'2',Care:'1',Travel:'1',Empty:'0','COD မရပစ္စည်းများ':'1'});assert.match(await cards.first().textContent(),/QA-P2-SKU/);
   await p.locator('#tlmSelectedCategoryShare [aria-label="Copy link Travel"]').click();assert.equal(await p.evaluate(()=>window.copyTest),origin+'/api/share?cat=Travel');
   await p.locator('#tlmSelectedCategoryShare [aria-label="Share Travel"]').click();assert.deepEqual(await p.evaluate(()=>window.shareTest.at(-1)),{title:'Travel',url:origin+'/api/share?cat=Travel'});
   await cards.first().locator('[aria-label^="Copy link"]').click();assert.equal(await p.evaluate(()=>window.copyTest),origin+'/api/share?product=P2');
   assert.equal(await p.locator('#productDetailModal').evaluate(el=>el.classList.contains('active')),false);
   await cards.first().locator('.shop-view').click();assert.equal(await p.locator('#detailSku').textContent(),'SKU: QA-P2-SKU');
   await p.locator('.shop-detail-share [aria-label^="Share "]').first().click();assert.equal(await p.evaluate(()=>window.shareTest.at(-1).url),origin+'/api/share?product=P2');
   const photoShare=p.locator('.shop-detail-share [aria-label^="Share image and link"]');await photoShare.click();
   await p.waitForFunction(()=>document.querySelector('.shop-detail-share [aria-label^="Share image and link"]')?.textContent.includes('ပို့မည်'));
   await photoShare.click();assert.deepEqual(await p.evaluate(()=>({url:window.shareTest.at(-1).url,name:window.shareTest.at(-1).files[0].name,type:window.shareTest.at(-1).files[0].type})),{url:origin+'/api/share?product=P2',name:'shop-photo.png',type:'image/png'});

   assert.ok(await p.locator('#detailChatBtn').isVisible());assert.ok(await p.locator('#detailAddToCartBtn').isVisible());
   await p.locator('#productDetailModal .modal-close').click();
   await p.goto(origin+'/api/share?product=QA-P1-SKU');await p.waitForURL(origin+'/#product=P1');await p.locator('#productDetailModal.active').waitFor();assert.equal(await p.locator('#detailSku').textContent(),'SKU: QA-P1-SKU');
   await p.goto(origin+'/api/share?cat=Travel');await p.waitForURL(origin+'/#cat=Travel');await p.waitForFunction(()=>document.querySelector('[data-category="Travel"]')?.getAttribute('aria-pressed')==='true');assert.equal(await p.locator('#productGrid .product-card').count(),1);
   assert.equal(await p.locator('.tlm-category-toggle').count(),0);assert.equal(await p.locator('#categoryContainer [data-category=All]').count(),1);assert.equal(await p.locator('#categoryContainer').evaluate(el=>getComputedStyle(el).overflowX),'auto');
   assert.equal(f.snapshot(),before);assert.equal(f.requests.some(r=>/\/(checkout|quote)$/.test(r.path)),false);assert.deepEqual(f.external,[]);assert.deepEqual(f.issues,[]);if(width===390){await p.locator('[data-category=All]').click();await p.screenshot({path:'../category-totals-mobile.png',fullPage:true});await cards.first().locator('.shop-view').click();await p.screenshot({path:'../catalog-share-detail.png',fullPage:true});}
  }finally{await p.close();}
 });
}finally{await browser.close();f.sql.close();}

}
