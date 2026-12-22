// Dedicated QA article/news/quick replies only. No production writer,
// external upload, network fetch, private chat/user data, or hard delete.
import {scoped} from './guest-test-entry.mjs';
const no=(status,code)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store'}});
const yes=body=>Response.json({ok:true,...body},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const exact=(c,ks)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===ks.length&&ks.every(k=>Object.hasOwn(c,k));
const key=s=>typeof s==='string'&&/^QA-[A-Za-z0-9_-]{1,115}$/u.test(s);
const text=(s,max)=>typeof s==='string'&&s.length<=max&&!/[<>&"'\\\u0000-\u001f]/u.test(s);
const safeRich=s=>typeof s==='string'&&s.length<=20000&&!/[\\\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(s)&&!/[<>]/u.test(s.replace(/<\/?(?:p|b|strong|i|em|ul|ol|li|h2|h3|blockquote)>|<br\s*\/?>/giu,''));
const image=s=>s===''||s==='/original/logo.webp';
const kinds=new Set(['article','news','quick_reply']);
function validate(kind,c){
 if(kind==='article')return exact(c,['title','type','category','relatedProduct','coverImage','directVideo','summary','content','socialLinks','isPinned'])&&text(c.title,160)&&!!c.title.trim()&&text(c.type,80)&&text(c.category,80)&&text(c.relatedProduct,120)&&image(c.coverImage)&&c.directVideo===''&&text(c.summary,500)&&safeRich(c.content)&&Array.isArray(c.socialLinks)&&c.socialLinks.length===0&&typeof c.isPinned==='boolean';
 if(kind==='news')return exact(c,['title','desc','image','link'])&&text(c.title,160)&&!!c.title.trim()&&text(c.desc,500)&&image(c.image)&&c.link==='';
 return kind==='quick_reply'&&exact(c,['title','text'])&&text(c.title,120)&&!!c.title.trim()&&typeof c.text==='string'&&c.text.length<=2000&&!/[<>\u0000]/u.test(c.text);
}
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_content_items(kind TEXT NOT NULL CHECK(kind IN('article','news','quick_reply')),id TEXT NOT NULL,version INTEGER NOT NULL CHECK(version>=0),status TEXT NOT NULL CHECK(status IN('draft','published','archived')),body TEXT NOT NULL CHECK(json_valid(body)),PRIMARY KEY(kind,id))",
 "CREATE TABLE IF NOT EXISTS bo_content_events(id TEXT PRIMARY KEY,uid TEXT NOT NULL,kind TEXT NOT NULL,item_id TEXT NOT NULL,expected_version INTEGER NOT NULL,status TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_content_apply AFTER INSERT ON bo_content_events BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_write_gate) THEN RAISE(ABORT,'content_writer_closed') END;
 SELECT CASE WHEN NEW.expected_version=-1 AND EXISTS(SELECT 1 FROM bo_content_items WHERE kind=NEW.kind AND id=NEW.item_id) OR NEW.expected_version>=0 AND NOT EXISTS(SELECT 1 FROM bo_content_items WHERE kind=NEW.kind AND id=NEW.item_id AND version=NEW.expected_version AND status<>'archived') THEN RAISE(ABORT,'content_version_changed') END;
 INSERT INTO bo_content_items(kind,id,version,status,body) VALUES(NEW.kind,NEW.item_id,NEW.expected_version+1,NEW.status,NEW.body) ON CONFLICT(kind,id) DO UPDATE SET version=excluded.version,status=excluded.status,body=excluded.body; END`,
 "CREATE TRIGGER IF NOT EXISTS bo_content_no_update BEFORE UPDATE ON bo_content_events BEGIN SELECT RAISE(ABORT,'immutable_content_event'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_content_no_delete BEFORE DELETE ON bo_content_events BEGIN SELECT RAISE(ABORT,'immutable_content_event'); END"
];
export async function hostedContent({request,env,db,actor=null,now}){
 try{
  if(!await scoped({request,env,db})||request.headers.get('content-type')!=='application/json'||!await db.prepare('SELECT ready FROM bo_release_write_gate').first())return no(503,'content_test_scope_required');
  const path=new URL(request.url).pathname,owner=path==='/api/content-admin'&&actor?.role==='owner';
  if(path==='/api/content-admin'&&!owner)return no(403,'content_owner_required');
  const reader=request.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let txt='',size=0;if(!reader)return no(400,'content_request_invalid');
  for(;;){const v=await reader.read();if(v.done)break;size+=v.value.byteLength;if(size>64000){await reader.cancel();return no(413,'content_request_limit');}txt+=decoder.decode(v.value,{stream:true});}txt+=decoder.decode();
  const c=JSON.parse(txt);if(!kinds.has(c?.kind))return no(400,'content_request_invalid');
  if(!owner&&c.kind==='quick_reply')return no(403,'content_owner_required');
  if(owner)await db.batch(schema.map(q=>db.prepare(q)));
  if(c.type==='list'){
   if(!exact(c,['type','kind','after','limit'])||typeof c.after!=='string'||c.after!==''&&!key(c.after)||!Number.isInteger(c.limit)||c.limit<1||c.limit>100)return no(400,'content_request_invalid');
   const table=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_content_items'").first();
   if(!table)return yes({rows:[],next:null});
   const q=owner?"SELECT id,version,status,body FROM bo_content_items WHERE kind=? AND id>? ORDER BY id LIMIT ?":"SELECT id,version,status,body FROM bo_content_items WHERE kind=? AND id>? AND status='published' ORDER BY id LIMIT ?";
   const list=(await db.prepare(q).bind(c.kind,c.after,c.limit+1).all()).results,rows=list.slice(0,c.limit).map(r=>{const body=JSON.parse(r.body);if(!validate(c.kind,body))throw Error('content_review_required');return {...body,id:r.id,version:r.version,status:r.status};});
   return yes({rows,next:list.length>c.limit?rows.at(-1).id:null});
  }
  if(!owner||c.type!=='save'||!exact(c,['type','kind','id','itemId','expectedVersion','status','body'])||!key(c.id)||!key(c.itemId)||request.headers.get('idempotency-key')!==c.id||!Number.isInteger(c.expectedVersion)||c.expectedVersion< -1||!['draft','published','archived'].includes(c.status)||c.status==='archived'&&c.expectedVersion===-1||!validate(c.kind,c.body))return no(400,'content_request_invalid');
  const body=JSON.stringify(c.body),same=r=>r?.uid===actor.uid&&r.kind===c.kind&&r.item_id===c.itemId&&r.expected_version===c.expectedVersion&&r.status===c.status&&r.body===body;
  const prior=await db.prepare('SELECT * FROM bo_content_events WHERE id=?').bind(c.id).first();if(prior)return same(prior)?yes({id:c.itemId,version:c.expectedVersion+1,replayed:true}):no(409,'content_request_id_reused');
  if(c.status==='archived'){const current=await db.prepare('SELECT body FROM bo_content_items WHERE kind=? AND id=? AND version=?').bind(c.kind,c.itemId,c.expectedVersion).first();if(!current||current.body!==body)return no(409,'content_archive_requires_current_body');}
  let committed=false;try{const r=await db.prepare('INSERT INTO bo_content_events VALUES(?,?,?,?,?,?,?,?)').bind(c.id,actor.uid,c.kind,c.itemId,c.expectedVersion,c.status,body,now).run();committed=r.success===true;}catch{}
  const saved=await db.prepare('SELECT * FROM bo_content_events WHERE id=?').bind(c.id).first();if(!same(saved))return no(409,'content_save_unconfirmed_or_stale');
  return yes({id:c.itemId,version:c.expectedVersion+1,replayed:!committed});
 }catch{return no(503,'content_test_unconfirmed');}
}
