import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {boundedQaWheel,WHEEL_SCOPE} from '../server/lucky-wheel-test-ledger.mjs';
const origin='https://tolimoli-business-rehearsal-20261223.pages.dev';
const makeActor=(role,binding)=>({scope:WHEEL_SCOPE,identityVerified:true,role,binding:binding.toString(16).padStart(64,'0')});
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE bo_scope(marker TEXT);INSERT INTO bo_scope VALUES ('tolimoli-business-rehearsal-v1');
 CREATE TABLE qa_init_progress(step INTEGER);INSERT INTO qa_init_progress VALUES(3);
 CREATE TABLE bo_release_gate(singleton INTEGER,phase TEXT,archive_verified INTEGER,writer_fence_verified INTEGER,source_sha TEXT);INSERT INTO bo_release_gate VALUES(1,'active',1,1,'fixture');
 CREATE TABLE bo_opening_receipt(singleton INTEGER,source_sha TEXT,counts TEXT);INSERT INTO bo_opening_receipt VALUES(1,'fixture','[1]');
 CREATE TABLE bo_opening_movements(id TEXT);INSERT INTO bo_opening_movements VALUES('fixture');
 CREATE TABLE qa_lucky_wheel_old_receipt(note TEXT);INSERT INTO qa_lucky_wheel_old_receipt VALUES('preserved');`);
 let time=Date.parse('2026-12-24T08:00:00Z'),byte=95,lost=false,intercept=null;
 function statement(q,args=[]){return {q,args,bind(...a){return statement(q,a);},first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>{if(intercept&&q.startsWith('INSERT INTO qa_campaign_wheel_grants')){const fn=intercept;intercept=null;fn();}sql.prepare(q).run(...args);if(lost&&q.startsWith('INSERT INTO qa_campaign_wheel_grants')){lost=false;throw Error('lost');}return {success:true};}};}
 const db={prepare:statement,batch:async xs=>{sql.exec('BEGIN');try{const results=[];for(const x of xs)results.push(await x.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const command=(actor,command,overrides={})=>boundedQaWheel({db,origin,mode:'qa-lucky-wheel-only',actor,command,now:time,randomByte:()=>byte,...overrides});
 const owner=(type,fields={})=>command(makeActor('owner',900),{type,...fields});
 const shopper=(id,type,fields={})=>command(makeActor('shopper',id),{type,...fields});
 return {sql,db,command,owner,shopper,clock:ms=>time+=ms,random:n=>byte=n,lost:()=>lost=true,intercept:fn=>intercept=fn};
}
async function start(f){assert.ok((await f.owner('migrate')).ok);assert.ok((await f.owner('owner_config',{expectedVersion:1})).ok);assert.ok((await f.owner('owner_toggle',{expectedVersion:2,enabled:true})).ok);}
test('additive migration, exact scope, default OFF and immutable campaign start',async()=>{const f=fixture();try{
 assert.equal((await f.command(makeActor('owner',900),{type:'migrate'},{origin:'https://www.tolimolimyanmar.com'})).status,403);
 assert.equal((await f.shopper(1,'migrate')).status,403);assert.ok((await f.owner('migrate')).ok);assert.equal((await f.owner('owner_status')).enabled,false);
 assert.equal((await f.owner('owner_toggle',{expectedVersion:1,enabled:true})).code,'qa_wheel_configure_first');
 assert.ok((await f.owner('owner_config',{expectedVersion:1})).ok);assert.ok((await f.owner('owner_toggle',{expectedVersion:2,enabled:true})).ok);
 const d=(await f.owner('owner_status')).startAt;assert.ok((await f.owner('owner_toggle',{expectedVersion:3,enabled:false})).ok);f.clock(86400000);assert.ok((await f.owner('owner_toggle',{expectedVersion:4,enabled:true})).ok);assert.equal((await f.owner('owner_status')).startAt,d);
 assert.equal(f.sql.prepare('SELECT note FROM qa_lucky_wheel_old_receipt').get().note,'preserved');
 }finally{f.sql.close();}});
test('replay and atomic reserve; 20 per day independent cap',async()=>{const f=fixture();try{await start(f);f.lost();const repeated=await Promise.all(Array.from({length:12},()=>f.shopper(1,'draw')));assert.ok(repeated.every(r=>r.ok));assert.equal(new Set(repeated.map(r=>r.grant.id)).size,1);
 const attempts=await Promise.all(Array.from({length:10},(_,i)=>f.shopper(i+2,'draw')));assert.equal(attempts.filter(r=>r.ok).length,2);assert.equal(f.sql.prepare('SELECT sum(reserved) n FROM qa_campaign_wheel_grants').get().n,4500);f.clock(86400000);f.random(0);
 const free=await Promise.all(Array.from({length:24},(_,i)=>f.shopper(i+1,'draw')));assert.equal(free.filter(r=>r.ok).length,20);assert.equal((await f.shopper(200,'draw')).code,'qa_wheel_demo_cap');
 }finally{f.sql.close();}});
test('budget ceiling 35000 over seven Myanmar calendar days, no restart',async()=>{const f=fixture();try{await start(f);
 for(let day=0;day<7;day++){for(const [id,random] of [[1,95],[2,95],[3,50],[4,95]]){f.random(random);assert.ok((await f.shopper(id,'draw')).ok);}assert.equal((await f.shopper(5,'draw')).code,'qa_wheel_demo_cap');if(day<6)f.clock(86400000);}
 assert.equal(f.sql.prepare('SELECT sum(reserved) n FROM qa_campaign_wheel_grants').get().n,35000);f.clock(86400000);assert.equal((await f.shopper(5,'draw')).code,'qa_wheel_ended');
 }finally{f.sql.close();}});
test('OFF while request in flight blocks new grant; valid issued simulated coupon can redeem once while OFF',async()=>{const f=fixture();try{await start(f);const {grant:g}=await f.shopper(1,'draw');
 f.intercept(()=>f.sql.exec("UPDATE qa_campaign_wheel_config SET enabled=0,version=version+1"));assert.equal((await f.shopper(2,'draw')).code,'qa_wheel_off');
 const payload={grantId:g.id,operationId:'QAWOP-'+'a'.repeat(32),subtotal:20000,deliveryFee:900,vip:false,otherCoupon:false};
 for(const patch of [{subtotal:19999},{vip:true},{otherCoupon:true}])assert.equal((await f.shopper(1,'redeem',{...payload,...patch})).code,'qa_wheel_redemption_rules');
 assert.equal((await f.shopper(2,'redeem',payload)).status,404);const r=await f.shopper(1,'redeem',payload);assert.ok(r.ok);assert.equal(r.receipt.appliedSimulated,900);assert.equal(r.receipt.financialEffect,false);assert.equal((await f.shopper(1,'redeem',payload)).replayed,true);
 assert.equal((await f.shopper(1,'redeem',{...payload,operationId:'QAWOP-'+'b'.repeat(32)})).code,'qa_wheel_demo_already_consumed');
 }finally{f.sql.close();}});
test('no reward, expiry after 7 days, scope freeze closes all actions',async()=>{const f=fixture();try{await start(f);f.random(0);let {grant:g}=await f.shopper(1,'draw');
 const request={grantId:g.id,operationId:'QAWOP-'+'b'.repeat(32),subtotal:20000,deliveryFee:1500,vip:false,otherCoupon:false};assert.equal((await f.shopper(1,'redeem',request)).code,'qa_wheel_no_reward');
 f.random(75);({grant:g}=await f.shopper(2,'draw'));assert.equal(g.simulatedValue,1000);f.clock(7*86400000);assert.equal((await f.shopper(2,'redeem',{...request,grantId:g.id})).code,'qa_wheel_expired');
 f.sql.exec("UPDATE bo_release_gate SET phase='frozen'");assert.equal((await f.shopper(1,'status')).code,'qa_wheel_rehearsal_not_ready');
 }finally{f.sql.close();}});
