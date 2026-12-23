// Dedicated isolated QA only. One immutable event updates six config rows
// in a single D1 transaction; the price calculator guards the actual versions.
const scope='tolimoli-stock-test-20261222-dedicated-v1',snapshot='c'.repeat(64);
export const logisticsKeys=['shop_stock_config','shop_min_order_presets','shop_categories','shop_station_types','shop_delivery_stations','shop_delivery_config'];
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>object(x)&&Object.keys(x).length===k.length&&k.every(s=>Object.hasOwn(x,s));
const plain=(x,n=120)=>typeof x==='string'&&x.length<=n&&!/[<>&"'\\\u0000-\u001f]/u.test(x);
const label=(x,n=120)=>plain(x,n)&&!!x.trim()&&x===x.trim();
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/u.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
const array=(x,max)=>Array.isArray(x)&&x.length<=max;
const unique=(x,f)=>new Set(x.map(f)).size===x.length;
const norm=x=>x.normalize('NFC').trim().toLowerCase();
const rowKeys=['id','type','name','phone','address','township','destinations','duration','deliFee','deliNote'];
const fail=(status,code)=>({ok:false,status,code});
const seed={
 shop_stock_config:{minOrderAmount:0,stockOutMode:'hide',autoHideOutOfStock:true},
 shop_min_order_presets:{rows:[0,10000,20000,30000]},
 shop_categories:{rows:['တုန်စက်','မတု','ချောဆီ','ကျားတု','ကြီးရှည်ကျင့်ပြောင်း','စီလီကွန်အစွပ်','BDSM ပစ္စည်းများ','နောက်ပေါက်သုံးပစ္စည်း','ကြာဆေး','ကြီးဆေး','အမျိုးသမီးသုံးဖီးဆေး','သုတ်ထိန်းကွင်း']},
 shop_station_types:{rows:[{id:'bus',name:'TEST bus',prefix:'TEST',badgeBg:'#f59e0b',badgeColor:'#000'}]},
 shop_delivery_stations:{rows:[]}
};
export function validLogistics(p){
 if(!exact(p,logisticsKeys))return false;
 const s=p.shop_stock_config;
 if(!exact(s,['minOrderAmount','stockOutMode','autoHideOutOfStock'])||!amount(s.minOrderAmount)||!['hide','bottom','show'].includes(s.stockOutMode)||s.autoHideOutOfStock!==(s.stockOutMode==='hide'))return false;
 for(const k of logisticsKeys.slice(1,5))if(!exact(p[k],['rows']))return false;
 const presets=p.shop_min_order_presets.rows,cats=p.shop_categories.rows,types=p.shop_station_types.rows,stations=p.shop_delivery_stations.rows,delivery=p.shop_delivery_config;
 if(!array(presets,100)||!presets.includes(0)||presets.some(x=>!amount(x))||!unique(presets,x=>x))return false;
 if(!array(cats,300)||!cats.length||cats.some(x=>!label(x))||!unique(cats,norm))return false;
 if(!array(types,100)||!types.length||types.some(t=>!exact(t,['id','name','prefix','badgeBg','badgeColor'])||!id(t.id)||!label(t.name)||!label(t.prefix,40)||!/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/iu.test(t.badgeBg)||!/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/iu.test(t.badgeColor))||!unique(types,t=>t.id))return false;
 if(!array(stations,500)||stations.some(s=>!exact(s,rowKeys)||!id(s.id)||!types.some(t=>t.id===s.type)||!label(s.name,200)||!/^TEST\b/u.test(s.name)||s.phone!=='09000000000'||!plain(s.address,300)||!plain(s.township,200)||!plain(s.duration,100)||!amount(s.deliFee)||!plain(s.deliNote,200)||!array(s.destinations,50)||s.destinations.some(x=>!label(x,120))||!unique(s.destinations,norm))||!unique(stations,s=>s.id))return false;
 if(!exact(delivery,['companies'])||!array(delivery.companies,50)||!delivery.companies.length||
 delivery.companies.some(c=>!exact(c,['id','name','townDetails'])||!/^qa_[A-Za-z0-9_-]{1,90}$/u.test(c.id)||!label(c.name,120)||!/^QA\b|^TEST\b/u.test(c.name)||!array(c.townDetails,300)||!c.townDetails.length||c.townDetails.some(t=>!(exact(t,['name','fee','cod'])||exact(t,['name','fee','cod','duration']))||!label(t.name)||!amount(t.fee)||typeof t.cod!=='boolean'||(Object.hasOwn(t,'duration')&&!plain(t.duration,100)))||!unique(c.townDetails,t=>norm(t.name)))||!unique(delivery.companies,c=>c.id))return false;
 return true;
}
const gate=`EXISTS(SELECT 1 FROM bo_opening_receipt WHERE source_sha='${snapshot}') AND (SELECT count(*) FROM isolated_host_scope WHERE marker='${scope}')=1 AND (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-bounded-checkout-test-v1')=1`;
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_logistics_events(id TEXT PRIMARY KEY,uid TEXT NOT NULL,intent TEXT NOT NULL CHECK(json_valid(intent)),at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_logistics_apply AFTER INSERT ON bo_logistics_events BEGIN
 SELECT CASE WHEN NOT(${gate}) THEN RAISE(ABORT,'logistics_writer_closed') END;
 SELECT CASE WHEN (SELECT count(*) FROM json_each(NEW.intent,'$.guards'))<>6 OR (SELECT count(*) FROM bo_documents d JOIN json_each(NEW.intent,'$.guards') g ON d.kind='config' AND d.key=g.key AND d.version=g.value WHERE d.key IN ('${logisticsKeys.join("','")}'))<>6 THEN RAISE(ABORT,'logistics_version_changed') END;
 UPDATE bo_documents SET version=version+1,body=json_extract(NEW.intent,'$.policy.'||key) WHERE kind='config' AND key IN ('${logisticsKeys.join("','")}');
 END`,
 "CREATE TRIGGER IF NOT EXISTS bo_logistics_no_update BEFORE UPDATE ON bo_logistics_events BEGIN SELECT RAISE(ABORT,'immutable_logistics_event'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_logistics_no_delete BEFORE DELETE ON bo_logistics_events BEGIN SELECT RAISE(ABORT,'immutable_logistics_event'); END"
];
export async function ensureLogistics(db){
 const ready=await db.prepare('SELECT 1 ready WHERE '+gate).first();if(!ready)throw Error('logistics_test_scope_required');
 const present=await db.prepare("SELECT count(*) n FROM bo_documents WHERE kind='config' AND key IN ('"+logisticsKeys.join("','")+"')").first();
 const table=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_logistics_events'").first();
 if(present.n===6&&table)return;
 // Only seed missing synthetic defaults; fail closed when existing real/suspicious
 // settings fail validation. Never rewrite an existing key.
 await db.batch([...schema.map(q=>db.prepare(q)),...Object.entries(seed).map(([k,v])=>db.prepare("INSERT OR IGNORE INTO bo_documents(kind,key,version,body) SELECT 'config',?,0,? WHERE "+gate).bind(k,JSON.stringify(v)))]);
}
export async function logisticsView(db){
 await ensureLogistics(db);
 const r=await db.prepare("SELECT key,version,body FROM bo_documents WHERE kind='config' AND key IN ('"+logisticsKeys.join("','")+"') ORDER BY key").all();
 const policy=Object.fromEntries(r.results.map(d=>[d.key,JSON.parse(d.body)])),guards=Object.fromEntries(r.results.map(d=>[d.key,d.version]));
 if(!validLogistics(policy)||!exact(guards,logisticsKeys)||Object.values(guards).some(v=>!Number.isSafeInteger(v)||v<0))throw Error('logistics_policy_review_required');
 return {policy,guards};
}
const stable=x=>Array.isArray(x)?x.map(stable):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export async function logisticsCommand({db,actor,command:c,now}){
 if(actor?.role!=='owner')return fail(403,'owner_required');
 try{
  if(c.type==='logistics_view'&&exact(c,['type']))return {ok:true,status:200,...await logisticsView(db)};
  if(c.type!=='logistics_save'||!exact(c,['type','id','guards','policy'])||!id(c.id)||!c.id.startsWith('QA-')||!exact(c.guards,logisticsKeys)||Object.values(c.guards).some(v=>!Number.isSafeInteger(v)||v<0)||!validLogistics(c.policy))return fail(400,'invalid_logistics_policy');
  await logisticsView(db);
  const intent=JSON.stringify(stable({guards:c.guards,policy:c.policy}));if(intent.length>90000)return fail(400,'logistics_policy_too_large');
  const prior=async()=>db.prepare('SELECT uid,intent FROM bo_logistics_events WHERE id=?').bind(c.id).first();
  const same=r=>r?.uid===actor.uid&&r.intent===intent;
  const previous=await prior();if(previous)return same(previous)?{ok:true,status:200,id:c.id,replayed:true}:fail(409,'request_id_reused');
  let committed=false;try{committed=(await db.prepare('INSERT INTO bo_logistics_events VALUES(?,?,?,?)').bind(c.id,actor.uid,intent,now).run()).success===true;}catch{}
  const readback=await prior();if(readback&&!same(readback))return fail(409,'request_id_reused');
  if(!readback){const {guards}=await logisticsView(db);return fail(409,logisticsKeys.some(k=>guards[k]!==c.guards[k])?'logistics_version_changed':'logistics_save_unconfirmed');}
  return {ok:true,status:200,id:c.id,replayed:!committed};
 }catch{return fail(503,'logistics_test_unconfirmed');}
}
