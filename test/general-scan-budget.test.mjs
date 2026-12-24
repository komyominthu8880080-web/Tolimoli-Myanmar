import test from 'node:test';import assert from 'node:assert/strict';import{DatabaseSync}from 'node:sqlite';
import {GENERAL_SCAN_BUDGET_SCHEMA,quotaGrant,reserveGeneralScan,utcDay} from '../server/business/general-scan-budget.mjs';
const now=Date.parse('2026-12-24T14:00:00Z');
test('feature quota fails closed, expires at UTC midnight and does not authorize a paid plan',async()=>{
 const db={prepare(){throw Error('keep closed')}};
 assert.equal(quotaGrant({},now),null);
 assert.equal(quotaGrant({BUSINESS_VARIANT_GENERAL_BUDGET_DAY:'2026-12-24',BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'13'},now),null);
 assert.equal(quotaGrant({BUSINESS_VARIANT_GENERAL_BUDGET_DAY:'2026-12-25',BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'12'},now),null);
 assert.equal(await reserveGeneralScan(db,null,1,now),null);
 const g=quotaGrant({BUSINESS_VARIANT_GENERAL_BUDGET_DAY:'2026-12-24',BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT:'4'},now);
 assert.deepEqual(g,{day:'2026-12-24',limit:4});assert.equal(await reserveGeneralScan(db,g,1,now),null);
 assert.equal(await reserveGeneralScan(db,g,1,Date.parse('2026-12-25T00:00:00Z')),null);
 assert.equal(utcDay(Infinity),'');
});
test('atomic quota reservations count failed or replayed attempts and concurrent calls cannot exceed the cap',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec(GENERAL_SCAN_BUDGET_SCHEMA);
 const db={prepare:q=>({bind:(...p)=>({first:async()=>sql.prepare(q).get(...p)??null})})};
 const b={day:utcDay(now),limit:8};assert.deepEqual(await reserveGeneralScan(db,b,3,now),{reserved:3,remaining:5});
 const res=await Promise.all(Array.from({length:12},()=>reserveGeneralScan(db,b,1,now)));
 assert.equal(res.filter(Boolean).length,5);
 assert.equal(sql.prepare('SELECT reserved FROM bo_variant_general_budget').get().reserved,8);
 assert.equal(await reserveGeneralScan(db,b,3,now),null);
 assert.equal(await reserveGeneralScan(db,{...b,limit:5},1,now),null);
 const tomorrow=now+86400000;
 assert.deepEqual(await reserveGeneralScan(db,{day:utcDay(tomorrow),limit:4},3,tomorrow),{reserved:3,remaining:1});
 assert.equal(sql.prepare('SELECT count(*) AS n FROM bo_variant_general_budget').get().n,2);
 sql.close();
});
