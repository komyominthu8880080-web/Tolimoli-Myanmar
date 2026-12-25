// Conservative per-UTC-day scan reservations. This limits only this optional
// feature, not total account usage. An operator must verify account headroom
// and issue an explicit date/limit; expired or absent approval fails closed.
// Reservations are never refunded (failed scans may have incurred reads).
export const GENERAL_SCAN_BUDGET_SCHEMA="CREATE TABLE bo_variant_general_budget(day TEXT PRIMARY KEY CHECK(length(day)=10 AND day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),reserved INTEGER NOT NULL CHECK(typeof(reserved)='integer' AND reserved BETWEEN 1 AND 12))";
export const utcDay=now=>Number.isSafeInteger(now)&&now>0&&now<=8640000000000000?new Date(now).toISOString().slice(0,10):'';
export function quotaGrant(env,now){
 const day=utcDay(now),raw=env.BUSINESS_VARIANT_GENERAL_DAILY_SCAN_LIMIT;
 if(!day||env.BUSINESS_VARIANT_GENERAL_BUDGET_DAY!==day||!(/^(?:[1-9]|1[0-2])$/).test(raw??''))return null;
 return Object.freeze({day,limit:Number(raw)});
}
export async function reserveGeneralScan(db,budget,units,now){
 if(!budget||budget.day!==utcDay(now)||!Number.isSafeInteger(budget.limit)||budget.limit<1||budget.limit>12||![1,3].includes(units)||units>budget.limit)return null;
 try{
  const r=await db.prepare("INSERT INTO bo_variant_general_budget(day,reserved) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET reserved=reserved+excluded.reserved WHERE reserved+excluded.reserved<=? RETURNING reserved").bind(budget.day,units,budget.limit).first();
  return Number.isSafeInteger(r?.reserved)&&r.reserved>=units&&r.reserved<=budget.limit?{reserved:r.reserved,remaining:budget.limit-r.reserved}:null;
 }catch{return null}
}
