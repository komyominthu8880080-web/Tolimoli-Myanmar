// Dedicated QA only: exact-phone owner notes and authoritative member points.
// Notes never grant checkout/payment privileges and no external contact occurs.
const scope='tolimoli-stock-test-20261222-dedicated-v1',snapshot='c'.repeat(64);
const gate=`EXISTS(SELECT 1 FROM bo_opening_receipt WHERE source_sha='${snapshot}') AND (SELECT count(*) FROM isolated_host_scope WHERE marker='${scope}')=1 AND (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-bounded-checkout-test-v1')=1`;
const phone=x=>typeof x==='string'&&/^09[0-9]{7,10}$/u.test(x);
const id=x=>typeof x==='string'&&/^QA-[A-Za-z0-9_-]{1,115}$/u.test(x);
const memberKey=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/u.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(s=>Object.hasOwn(o,s));
const text=(x,max)=>typeof x==='string'&&x.length<=max&&!/[<>&"'\\\u0000-\u001f]/u.test(x)&&(x===''||/^TEST\b/u.test(x));
const balance=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
const no=(status,code)=>({ok:false,status,code});
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_customer_notes(phone TEXT PRIMARY KEY,version INTEGER NOT NULL CHECK(version>=0),note TEXT NOT NULL,is_risk INTEGER NOT NULL CHECK(is_risk IN(0,1)),at_ms INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS bo_customer_events(id TEXT PRIMARY KEY,uid TEXT NOT NULL,intent TEXT NOT NULL CHECK(json_valid(intent)),at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_customer_note_apply AFTER INSERT ON bo_customer_events WHEN json_extract(NEW.intent,'$.type')='customer_note_save' BEGIN
 SELECT CASE WHEN NOT(${gate}) THEN RAISE(ABORT,'customer_writer_closed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_orders WHERE json_extract(body,'$.phone')=json_extract(NEW.intent,'$.phone')) AND NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='member' AND json_extract(body,'$.phone')=json_extract(NEW.intent,'$.phone')) THEN RAISE(ABORT,'customer_not_found') END;
 SELECT CASE WHEN COALESCE((SELECT version FROM bo_customer_notes WHERE phone=json_extract(NEW.intent,'$.phone')),-1)<>json_extract(NEW.intent,'$.expectedVersion') THEN RAISE(ABORT,'note_version_changed') END;
 INSERT INTO bo_customer_notes(phone,version,note,is_risk,at_ms) VALUES(json_extract(NEW.intent,'$.phone'),json_extract(NEW.intent,'$.expectedVersion')+1,json_extract(NEW.intent,'$.note'),json_extract(NEW.intent,'$.isRisk'),NEW.at_ms) ON CONFLICT(phone) DO UPDATE SET version=excluded.version,note=excluded.note,is_risk=excluded.is_risk,at_ms=excluded.at_ms;
 END`,
 `CREATE TRIGGER IF NOT EXISTS bo_customer_points_apply AFTER INSERT ON bo_customer_events WHEN json_extract(NEW.intent,'$.type')='customer_points_adjust' BEGIN
 SELECT CASE WHEN NOT(${gate}) THEN RAISE(ABORT,'customer_writer_closed') END;
 SELECT CASE WHEN (SELECT count(*) FROM bo_documents WHERE kind='member' AND json_extract(body,'$.phone')=json_extract(NEW.intent,'$.phone'))<>1 OR NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='member' AND key=json_extract(NEW.intent,'$.memberCode') AND version=json_extract(NEW.intent,'$.expectedVersion') AND json_extract(body,'$.phone')=json_extract(NEW.intent,'$.phone') AND json_type(body,'$.points')='integer' AND json_extract(body,'$.points')=json_extract(NEW.intent,'$.before') AND json_extract(NEW.intent,'$.after')=json_extract(body,'$.points')+json_extract(NEW.intent,'$.delta') AND json_extract(NEW.intent,'$.after') BETWEEN 0 AND 1000000000) THEN RAISE(ABORT,'points_version_changed') END;
 UPDATE bo_documents SET version=version+1,body=json_set(body,'$.points',json_extract(NEW.intent,'$.after')) WHERE kind='member' AND key=json_extract(NEW.intent,'$.memberCode');
 END`,
 "CREATE TRIGGER IF NOT EXISTS bo_customer_events_no_update BEFORE UPDATE ON bo_customer_events BEGIN SELECT RAISE(ABORT,'immutable_customer_event'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_customer_events_no_delete BEFORE DELETE ON bo_customer_events BEGIN SELECT RAISE(ABORT,'immutable_customer_event'); END"
];
async function ensure(db){
 if(!await db.prepare('SELECT 1 ready WHERE '+gate).first())throw Error('customer_test_scope_required');
 if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_customer_events'").first())await db.batch(schema.map(q=>db.prepare(q)));
}
async function view(db,p){
 const [m,n,o]=await db.batch([
 db.prepare("SELECT key,version,body FROM bo_documents WHERE kind='member' AND json_extract(body,'$.phone')=? ORDER BY key LIMIT 2").bind(p),
 db.prepare('SELECT version,note,is_risk,at_ms FROM bo_customer_notes WHERE phone=?').bind(p),
 db.prepare("SELECT 1 known FROM bo_orders WHERE json_extract(body,'$.phone')=? LIMIT 1").bind(p)]);
 if(!m.results.length&&!o.results.length)return null;
 const member=m.results.length===1?m.results[0]:null,body=member?JSON.parse(member.body):null,note=n.results[0]??null;
 if(note&&!text(note.note,1000))throw Error('notes_review_required');
 return {phone:p,member:member&&balance(body.points)?{code:member.key,version:member.version,points:body.points}:null,memberReview:m.results.length>1||!!member&&!balance(body.points),note:note?{version:note.version,note:note.note,isRisk:note.is_risk===1,at_ms:note.at_ms}:{version:-1,note:'',isRisk:false}};
}
async function list(db){
 // One owner-only snapshot. Do not reveal unrelated customer names, orders,
 // addresses or Wallets to this view; exact phones only.
 const r=await db.prepare("WITH p(phone) AS (SELECT json_extract(body,'$.phone') FROM bo_orders UNION SELECT json_extract(body,'$.phone') FROM bo_documents WHERE kind='member'), m AS (SELECT json_extract(body,'$.phone') phone,count(*) n,MIN(key) code,MIN(version) version,MIN(json_extract(body,'$.points')) points FROM bo_documents WHERE kind='member' GROUP BY phone) SELECT p.phone,m.n,m.code,m.version AS member_version,m.points,c.version AS note_version,c.note,c.is_risk,c.at_ms FROM p LEFT JOIN m ON p.phone=m.phone LEFT JOIN bo_customer_notes c ON p.phone=c.phone ORDER BY p.phone LIMIT 10001").all();
 if(r.results.length>10000)throw Error('customer_page_limit');
 return r.results.filter(x=>phone(x.phone)).map(x=>{if(x.note!==null&&!text(x.note,1000))throw Error('notes_review_required');return {phone:x.phone,member:x.n===1&&balance(x.points)?{code:x.code,version:x.member_version,points:x.points}:null,memberReview:x.n>1||x.n===1&&!balance(x.points),note:{version:x.note_version??-1,note:x.note??'',isRisk:x.is_risk===1,at_ms:x.at_ms??null}};});
}
const canonical=x=>JSON.stringify(Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))));
export async function customerRecords({db,actor,command:c,now}){
 if(actor?.role!=='owner')return no(403,'owner_required');
 try{
  await ensure(db);
  if(c.type==='customer_records'&&exact(c,['type']))return {ok:true,status:200,rows:await list(db)};
  if(c.type==='customer_record_view'&&exact(c,['type','phone'])&&phone(c.phone)){const row=await view(db,c.phone);return row?{ok:true,status:200,row}:no(404,'customer_not_found');}
  const note=c.type==='customer_note_save',points=c.type==='customer_points_adjust';
  if(!note&&!points||!id(c.id)||!phone(c.phone)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion< -1)return no(400,'invalid_customer_command');
  if(note&&(!exact(c,['type','id','phone','expectedVersion','note','isRisk'])||!text(c.note,1000)||typeof c.isRisk!=='boolean'))return no(400,'invalid_customer_command');
  if(points&&(!exact(c,['type','id','phone','memberCode','expectedVersion','before','after','delta','reason'])||!memberKey(c.memberCode)||c.expectedVersion<0||!balance(c.before)||!balance(c.after)||!Number.isSafeInteger(c.delta)||!c.delta||Math.abs(c.delta)>1000000||c.before+c.delta!==c.after||!text(c.reason,250)||!c.reason))return no(400,'invalid_customer_command');
  const intent=canonical(c),prior=()=>db.prepare('SELECT uid,intent FROM bo_customer_events WHERE id=?').bind(c.id).first(),same=x=>x?.uid===actor.uid&&x.intent===intent;
  const old=await prior();if(old)return same(old)?{ok:true,status:200,id:c.id,replayed:true}:no(409,'request_id_reused');
  const r=await view(db,c.phone);if(!r)return no(404,'customer_not_found');
  if(note&&r.note.version!==c.expectedVersion||points&&(!r.member||r.member.code!==c.memberCode||r.member.version!==c.expectedVersion||r.member.points!==c.before))return no(409,'customer_version_changed');
  let committed=false;try{committed=(await db.prepare('INSERT INTO bo_customer_events VALUES(?,?,?,?)').bind(c.id,actor.uid,intent,now).run()).success===true;}catch{}
  const saved=await prior();if(!same(saved)){if(saved)return no(409,'request_id_reused');const current=await view(db,c.phone);return no(409,note&&current?.note.version!==c.expectedVersion||points&&current?.member?.version!==c.expectedVersion?'customer_version_changed':'customer_save_unconfirmed');}
  return {ok:true,status:200,id:c.id,replayed:!committed};
 }catch{return no(503,'customer_record_test_unconfirmed');}
}
