// Fixed synthetic rehearsal on the existing REHEARSAL D1 binding only. Every
// SQL identifier is namespaced; no existing tables or actual orders touched.
// Exact reviewed installer source copied byte-for-byte. No caller-supplied SQL.
import {orderPresentationInstallStatus,installOrderPresentation,orderPresentationInstallDigest,orderPresentationSchemaDigest} from './production-source/order-presentation-install.mjs';
import {orderPresentationSchemaReady,readOrderPresentation,orderPresentationSchema} from './production-source/order-presentation.mjs';
import {BUSINESS_SCOPE} from './production-source/release-gate.mjs';
export const PREFIX='qa_ow_20261231_';
const map=s=>s.replace(/\bbo_/g,PREFIX+'bo_'), unmap=s=>s.replaceAll(PREFIX+'bo_','bo_');
const fail=(condition,name)=>{if(!condition)throw Error(name);};
const OWNER='synthetic-owner-order-workflow',SHA='a'.repeat(64),NOW=Date.parse('2026-12-31T05:00:00Z'),ID1='ORD-20261231-1234567890abcdef',ID2='ORD-20261231-1234567890abcdee',HIST='ORD-20261231-0001';
const base=[
 ['CREATE TABLE bo_scope(marker TEXT PRIMARY KEY)',[]],
 ['CREATE TABLE bo_release_gate(singleton INTEGER PRIMARY KEY,phase TEXT,source_sha TEXT,archive_verified INTEGER,writer_fence_verified INTEGER)',[]],
 ['CREATE TABLE bo_opening_receipt(singleton INTEGER PRIMARY KEY,source_sha TEXT,counts TEXT)',[]],
 ['CREATE TABLE bo_opening_movements(product_id TEXT,variant_key TEXT,opening_qty INTEGER)',[]],
 ['CREATE TABLE bo_stock_opening_mode(singleton INTEGER PRIMARY KEY,owner_uid TEXT,checkout_enabled INTEGER)',[]],
 ['CREATE TABLE bo_orders(id TEXT PRIMARY KEY,body TEXT,historical INTEGER)',[]],
 ['CREATE TABLE bo_receipts(id TEXT PRIMARY KEY,at_ms INTEGER,uid TEXT,order_json TEXT)',[]],
 ['CREATE TABLE bo_order_state(id TEXT PRIMARY KEY,status TEXT)',[]],
 ['CREATE TABLE bo_admin_receipts(id TEXT PRIMARY KEY,uid TEXT,intent TEXT,plan TEXT,result TEXT)',[]],
 ['CREATE TABLE bo_stock(product_id TEXT,qty INTEGER)',[]],
 ['CREATE TABLE bo_finance(id TEXT,total INTEGER)',[]],
 ['INSERT INTO bo_scope VALUES(?)',[BUSINESS_SCOPE]],
 ['INSERT INTO bo_release_gate VALUES(1,?, ?,1,1)',['active',SHA]],
 ['INSERT INTO bo_opening_receipt VALUES(1,?,?)',[SHA,JSON.stringify([{productId:'QA',variantKey:'',qty:9}])]],
 ['INSERT INTO bo_opening_movements VALUES(?,?,?)',['QA','',9]],
 ['INSERT INTO bo_stock_opening_mode VALUES(1,?,1)',[OWNER]],
 ['INSERT INTO bo_orders VALUES(?,?,1)',[HIST,'{"synthetic":true}']],
 ...[ID1,ID2].flatMap((id,i)=>[
 ['INSERT INTO bo_orders VALUES(?,?,0)',[id,'{"synthetic":true}']],
 ['INSERT INTO bo_receipts VALUES(?,?,?,?)',[id,NOW+i,'synthetic-shopper','{"synthetic":true}']],
 ['INSERT INTO bo_order_state VALUES(?,?)',[id,'pending']],
 ['INSERT INTO bo_finance VALUES(?,?)',[id,12000]]
 ]),
 ['INSERT INTO bo_stock VALUES(?,?)',['QA',7]]
];
const tables=base.filter(([q])=>q.startsWith('CREATE TABLE ')).map(([q])=>q.split('(')[0].split(' ').at(-1));
const rows=r=>({...r,results:(r.results??[]).map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'&&['name','sql'].includes(k)?unmap(v):v])))});
function wrap(raw,{fault=false,lost=false}={}){
 let calls=0,committed=false;
 const prepared=(q,a)=>a.length?raw.prepare(map(q)).bind(...a.map(x=>typeof x==='string'&&(x.startsWith('bo_')||/^CREATE (?:TABLE|TRIGGER) bo_/.test(x))?map(x):x)):raw.prepare(map(q));
 const stmt=(q,a=[])=>({raw:prepared(q,a),bind:(...next)=>stmt(q,next),
 async all(){try{return rows(await this.raw.all())}catch(e){throw Error(unmap(String(e?.message??e)))}},
 async first(){return (await this.all()).results[0]??null},
 async run(){return this.raw.run()}
 });
 const db={prepare:q=>stmt(q),async batch(statements){
   calls++;const xs=statements.map(x=>x.raw);
   if(fault)xs.splice(4,0,raw.prepare('INSERT INTO '+PREFIX+'bo_order_presentation_install_fence_v1 VALUES(0)'));
   const result=await raw.batch(xs);committed=true;if(lost)throw Error('QA simulated lost response');
   return result.map(rows);
 }};
 return {db,calls:()=>calls,committed:()=>committed};
}
const countNamespace=async raw=>(await raw.prepare("SELECT count(*) n FROM sqlite_master WHERE substr(name,1,?)=?").bind(PREFIX.length,PREFIX).first()).n;
const snapshot=async(db)=>JSON.stringify(await Promise.all(tables.filter(x=>x!=='bo_admin_receipts').map(async name=>[name,(await db.prepare('SELECT * FROM '+name+' ORDER BY 1').all()).results])));
async function input(db,expected=2){
 const actor={uid:OWNER,scope:BUSINESS_SCOPE,role:'owner',identityVerified:true};
 const p={ownerUid:OWNER,sourceSha:SHA,reviewedCommit:'3cfa94df5d2a0b91a1da4af03d07748baf111a4e',backupSha:'b'.repeat(64),bookmarkSha:'d'.repeat(64),day:'2026-12-31',schemaSha:await orderPresentationSchemaDigest(),expectedReceipts:expected};
 const approvalDigest=await orderPresentationInstallDigest(p),env={APP_ENV:'production',BUSINESS_RELEASE_SCOPE:BUSINESS_SCOPE,BUSINESS_OWNER_UID:OWNER,BUSINESS_UI_READY:'1',BUSINESS_TELEGRAM_MODE:JSON.stringify({mode:'existing-live-bots-order-auto',orderPresentationInstallPolicy:{installPacket:p,installDigest:approvalDigest}})};
 return {db,actor,env,now:NOW,command:{type:'order_presentation_install',approvalDigest,confirmInstall:true}};
}
export async function runSuite(raw){
 fail(await countNamespace(raw)===0,'qa_namespace_conflict');
 const {db}=wrap(raw);await raw.batch(base.map(([q,a])=>a.length?raw.prepare(map(q)).bind(...a):raw.prepare(map(q))));
 const before=await snapshot(db),checks=[];
 const test=(v,n)=>{fail(v,n);checks.push(n);};
 const x=await input(db),st=await orderPresentationInstallStatus({...x,command:{type:'order_presentation_install_status'}});
 test(st.ok&&st.expectedReceipts===2,'confirmed_synthetic_count');
 const wrong=await input(db,1);
 test((await orderPresentationInstallStatus({...wrong,command:{type:'order_presentation_install_status'}})).status===409,'count_mismatch_refused');
 test((await installOrderPresentation({...x,actor:{...x.actor,role:'shopper'}})).status===403,'non_owner_refused');
 const f=wrap(raw,{fault:true}),failed=await installOrderPresentation({...x,db:f.db});
 test(!failed.ok&&f.calls()===1&&!f.committed()&&!await orderPresentationSchemaReady(db)&&await snapshot(db)===before,'actual_D1_batch_rollback');
 const l=wrap(raw,{lost:true}),done=await installOrderPresentation({...x,db:l.db});
 test(done.ok&&done.aliases===2&&done.missing===0&&l.calls()===1&&l.committed(),'exact_install_lost_response_recovered');
 test(await orderPresentationSchemaReady(db),'exact_ten_schema_objects');
 const p1=await readOrderPresentation(db,ID1),p2=await readOrderPresentation(db,ID2);
 test(p1.displayId==='ORD-20261231-0002'&&p2.displayId==='ORD-20261231-0003','unique_aliases_preserve_historical');
 const rep=wrap(raw),repeated=await installOrderPresentation({...x,db:rep.db});
 test(repeated.ok&&repeated.alreadyInstalled&&rep.calls()===0,'repeat_no_new_batch');
 const intent={type:'edit_order_tracking',confirm:true,orderId:ID1,expectedTrackingVersion:0,trackingNumber:'QA-TRACK-1'},plan={stock:[],docs:[],orders:[],create:[],guards:[],variantAdd:[],tracking:{orderId:ID1,expectedVersion:0,trackingNumber:'QA-TRACK-1'}};
 await db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?)').bind('QA-OP-1',OWNER,JSON.stringify(intent),JSON.stringify(plan),'{}').run();
 const tr=await readOrderPresentation(db,ID1);test(tr.trackingNumber==='QA-TRACK-1'&&tr.trackingVersion===1,'tracking_guard_and_version');
 let refused=false;try{await db.prepare('INSERT INTO bo_admin_receipts VALUES(?,?,?,?,?)').bind('QA-OP-2',OWNER,JSON.stringify(intent),JSON.stringify(plan),'{}').run();}catch{refused=true;}test(refused,'stale_tracking_refused');
 test(await snapshot(db)===before,'core_synthetic_data_preserved');
 // On a verified complete rehearsal, remove only exact namespaced fixture
 // objects, in dependency order. Unknown namespace at entry is always refused.
 const cleanup=['bo_order_tracking_v1','bo_order_public_id_v1',...tables.slice().reverse()];
 // Explicitly drop command triggers attached to bo_admin_receipts first.
 const triggers=orderPresentationSchema.map(q=>/^CREATE TRIGGER (\w+)/.exec(q)?.[1]).filter(Boolean);
 await raw.batch([...triggers.map(name=>raw.prepare('DROP TRIGGER '+map(name))),...cleanup.map(name=>raw.prepare('DROP TABLE '+map(name)))]);
 test(await countNamespace(raw)===0,'isolated_fixture_cleanup');
 return {ok:true,testOnly:true,checks,passed:checks.length,schemaDigest:await orderPresentationSchemaDigest(),sourceCommit:'3cfa94df5d2a0b91a1da4af03d07748baf111a4e'};
}
