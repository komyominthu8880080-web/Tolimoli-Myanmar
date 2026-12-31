import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import schema from '../server/business/schema.mjs';
import {businessHttp,boundarySchema} from '../server/business/business-http.mjs';
import {publicPolicy,publicStationAddress} from '../server/business/storefront-read.mjs';
import {boundedAdmin} from '../server/business/bounded-admin.mjs';
import {BUSINESS_SCOPE as scope,BUSINESS_ORIGIN as origin} from '../server/business/release-gate.mjs';
import {mountDeliveryDirectory} from '../client/delivery-directory.mjs';
const now=1797984000000,owner='fixture-owner',sha='c'.repeat(64);
const actor={scope,identityVerified:true,role:'owner',uid:owner};
const station={id:'bus_public',type:'bus',name:'Public Bus',duration:'2 days',destinations:['Town-2'],address:'NEVER EXPOSE LEGACY ADDRESS',phone:'NEVER EXPOSE PHONE',deliNote:'NEVER EXPOSE NOTE',deliFee:1200,publicAddress:'BUS Public Road 1',publicAddressApproved:true};
const stationRecords={a:station,b:{id:'bus_private',type:'bus',name:'Private Bus Address',address:'NEVER EXPOSE ADDRESS 2',publicAddress:'UNAPPROVED BUS',publicAddressApproved:false,deliFee:0},c:{id:'deli_public',type:'royal',name:'Public Deli Office',address:'NEVER EXPOSE OFFICE',deliFee:1500,publicAddress:'BRANCH Public Road 2',publicAddressApproved:true},d:{id:'deli_private',type:'deli',name:'UNAPPROVED BRANCH NAME',address:'NEVER EXPOSE OFFICE 2',publicAddress:'UNAPPROVED ADDRESS',publicAddressApproved:false},e:{id:'bad_branch',type:'deli',name:'BAD BRANCH',publicAddress:'<script>bad</script>',publicAddressApproved:true}};
const companies=[27,137,114].map((n,i)=>({id:'carrier'+i,name:'Fixture Delivery '+i,townDetails:Array.from({length:n},(_,j)=>({name:'Town-'+i+'-'+j,fee:j+100,cod:true,address:'PRIVATE TOWN ADDRESS'})),internalAddress:'PRIVATE COMPANY ADDRESS',customerNotice:'PUBLIC CUSTOMER NOTICE'}));
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');for(const q of [...schema,...boundarySchema])sql.exec(q);
 sql.prepare('INSERT INTO bo_scope VALUES(?)').run(scope);
 const docs=[['product','P1',{id:'P1',sku:'S1',name:'Synthetic product',price:1000,colors:[]}],['config','shop_stock_config',{minOrderAmount:0}],['config','shop_delivery_config',{companies}],['config','shop_delivery_stations',stationRecords],['customer','customer1',{address:'NEVER EXPOSE CUSTOMER'}]];
 for(const [kind,key,body] of docs.filter(d=>d[0]!=='customer'))sql.prepare('INSERT INTO bo_documents VALUES(?,?,0,?)').run(kind,key,JSON.stringify(body));
 sql.prepare('INSERT INTO bo_stock VALUES(?,?,0,0)').run('P1','');
 sql.prepare('INSERT INTO bo_opening_stage VALUES(1,?,1,?)').run(sha,'[]');
 sql.prepare('INSERT INTO bo_opening_receipt VALUES(1,?,?,?,?,?)').run(sha,owner,now,JSON.stringify([{productId:'P1',variantKey:'',qty:0}]),'[]');
 sql.prepare('INSERT INTO bo_release_gate VALUES(1,?,?,?,?)').run('frozen',sha,1,1);
 sql.prepare('INSERT INTO bo_stock_opening_mode VALUES(1,?,?,?,?)').run('zero_pending',0,owner,now);
 sql.exec("UPDATE bo_release_gate SET phase='active'");
 const statement=(q,a=[])=>({first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}}},bind(...args){return statement(q,args)}});
 const db={prepare:statement,batch:async xs=>{sql.exec('BEGIN');try{const r=[];for(const x of xs)r.push({success:true,...await x.all()});sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:scope,FIREBASE_AUTH_PROJECT:'tolimoli-myanmar',BUSINESS_OWNER_UID:owner,FIREBASE_WEB_API_KEY:'A'.repeat(40),TLM_BUSINESS_DB:db,BUSINESS_UI_READY:'1'};
 const directory=async(body={})=>businessHttp({env,request:new Request(origin+'/api/business/delivery-info',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})},{clock:()=>now,transport:()=>{throw Error('no outbound transport')}});
 const publish=(command,who=actor)=>boundedAdmin({origin,mode:'production-candidate',db,actor:who,command,now});
 const stationDoc=()=>{const row=sql.prepare("SELECT body,version FROM bo_documents WHERE kind='config' AND key='shop_delivery_stations'").get();return {version:row.version,body:JSON.parse(row.body)}};
 const ledger=()=>JSON.stringify(['bo_stock','bo_orders','bo_receipts','bo_admin_movements'].map(t=>sql.prepare('SELECT * FROM '+t).all()));
 return {sql,env,db,directory,publish,stationDoc,ledger};
}
test('public endpoint preserves 278 fees; only opted-in business addresses and safe numeric station fee; no raw/private fields',async()=>{
 const f=fixture();try{const r=await f.directory(),body=await r.json();assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);assert.equal(body.companies.reduce((n,c)=>n+c.townDetails.length,0),278);assert.deepEqual(body.companies[0].townDetails[0],{name:'Town-0-0',fee:100,cod:true});
 assert.equal(body.stations.length,2);assert.equal(body.stations[0].publicAddress,'BUS Public Road 1');assert.equal(body.stations[0].fee,1200);assert.equal(body.stations[1].publicAddress,'');assert.equal(body.stations[1].fee,0);assert.equal(body.branches.length,1);assert.equal(body.branches[0].publicAddress,'BRANCH Public Road 2');assert.equal(body.branches[0].fee,1500);
 assert.doesNotMatch(JSON.stringify(body),/NEVER EXPOSE|UNAPPROVED|PRIVATE TOWN|PRIVATE COMPANY|<script>|BAD BRANCH/);
 assert.deepEqual(Object.keys(body).sort(),['branches','companies','ok','stations']);
 const policy=await publicPolicy(f.db);assert.equal(policy.stations.length,2);assert.equal('branches'in policy,false);assert.equal('publicAddress'in policy.stations[0],false);assert.equal('fee'in policy.stations[0],false);
 assert.equal((await f.directory({raw:true})).status,400);
 }finally{f.sql.close();}
});
test('strict address validation: explicit boolean, exact bounded address and no markup/control or URL/mail',()=>{
 for(const publicAddress of ['',' ','A'.repeat(301),'<svg>','a\nb','https://example.test/x','person@example.test'])assert.equal(publicStationAddress({publicAddress,publicAddressApproved:true}),'');
 assert.equal(publicStationAddress({publicAddress:'A Public Road',publicAddressApproved:'true'}),'');
 assert.equal(publicStationAddress({publicAddress:'မြို့နယ်၊ လမ်း ၁၂',publicAddressApproved:true}),'မြို့နယ်၊ လမ်း ၁၂');
});
test('owner-only, explicit, versioned publish/hide preserves other station fields and stock/order/receipt ledger',async()=>{
 const f=fixture();try{const old=f.ledger(),command={id:'OP-'+('a'.repeat(32)),type:'edit_delivery_public_address',stationKey:'d',expectedVersion:0,publicAddress:'New Public Branch road',publish:true};
 assert.equal((await f.publish(command,{...actor,role:'shopper'})).status,403);
 assert.equal((await f.publish({...command,publish:false})).ok,false);
 assert.equal((await f.publish({...command,publicAddress:'<b>unsafe</b>'})).ok,false);
 assert.equal((await f.publish({...command,expectedVersion:10})).ok,false);
 assert.equal(f.stationDoc().version,0);
 const approved=await f.publish(command);assert.equal(approved.ok,true,JSON.stringify(approved));assert.equal(approved.published,true);
 assert.equal((await f.publish(command)).replayed,true);
 assert.equal(f.stationDoc().version,1);assert.deepEqual(f.stationDoc().body.d,{...stationRecords.d,publicAddress:'New Public Branch road',publicAddressApproved:true});
 assert.equal((await (await f.directory()).json()).branches.some(t=>t.id==='deli_private'&&t.publicAddress==='New Public Branch road'),true);
 assert.equal((await f.publish({...command,id:'OP-'+'b'.repeat(32),expectedVersion:0})).ok,false);
 const hide=await f.publish({...command,id:'OP-'+'c'.repeat(32),expectedVersion:1,publicAddress:'',publish:false});assert.equal(hide.ok,true);assert.equal(f.stationDoc().version,2);
 assert.equal((await (await f.directory()).json()).branches.some(t=>t.id==='deli_private'),false);assert.equal(f.ledger(),old);
 }finally{f.sql.close();}
});
// Lightweight DOM model exercises the actual directory renderer with no browser/network/real data.
class Elem{
 constructor(tag,text){this.tagName=tag;this.children=[];this.attrs={};this.textContent=text??'';this.value='';}
 setAttribute(k,v){this.attrs[k]=v;}
 replaceChildren(){this.children=[];}
 append(e){this.children.push(e);}
 flatten(){return [this.textContent,...this.children.map(t=>t.flatten())].join(' ');}
}
const add=(root,tag,text,cls)=>{const n=new Elem(tag,text);n.className=cls;root.append(n);return n;};
test('directory menu renderer keeps fees, COD, accordions, search by published address and empty-state',async()=>{
 const f=fixture();try{const data=await (await f.directory()).json(),root=new Elem('div'),ui=mountDeliveryDirectory(root,data,{add,fmt:n=>n.toLocaleString('en-US')+' Ks'});
 assert.match(ui.count.textContent,/278.*1.*2/);assert.equal(ui.result.children.length,5);assert.equal(ui.result.children.every(x=>!x.open),true);assert.match(ui.result.flatten(),/100 Ks · COD/);assert.match(ui.result.flatten(),/BUS Public Road 1/);assert.match(ui.result.flatten(),/BRANCH Public Road 2/);assert.match(ui.result.flatten(),/လိပ်စာ မထည့်ရသေးပါ/);
 ui.input.value='branch public road';ui.input.oninput();assert.equal(ui.result.children.length,1);assert.equal(ui.result.children[0].open,true);assert.match(ui.result.flatten(),/Public Deli Office/);assert.doesNotMatch(ui.result.flatten(),/Public Bus/);
 ui.input.value='unapproved address';ui.input.oninput();assert.match(ui.result.flatten(),/မတွေ့ရှိပါ/);
 ui.input.value='town-0-0';ui.input.oninput();assert.match(ui.result.flatten(),/100 Ks · COD/);
 }finally{f.sql.close();}
});
test('new location module is exact static path and real runtime entry wires directory menu; owner explicit confirmation code',async()=>{
 const [m,r,a]=await Promise.all(['../functions/_middleware.js','../original/runtime.mjs','../original/admin-runtime.mjs'].map(p=>readFile(new URL(p,import.meta.url),'utf8')));
 assert.match(m,/"\/client\/delivery-directory\.mjs"/);assert.match(r,/mountDeliveryDirectory\(root,data,\{add,fmt\}\)/);assert.match(r,/shopMenuDeli/);assert.match(a,/verifiedStationPublicAddressConsent/);assert.match(a,/!consent\.checked/);assert.match(a,/type:'edit_delivery_public_address'/);assert.match(a,/window\.confirm\(message\)/);
});
