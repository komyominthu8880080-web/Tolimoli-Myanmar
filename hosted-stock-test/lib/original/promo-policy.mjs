// Dedicated synthetic QA configuration. Coupon usage stays server-owned;
// deterministic inventory gifts commit through the same order/stock trigger.
const scope='tolimoli-stock-test-20261222-dedicated-v1',source='c'.repeat(64);
const gate=`EXISTS(SELECT 1 FROM bo_opening_receipt WHERE source_sha='${source}') AND (SELECT count(*) FROM isolated_host_scope WHERE marker='${scope}')=1 AND (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-bounded-checkout-test-v1')=1`;
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,k)=>obj(o)&&Object.keys(o).length===k.length&&k.every(s=>Object.hasOwn(o,s));
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/u.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const op=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,115}$/u.test(x);
const code=x=>typeof x==='string'&&/^QA[-_][A-Z0-9_-]{1,45}$/u.test(x);
const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=100000000;
const text=(x,max=120)=>typeof x==='string'&&x.length<=max&&!/[<>&"'\\\u0000-\u001f]/u.test(x);
const date=x=>x===''||typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/u.test(x)&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const no=(status,code)=>({ok:false,status,code});
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_promo_events(id TEXT PRIMARY KEY,uid TEXT NOT NULL,intent TEXT NOT NULL CHECK(json_valid(intent)),at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_coupon_config_apply AFTER INSERT ON bo_promo_events WHEN json_extract(NEW.intent,'$.type')='coupon_save' BEGIN
 SELECT CASE WHEN NOT(${gate}) THEN RAISE(ABORT,'promo_writer_closed') END;
 SELECT CASE WHEN COALESCE((SELECT version FROM bo_documents WHERE kind='coupon' AND key=json_extract(NEW.intent,'$.body.code')),-1)<>json_extract(NEW.intent,'$.expectedVersion') THEN RAISE(ABORT,'coupon_version_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_documents WHERE kind='coupon' AND key=json_extract(NEW.intent,'$.body.code') AND json_extract(NEW.intent,'$.body.limit')<>0 AND coalesce(json_extract(body,'$.used'),json_extract(body,'$.usedCount'),0)>json_extract(NEW.intent,'$.body.limit')) THEN RAISE(ABORT,'coupon_limit_below_used') END;
 INSERT INTO bo_documents(kind,key,version,body) VALUES('coupon',json_extract(NEW.intent,'$.body.code'),json_extract(NEW.intent,'$.expectedVersion')+1,json_set(json_extract(NEW.intent,'$.body'),'$.used',0))
 ON CONFLICT(kind,key) DO UPDATE SET version=bo_documents.version+1,body=json_set(excluded.body,'$.used',coalesce(json_extract(bo_documents.body,'$.used'),json_extract(bo_documents.body,'$.usedCount'),0));
 END`,
 `CREATE TRIGGER IF NOT EXISTS bo_foc_config_apply AFTER INSERT ON bo_promo_events WHEN json_extract(NEW.intent,'$.type')='gift_save' BEGIN
 SELECT CASE WHEN NOT(${gate}) THEN RAISE(ABORT,'promo_writer_closed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='config' AND key='foc_campaign_settings' AND version=json_extract(NEW.intent,'$.expectedVersion')) THEN RAISE(ABORT,'gift_version_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.intent,'$.body.gifts') g WHERE NOT EXISTS(SELECT 1 FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id AND coalesce(json_extract(d.body,'$.stockArchived'),0)=0 AND coalesce(json_extract(d.body,'$.isHidden'),0)=0 WHERE s.product_id=json_extract(g.value,'$.productId') AND s.variant_key=json_extract(g.value,'$.variant'))) THEN RAISE(ABORT,'gift_product_changed') END;
 UPDATE bo_documents SET version=version+1,body=json_extract(NEW.intent,'$.body') WHERE kind='config' AND key='foc_campaign_settings';
 END`,
 "CREATE TRIGGER IF NOT EXISTS bo_promo_event_no_update BEFORE UPDATE ON bo_promo_events BEGIN SELECT RAISE(ABORT,'immutable_promo_event'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_promo_event_no_delete BEFORE DELETE ON bo_promo_events BEGIN SELECT RAISE(ABORT,'immutable_promo_event'); END"
];
function validCoupon(b){return exact(b,['code','category','type','val','limit','expiry','paused','active'])&&code(b.code)&&['discount','deli'].includes(b.category)&&['fixed','percent'].includes(b.type)&&amount(b.val)&&b.val>0&&(b.type!=='percent'||b.val<=100)&&amount(b.limit)&&date(b.expiry)&&typeof b.paused==='boolean'&&typeof b.active==='boolean';}
function couponProjection(b){return {code:b.code,category:b.category,type:b.type,val:b.val,limit:b.limit,expiry:b.expiry??'',paused:b.paused===true,active:b.active!==false};}
function count(b){const n=b.used??b.usedCount??0;if(!amount(n)||b.used!==undefined&&b.usedCount!==undefined&&b.used!==b.usedCount)throw Error('coupon_usage_review');return n;}
function validGift(b){
 return exact(b,['enabled','mode','minSpend','tier2MinSpend','allowWithPromo','title','gifts'])&&typeof b.enabled==='boolean'&&['auto','choice'].includes(b.mode)&&amount(b.minSpend)&&amount(b.tier2MinSpend)&&(!b.tier2MinSpend||b.tier2MinSpend>b.minSpend)&&typeof b.allowWithPromo==='boolean'&&text(b.title,160)&&!!b.title.trim()&&Array.isArray(b.gifts)&&b.gifts.length<=50&&(!b.enabled||b.gifts.length>0)&&b.gifts.every(g=>exact(g,['id','type','productId','variant','tier'])&&op(g.id)&&g.type==='inventory'&&id(g.productId)&&text(g.variant,100)&&[1,2].includes(g.tier)&&(g.tier!==2||b.tier2MinSpend>0))&&new Set(b.gifts.map(g=>g.id)).size===b.gifts.length&&new Set(b.gifts.map(g=>JSON.stringify([g.productId,g.variant]))).size===b.gifts.length;
}
function giftProjection(b){
 const p={enabled:b.enabled,mode:b.mode,minSpend:b.minSpend,tier2MinSpend:b.tier2MinSpend??0,allowWithPromo:b.allowWithPromo===true,title:b.title??'TEST ONLY Gift',gifts:b.gifts??[]};
 if(!validGift(p))throw Error('gift_policy_review');return p;
}
async function ensure(db){if(!await db.prepare('SELECT 1 ready WHERE '+gate).first())throw Error('promo_scope_required');if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_promo_events'").first())await db.batch(schema.map(q=>db.prepare(q)));}
export async function couponEligibility({db,command:c,now}){
 if(!exact(c,['type','code'])||!code(c.code))return no(400,'coupon_not_available');
 try{if(!await db.prepare('SELECT 1 ready WHERE '+gate).first())return no(503,'promo_scope_required');
  const r=await db.prepare("SELECT body FROM bo_documents WHERE kind='coupon' AND key=?").bind(c.code).first();if(!r)return no(404,'coupon_not_available');
  const b=JSON.parse(r.body),p=couponProjection(b),used=count(b);
  if(!validCoupon(p)||p.code!==c.code||!p.active||p.paused||p.limit&&used>=p.limit||p.expiry&&p.expiry<new Date(now).toISOString().slice(0,10))return no(409,'coupon_not_available');
  return {ok:true,status:200,coupon:{code:p.code,category:p.category,type:p.type,val:p.val}};
 }catch{return no(503,'coupon_unconfirmed');}
}
export async function publicGiftPolicy(db){
 const r=await db.prepare("SELECT body FROM bo_documents WHERE kind='config' AND key='foc_campaign_settings'").first();const p=giftProjection(JSON.parse(r.body));return p;
}
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export async function promoPolicy({db,actor,command:c,now}){
 if(actor?.role!=='owner')return no(403,'owner_required');
 try{
  await ensure(db);
  if(c.type==='promo_policy_view'&&exact(c,['type'])){
   const r=await db.prepare("SELECT key,version,body FROM bo_documents WHERE kind='coupon' OR (kind='config' AND key='foc_campaign_settings') ORDER BY key LIMIT 1001").all();if(r.results.length>1000)return no(409,'promo_policy_review');
   const row=r.results.find(x=>x.key==='foc_campaign_settings'),coupons=r.results.filter(x=>x.key!=='foc_campaign_settings').map(x=>{const b=JSON.parse(x.body),p=couponProjection(b);if(!validCoupon(p)||p.code!==x.key)throw Error('coupon_policy_review');return {...p,used:count(b),version:x.version};});
   return {ok:true,status:200,coupons,gift:{version:row.version,body:giftProjection(JSON.parse(row.body))}};
  }
  const coupon=c.type==='coupon_save',gift=c.type==='gift_save';
  if(!coupon&&!gift||!exact(c,['type','id','expectedVersion','body'])||!op(c.id)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion< (coupon?-1:0)||!(coupon?validCoupon(c.body):validGift(c.body)))return no(400,'invalid_promo_policy');
  const intent=JSON.stringify(stable(c)),prior=()=>db.prepare('SELECT uid,intent FROM bo_promo_events WHERE id=?').bind(c.id).first(),same=x=>x?.uid===actor.uid&&x.intent===intent,old=await prior();
  if(old)return same(old)?{ok:true,status:200,id:c.id,replayed:true}:no(409,'request_id_reused');
  const row=await db.prepare('SELECT body,version FROM bo_documents WHERE kind=? AND key=?').bind(coupon?'coupon':'config',coupon?c.body.code:'foc_campaign_settings').first();
  if((row?.version??-1)!==c.expectedVersion)return no(409,'promo_version_changed');
  if(coupon&&row&&c.body.limit&&c.body.limit<count(JSON.parse(row.body)))return no(400,'coupon_limit_below_used');
  if(gift){for(const g of c.body.gifts){const s=await db.prepare("SELECT 1 available FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id AND coalesce(json_extract(d.body,'$.stockArchived'),0)=0 AND coalesce(json_extract(d.body,'$.isHidden'),0)=0 WHERE s.product_id=? AND s.variant_key=?").bind(g.productId,g.variant).first();if(!s)return no(400,'gift_product_unavailable');}}
  let committed=false;try{committed=(await db.prepare('INSERT INTO bo_promo_events VALUES(?,?,?,?)').bind(c.id,actor.uid,intent,now).run()).success===true;}catch{}
  const saved=await prior();if(!same(saved)){if(saved)return no(409,'request_id_reused');const current=await db.prepare('SELECT version FROM bo_documents WHERE kind=? AND key=?').bind(coupon?'coupon':'config',coupon?c.body.code:'foc_campaign_settings').first();return no(409,(current?.version??-1)!==c.expectedVersion?'promo_version_changed':'promo_save_unconfirmed');}
  return {ok:true,status:200,id:c.id,replayed:!committed};
 }catch{return no(503,'promo_policy_unconfirmed');}
}
