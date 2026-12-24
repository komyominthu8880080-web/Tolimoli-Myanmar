// Rehearsal-only, separate from production. No device/client identity claims.
// D1-compatible single-statement atomic receipt + guarded trigger writes.
export const QA_SCOPE='tolimoli-business-rehearsal-v1', CONSENT='community-qa-v1';
const F=(status,code)=>({ok:false,status,code}), O=x=>({ok:true,status:200,...x});
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const uidOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!x.startsWith('guest_');
const opOK=x=>typeof x==='string'&&/^OP-[a-f0-9]{32}$/.test(x);
const tokenOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const postOK=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const versionOK=x=>Number.isSafeInteger(x)&&x>=0;
const enc=new TextEncoder(), hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const hash=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))));
const textOK=x=>typeof x==='string'&&x.startsWith('TEST ONLY ')&&x===x.trim()&&x.length>=11&&x.length<=500&&!/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(x)&&!/(?:https?:|www\.|mailto:|@|[a-z0-9-]+\.(?:com|net|org|app|io)|(?:\p{Nd}[\s().+_-]*){7,})/iu.test(x.normalize('NFKC'));
// This exact test scope check cannot pass on the Live DB, even if schema accidentally applied.
export const qaCommunityReleaseSQL=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${QA_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const gate=`EXISTS(SELECT 1 FROM qa_comm_config WHERE singleton=1 AND enabled=1 AND policy='${CONSENT}')`;
const actor=`EXISTS(SELECT 1 FROM qa_comm_acl WHERE uid=NEW.uid AND role=NEW.role AND active=1)`;
const member=(uid)=>`EXISTS(SELECT 1 FROM qa_comm_members WHERE uid=${uid} AND active=1 AND banned=0 AND consent='${CONSENT}')`;
const v=k=>`json_extract(NEW.payload,'$.${k}')`;
const ensure=(condition,code)=>`SELECT CASE WHEN NOT (${condition}) THEN RAISE(ABORT,'${code}') END;`;
const returnResult=(sql)=>`UPDATE qa_comm_receipts SET result=${sql},payload=NULL WHERE uid=NEW.uid AND op=NEW.op;`;
const action=(type,body)=>`CREATE TRIGGER qa_comm_${type} AFTER INSERT ON qa_comm_receipts WHEN NEW.action='${type}' BEGIN ${body} END`;
export const qaCommunitySchema=[
 `CREATE TABLE qa_comm_config(singleton INTEGER PRIMARY KEY CHECK(singleton=1),enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),version INTEGER NOT NULL CHECK(version>=0),policy TEXT NOT NULL CHECK(policy='${CONSENT}'))`,
 `INSERT INTO qa_comm_config VALUES(1,0,0,'${CONSENT}')`,
 // Provision manually ONLY with existing explicitly approved test Firebase UIDs; never import members/old backups.
 `CREATE TABLE qa_comm_acl(uid TEXT PRIMARY KEY,fixture_key TEXT NOT NULL UNIQUE CHECK(fixture_key IN('QA-OWNER','QA-A','QA-B')),role TEXT NOT NULL CHECK(role IN('owner','shopper')),active INTEGER NOT NULL CHECK(active IN(0,1)),CHECK((fixture_key='QA-OWNER' AND role='owner') OR (fixture_key IN('QA-A','QA-B') AND role='shopper')))`,
 `CREATE TABLE qa_comm_invites(token_hash TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES qa_comm_acl(uid),expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0 CHECK(used IN(0,1)))`,
 `CREATE UNIQUE INDEX qa_comm_invite_active ON qa_comm_invites(uid) WHERE used=0`,
 `CREATE TABLE qa_comm_members(uid TEXT PRIMARY KEY REFERENCES qa_comm_acl(uid),alias TEXT NOT NULL UNIQUE,consent TEXT NOT NULL,joined INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN(0,1)),banned INTEGER NOT NULL DEFAULT 0 CHECK(banned IN(0,1)))`,
 `CREATE TABLE qa_comm_posts(seq INTEGER PRIMARY KEY AUTOINCREMENT,post_id TEXT NOT NULL UNIQUE,uid TEXT NOT NULL REFERENCES qa_comm_members(uid),text TEXT NOT NULL CHECK(length(text) BETWEEN 11 AND 500),state TEXT NOT NULL CHECK(state IN('pending','approved','rejected','removed')),version INTEGER NOT NULL DEFAULT 0,at INTEGER NOT NULL)`,
 `CREATE INDEX qa_comm_post_rate ON qa_comm_posts(uid,at)`,
 `CREATE INDEX qa_comm_post_feed ON qa_comm_posts(state,seq)`,
 `CREATE TABLE qa_comm_reports(post_id TEXT NOT NULL REFERENCES qa_comm_posts(post_id),uid TEXT NOT NULL REFERENCES qa_comm_members(uid),reason TEXT NOT NULL CHECK(reason IN('privacy','abuse','other')),at INTEGER NOT NULL,PRIMARY KEY(post_id,uid))`,
 `CREATE TABLE qa_comm_receipts(uid TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('owner','shopper')),op TEXT NOT NULL,action TEXT NOT NULL CHECK(action IN('configure','invite','join','leave','submit','moderate','ban','report')),fingerprint TEXT NOT NULL,payload TEXT CHECK(payload IS NULL OR json_valid(payload)),result TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(result)),at INTEGER NOT NULL,PRIMARY KEY(uid,op))`,
 `CREATE TRIGGER qa_comm_receipt_guard BEFORE INSERT ON qa_comm_receipts BEGIN
 ${ensure(qaCommunityReleaseSQL,'release_inactive')}${ensure(actor,'actor_inactive')}
 ${ensure("NEW.action IN('configure','leave') OR "+gate,'community_inactive')}
 ${ensure("(NEW.role='owner' AND NEW.action IN('configure','invite','moderate','ban')) OR (NEW.role='shopper' AND NEW.action IN('join','leave','submit','report'))",'actor_inactive')}
 END`,
 action('configure',`
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_config WHERE singleton=1 AND version=${v('version')})`,'version_changed')}
 UPDATE qa_comm_config SET enabled=${v('enabled')},version=version+1 WHERE singleton=1;
 ${returnResult(`json_object('enabled',${v('enabled')},'version',${v('version')}+1)`)}
 `),
 action('invite',`
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_acl a LEFT JOIN qa_comm_members m ON m.uid=a.uid WHERE a.fixture_key=${v('target')} AND a.role='shopper' AND a.active=1 AND coalesce(m.banned,0)=0 AND coalesce(m.active,0)=0)`,'invite_unavailable')}
 ${ensure(`${v('expires')}>NEW.at AND ${v('expires')}<=NEW.at+604800000`,'invite_unavailable')}
 DELETE FROM qa_comm_invites WHERE uid=(SELECT uid FROM qa_comm_acl WHERE fixture_key=${v('target')}) AND used=0 AND expires<=NEW.at;
 ${ensure(`NOT EXISTS(SELECT 1 FROM qa_comm_invites WHERE uid=(SELECT uid FROM qa_comm_acl WHERE fixture_key=${v('target')}) AND used=0)`,'invite_unavailable')}
 INSERT INTO qa_comm_invites(token_hash,uid,expires) SELECT ${v('tokenHash')},uid,${v('expires')} FROM qa_comm_acl WHERE fixture_key=${v('target')};
 ${returnResult("json_object('created',1)")}
 `),
 action('join',`
 ${ensure(`${v('consent')}='${CONSENT}' AND NOT EXISTS(SELECT 1 FROM qa_comm_members WHERE uid=NEW.uid AND (active=1 OR banned=1))`,'membership_unavailable')}
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_invites WHERE token_hash=${v('tokenHash')} AND uid=NEW.uid AND used=0 AND expires>NEW.at)`,'invite_unavailable')}
 UPDATE qa_comm_invites SET used=1 WHERE token_hash=${v('tokenHash')} AND uid=NEW.uid AND used=0 AND expires>NEW.at;
 INSERT INTO qa_comm_members(uid,alias,consent,joined,active,banned) VALUES(NEW.uid,${v('alias')},'${CONSENT}',NEW.at,1,0)
 ON CONFLICT(uid) DO UPDATE SET alias=excluded.alias,consent=excluded.consent,joined=NEW.at,active=1 WHERE qa_comm_members.banned=0;
 ${returnResult("json_object('joined',1)")}
 `),
 action('leave',`
 ${ensure(member('NEW.uid'),'membership_unavailable')}
 UPDATE qa_comm_members SET active=0 WHERE uid=NEW.uid;
 UPDATE qa_comm_posts SET state='removed',text='TEST ONLY [removed]',version=version+1 WHERE uid=NEW.uid AND state IN('approved','pending','rejected');
 ${returnResult("json_object('left',1)")}
 `),
 action('submit',`
 ${ensure(member('NEW.uid'),'membership_unavailable')}
 ${ensure("length("+v('text')+") BETWEEN 11 AND 500 AND substr("+v('text')+",1,10)='TEST ONLY '",'invalid_message')}
 ${ensure('(SELECT count(*) FROM qa_comm_posts WHERE uid=NEW.uid AND at>=NEW.at-60000)<3 AND (SELECT count(*) FROM qa_comm_posts WHERE uid=NEW.uid AND at>=NEW.at-86400000)<20','rate_limited')}
 INSERT INTO qa_comm_posts(post_id,uid,text,state,version,at) VALUES(${v('post')},NEW.uid,${v('text')},'pending',0,NEW.at);
 ${returnResult(`json_object('post',${v('post')},'state','pending')`)}
 `),
 action('moderate',`
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_posts p JOIN qa_comm_members m ON m.uid=p.uid JOIN qa_comm_acl a ON a.uid=m.uid WHERE p.post_id=${v('post')} AND p.version=${v('version')} AND m.active=1 AND m.banned=0 AND m.consent='${CONSENT}' AND a.active=1 AND ((p.state='pending' AND ${v('decision')} IN('approved','rejected')) OR (p.state='approved' AND ${v('decision')}='removed')))`,'moderation_changed')}
 UPDATE qa_comm_posts SET state=${v('decision')},text=CASE WHEN ${v('decision')} IN('rejected','removed') THEN 'TEST ONLY [removed]' ELSE text END,version=version+1 WHERE post_id=${v('post')};
 ${returnResult(`json_object('moderated',1,'state',${v('decision')})`)}
 `),
 action('ban',`
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_posts p JOIN qa_comm_members m ON m.uid=p.uid WHERE p.post_id=${v('post')} AND p.version=${v('version')} AND m.active=1 AND m.banned=0)`,'moderation_changed')}
 UPDATE qa_comm_members SET active=0,banned=1 WHERE uid=(SELECT uid FROM qa_comm_posts WHERE post_id=${v('post')});
 UPDATE qa_comm_posts SET state='removed',text='TEST ONLY [removed]',version=version+1 WHERE uid=(SELECT uid FROM qa_comm_posts WHERE post_id=${v('post')}) AND state IN('pending','approved','rejected');
 ${returnResult("json_object('banned',1)")}
 `),
 action('report',`
 ${ensure(member('NEW.uid'),'membership_unavailable')}
 ${ensure(`EXISTS(SELECT 1 FROM qa_comm_posts p JOIN qa_comm_members m ON m.uid=p.uid JOIN qa_comm_acl a ON a.uid=m.uid WHERE p.post_id=${v('post')} AND p.state='approved' AND m.active=1 AND m.banned=0 AND a.active=1 AND m.uid<>NEW.uid)`,'report_unavailable')}
 ${ensure('(SELECT count(*) FROM qa_comm_reports WHERE uid=NEW.uid AND at>=NEW.at-86400000)<10','rate_limited')}
 INSERT INTO qa_comm_reports(post_id,uid,reason,at) VALUES(${v('post')},NEW.uid,${v('reason')},NEW.at) ON CONFLICT(post_id,uid) DO NOTHING;
 ${returnResult("json_object('reported',1)")}
 `)
];
async function ready(db,actor){
 const row=await db.prepare(`SELECT 1 ready WHERE (${qaCommunityReleaseSQL}) AND EXISTS(SELECT 1 FROM qa_comm_acl WHERE uid=? AND role=? AND active=1)`).bind(actor.uid,actor.role).first();return row?.ready===1;
}
async function isEnabled(db){return (await db.prepare(`SELECT 1 enabled WHERE ${gate}`).first())?.enabled===1;}
// Only call after the existing rehearsal HTTP wrapper has verified the Test Firebase bearer and role.
// env gate is server-only, never derived from command. In addition ACL binds explicit QA UID, exact database marker required.
export async function qaCommunity({db,actor,command:c,enabled=false,now=Date.now()}={}){
 if(enabled!==true||!db?.prepare||!db?.batch||!Number.isSafeInteger(now))return F(503,'community_unavailable');
 if(actor?.scope!==QA_SCOPE||!uidOK(actor.uid)||actor.identityVerified!==true||!(actor.role==='owner'||actor.role==='shopper'&&actor.emailVerified===true))return F(403,'verified_account_required');
 if(!c||typeof c.type!=='string')return F(400,'invalid_request');
 const owner=actor.role==='owner';
 try{
  if(!await ready(db,actor))return F(403,'community_unavailable');
  if(c.type==='config'&&owner&&exact(c,['type'])){
   const r=await db.prepare('SELECT enabled,version,policy FROM qa_comm_config WHERE singleton=1').first();return r?O(r):F(503,'community_unavailable');
  }
  if(!['configure','leave','status'].includes(c.type)&&!await isEnabled(db))return F(503,'community_unavailable');
  if(c.type==='status'&&!owner&&exact(c,['type'])){
   const m=await db.prepare(`SELECT alias,active,banned,consent FROM qa_comm_members WHERE uid=?`).bind(actor.uid).first();
   if(!await ready(db,actor))return F(503,'community_unavailable');
   const enabledNow=await isEnabled(db);
   const joined=m?.active===1&&m.banned===0&&m.consent===CONSENT;return O({member:joined,enabled:enabledNow,banned:m?.banned===1,policy:CONSENT,...(joined?{alias:m.alias}:{})});
  }
  if(['feed','my_posts','moderation'].includes(c.type)){
   if(!exact(c,['type','after','limit'])||!versionOK(c.after)||!Number.isInteger(c.limit)||c.limit<1||c.limit>50)return F(400,'invalid_request');
   if(owner!==(c.type==='moderation'))return F(403,'membership_required');
   if(!owner&&!(await db.prepare(`SELECT 1 ok WHERE ${member('?')}`).bind(actor.uid).first())?.ok)return F(403,'membership_required');
   const base="SELECT p.seq,p.post_id id,p.text,p.state,p.version,p.at,m.alias"+(owner?",(SELECT count(*) FROM qa_comm_reports r WHERE r.post_id=p.post_id) reports":"")+" FROM qa_comm_posts p JOIN qa_comm_members m ON m.uid=p.uid JOIN qa_comm_acl a ON a.uid=m.uid WHERE p.seq>? AND ";
   const active=`m.active=1 AND m.banned=0 AND m.consent='${CONSENT}' AND a.active=1`;
   const q=c.type==='moderation'?db.prepare(base+`p.state IN('pending','approved') AND ${active} ORDER BY p.seq LIMIT ?`).bind(c.after,c.limit+1):c.type==='my_posts'?db.prepare(base+'p.uid=? ORDER BY p.seq LIMIT ?').bind(c.after,actor.uid,c.limit+1):db.prepare(base+`p.state='approved' AND ${active} ORDER BY p.seq LIMIT ?`).bind(c.after,c.limit+1);
   const rows=(await q.all()).results;
   if(!await ready(db,actor)||!await isEnabled(db)||!owner&&!(await db.prepare(`SELECT 1 ok WHERE ${member('?')}`).bind(actor.uid).first())?.ok)return F(503,'community_unavailable');
   const page=rows.slice(0,c.limit);return O({rows:page,next:rows.length>c.limit?page.at(-1).seq:null});
  }
  if(!opOK(c.op))return F(400,'invalid_operation');
  let payload;
  if(c.type==='configure'&&owner&&exact(c,['type','op','enabled','version'])&&typeof c.enabled==='boolean'&&versionOK(c.version))payload={enabled:c.enabled?1:0,version:c.version};
  else if(c.type==='invite'&&owner&&exact(c,['type','op','target','token','expires'])&&['QA-A','QA-B'].includes(c.target)&&tokenOK(c.token)&&Number.isSafeInteger(c.expires)&&c.expires>0)payload={target:c.target,tokenHash:await hash(c.token),expires:c.expires};
  else if(c.type==='join'&&!owner&&exact(c,['type','op','token','consent'])&&tokenOK(c.token)&&c.consent===CONSENT)payload={tokenHash:await hash(c.token),consent:c.consent,alias:'Member-'+(await hash(QA_SCOPE+':'+actor.uid+':'+c.op)).slice(0,12).toUpperCase()};
  else if(c.type==='leave'&&!owner&&exact(c,['type','op']))payload={};
  else if(c.type==='submit'&&!owner&&exact(c,['type','op','text'])&&textOK(c.text))payload={text:c.text,post:(await hash(QA_SCOPE+':'+actor.uid+':'+c.op)).slice(0,32)};
  else if(c.type==='moderate'&&owner&&exact(c,['type','op','post','version','decision'])&&postOK(c.post)&&versionOK(c.version)&&['approved','rejected','removed'].includes(c.decision))payload={post:c.post,version:c.version,decision:c.decision};
  else if(c.type==='ban'&&owner&&exact(c,['type','op','post','version'])&&postOK(c.post)&&versionOK(c.version))payload={post:c.post,version:c.version};
  else if(c.type==='report'&&!owner&&exact(c,['type','op','post','reason'])&&postOK(c.post)&&['privacy','abuse','other'].includes(c.reason))payload={post:c.post,reason:c.reason};
  else return F(400,'invalid_request');
  const fingerprint=await hash(JSON.stringify([c.type,payload])),prior=()=>db.prepare('SELECT role,action,fingerprint,result FROM qa_comm_receipts WHERE uid=? AND op=?').bind(actor.uid,c.op).first();
  const recover=r=>r.role===actor.role&&r.action===c.type&&r.fingerprint===fingerprint?O({...JSON.parse(r.result),replayed:true}):F(409,'operation_reused');
  const old=await prior();if(old)return recover(old);
  try{
   // The guarded INSERT invokes all effect writes in the same SQLite transaction.
   await db.prepare('INSERT INTO qa_comm_receipts(uid,role,op,action,fingerprint,payload,at) VALUES(?,?,?,?,?,?,?)').bind(actor.uid,actor.role,c.op,c.type,fingerprint,JSON.stringify(payload),now).run();
   const r=await prior();return r?{...recover(r),replayed:false}:F(503,'community_unconfirmed_retry_same_id');
  }catch(e){
   const r=await prior();if(r)return recover(r);
   const internal=String(e?.message??'');
   for(const [code,status] of [['rate_limited',429],['version_changed',409],['moderation_changed',409],['invite_unavailable',403],['membership_unavailable',403],['report_unavailable',403],['actor_inactive',403],['release_inactive',503],['community_inactive',503],['invalid_message',400]])if(internal.includes(code))return F(status,code);
   return F(503,'community_unconfirmed_retry_same_id');
  }
 }catch{return F(503,'community_unconfirmed');}
}
