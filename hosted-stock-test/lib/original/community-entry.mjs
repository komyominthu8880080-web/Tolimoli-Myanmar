// Dedicated synthetic community forum. New public text requires owner
// moderation; author UID and raw history stay private. No media or provider send.
import {scoped} from './guest-test-entry.mjs';
import {verifiedHostedGuest} from './guest-test-session.mjs';
const no=(status,code)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store'}});
const yes=body=>Response.json({ok:true,...body},{headers:{'Cache-Control':'no-store'}});
const exact=(c,keys)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===keys.length&&keys.every(k=>Object.hasOwn(c,k));
const key=s=>typeof s==='string'&&/^QA-[a-zA-Z0-9_-]{1,100}$/u.test(s);
const text=(s,n)=>typeof s==='string'&&s.length<=n&&s===s.trim()&&!!s&&!/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(s);
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_community_items(id TEXT PRIMARY KEY,parent_id TEXT REFERENCES bo_community_items(id),uid TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('owner','shopper')),title TEXT NOT NULL,body TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('pending','approved','archived')),version INTEGER NOT NULL,at_ms INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS bo_community_events(id TEXT PRIMARY KEY,actor_uid TEXT NOT NULL,actor_role TEXT NOT NULL,action TEXT NOT NULL,item_id TEXT NOT NULL,parent_id TEXT,title TEXT NOT NULL,body TEXT NOT NULL,expected_version INTEGER NOT NULL,status TEXT NOT NULL,at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_community_apply AFTER INSERT ON bo_community_events BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_write_gate) THEN RAISE(ABORT,'community_writer_closed') END;
 SELECT CASE WHEN NEW.action='create' AND (NEW.expected_version<>-1 OR EXISTS(SELECT 1 FROM bo_community_items WHERE id=NEW.item_id) OR NEW.status<>CASE WHEN NEW.actor_role='owner' THEN 'approved' ELSE 'pending' END OR NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bo_community_items WHERE id=NEW.parent_id AND parent_id IS NULL AND status='approved')) OR NEW.action='moderate' AND (NEW.actor_role<>'owner' OR NOT EXISTS(SELECT 1 FROM bo_community_items WHERE id=NEW.item_id AND version=NEW.expected_version AND status<>'archived' AND (NEW.status='archived' OR status='pending'))) THEN RAISE(ABORT,'community_version_or_parent_changed') END;
 INSERT INTO bo_community_items(id,parent_id,uid,role,title,body,status,version,at_ms) SELECT NEW.item_id,NEW.parent_id,NEW.actor_uid,NEW.actor_role,NEW.title,NEW.body,NEW.status,0,NEW.at_ms WHERE NEW.action='create';
 UPDATE bo_community_items SET status=NEW.status,version=version+1 WHERE id=NEW.item_id AND NEW.action='moderate';
 END`,
 "CREATE TRIGGER IF NOT EXISTS bo_community_event_no_update BEFORE UPDATE ON bo_community_events BEGIN SELECT RAISE(ABORT,'immutable_community_event'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_community_event_no_delete BEFORE DELETE ON bo_community_events BEGIN SELECT RAISE(ABORT,'immutable_community_event'); END"
];
export async function hostedCommunity({request,env,db,actor=null,now}){
 try{
  if(!await scoped({request,env,db})||request.headers.get('content-type')!=='application/json'||!await db.prepare('SELECT ready FROM bo_release_write_gate').first())return no(503,'community_test_scope_required');
  const path=new URL(request.url).pathname,admin=path==='/api/community-admin'&&actor?.role==='owner',pub=path==='/api/community-read',submit=path==='/api/community-submit';
  if(!pub&&!admin&&!submit)return no(403,'community_owner_required');
  if(submit&&!actor)actor=await verifiedHostedGuest(request,db,now);
  if(submit&&!['owner','shopper'].includes(actor?.role))return no(403,'community_identity_required');
  if(submit&&actor?.guest&&!await db.prepare('SELECT active FROM bo_release_guest WHERE uid=? AND active=1 AND expires_ms>?').bind(actor.uid,now).first())return no(403,'community_identity_required');
  const r=request.body?.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let data='',n=0;for(;;){const part=await r.read();if(part.done)break;n+=part.value.byteLength;if(n>16000){await r.cancel();return no(413,'community_request_limit');}data+=dec.decode(part.value,{stream:true});}data+=dec.decode();
  const c=JSON.parse(data);
  if(admin||submit)await db.batch(schema.map(q=>db.prepare(q)));
  if(c.type==='list'){
   if(!(admin||pub)||!exact(c,['type','after','limit'])||typeof c.after!=='string'||(c.after!==''&&!key(c.after))||!Number.isInteger(c.limit)||c.limit<1||c.limit>100)return no(400,'community_request_invalid');
   if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bo_community_items'").first())return yes({rows:[],next:null});
   const q=admin?"SELECT id,parent_id,role,title,body,status,version,at_ms FROM bo_community_items WHERE id>? ORDER BY id LIMIT ?":"SELECT i.id,i.parent_id,i.role,i.title,i.body,i.status,i.version,i.at_ms FROM bo_community_items i WHERE i.id>? AND i.status='approved' AND (i.parent_id IS NULL OR EXISTS(SELECT 1 FROM bo_community_items p WHERE p.id=i.parent_id AND p.status='approved' AND p.parent_id IS NULL)) ORDER BY i.id LIMIT ?";
   const out=(await db.prepare(q).bind(c.after,c.limit+1).all()).results,rows=out.slice(0,c.limit);
   return yes({rows,next:out.length>c.limit?rows.at(-1).id:null});
  }
  let e;
  if(submit&&c.type==='create'&&exact(c,['type','id','itemId','parentId','title','body'])&&key(c.id)&&key(c.itemId)&&(c.parentId===null?text(c.title,160):key(c.parentId)&&c.title==='')&&text(c.body,3000)){
   e={action:'create',itemId:c.itemId,parent:c.parentId,title:c.title,body:c.body,version:-1,status:actor.role==='owner'?'approved':'pending'};
  }else if(admin&&c.type==='moderate'&&exact(c,['type','id','itemId','expectedVersion','status'])&&key(c.id)&&key(c.itemId)&&Number.isInteger(c.expectedVersion)&&c.expectedVersion>=0&&['approved','archived'].includes(c.status)){
   e={action:'moderate',itemId:c.itemId,parent:null,title:'',body:'',version:c.expectedVersion,status:c.status};
  }else return no(400,'community_request_invalid');
  if(request.headers.get('idempotency-key')!==c.id)return no(400,'idempotency_key_required');
  const same=x=>x?.actor_uid===actor.uid&&x.actor_role===actor.role&&x.action===e.action&&x.item_id===e.itemId&&x.parent_id===e.parent&&x.title===e.title&&x.body===e.body&&x.expected_version===e.version&&x.status===e.status;
  const get=()=>db.prepare('SELECT * FROM bo_community_events WHERE id=?').bind(c.id).first();
  const old=await get();if(old)return same(old)?yes({id:e.itemId,status:e.status,replayed:true}):no(409,'community_request_id_reused');
  try{await db.prepare('INSERT INTO bo_community_events VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(c.id,actor.uid,actor.role,e.action,e.itemId,e.parent,e.title,e.body,e.version,e.status,now).run();}catch{}
  if(!same(await get()))return no(409,'community_save_unconfirmed_or_stale');
  return yes({id:e.itemId,status:e.status,replayed:false});
 }catch{return no(503,'community_test_unconfirmed');}
}
