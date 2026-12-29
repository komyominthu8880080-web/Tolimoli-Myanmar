// Production candidate, independently gated. Do not apply this schema to Live until owner release review.
import {BUSINESS_SCOPE,assertActor} from './release-gate.mjs';
export const COMMUNITY_POLICY='community-consent-v1';
const F=(status,code)=>({ok:false,status,code}), O=x=>({ok:true,status:200,...x});
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const hash=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))));
const id=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const ver=x=>Number.isSafeInteger(x)&&x>=0;
const safeText=x=>typeof x==='string'&&x===x.trim()&&x.length>=1&&x.length<=500&&!/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(x)&&!/(?:https?:|www\.|mailto:|@|[a-z0-9-]+\.(?:com|net|org|app|io|me|xyz|mm)|(?:\p{Nd}[\s().+_-]*){7,})/iu.test(x.normalize('NFKC'));
// Database scope enforced both before reads and in receipt-trigger transactions.
const release=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
const gate=`EXISTS(SELECT 1 FROM bo_community_config WHERE singleton=1 AND enabled=1 AND policy='${COMMUNITY_POLICY}')`;
const member=uid=>`EXISTS(SELECT 1 FROM bo_community_members WHERE uid=${uid} AND active=1 AND banned=0 AND consent='${COMMUNITY_POLICY}')`;
const v=k=>`json_extract(NEW.payload,'$.${k}')`;
const ensure=(cond,code)=>`SELECT CASE WHEN NOT (${cond}) THEN RAISE(ABORT,'${code}') END;`;
const result=sql=>`UPDATE bo_community_receipts SET result=${sql},payload=NULL WHERE uid=NEW.uid AND op=NEW.op;`;
const trigger=(type,body)=>`CREATE TRIGGER bo_community_${type} AFTER INSERT ON bo_community_receipts WHEN NEW.action='${type}' BEGIN ${body} END`;
export const communitySchema=[
 `CREATE TABLE bo_community_config(singleton INTEGER PRIMARY KEY CHECK(singleton=1),enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),version INTEGER NOT NULL CHECK(version>=0),policy TEXT NOT NULL CHECK(policy='${COMMUNITY_POLICY}'))`,
 `INSERT INTO bo_community_config VALUES(1,0,0,'${COMMUNITY_POLICY}')`,
 `CREATE TABLE bo_community_requests(uid TEXT PRIMARY KEY,request_id TEXT UNIQUE NOT NULL,at INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN('pending','invited','used','denied','cancelled')),expires INTEGER NOT NULL DEFAULT 0)`,
 `CREATE INDEX bo_community_requests_state ON bo_community_requests(state,at)`,
 `CREATE TABLE bo_community_members(uid TEXT PRIMARY KEY,alias TEXT NOT NULL UNIQUE,consent TEXT NOT NULL,joined INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN(0,1)),banned INTEGER NOT NULL DEFAULT 0 CHECK(banned IN(0,1)))`,
 `CREATE TABLE bo_community_posts(seq INTEGER PRIMARY KEY AUTOINCREMENT,post_id TEXT NOT NULL UNIQUE,uid TEXT NOT NULL REFERENCES bo_community_members(uid),text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 500),state TEXT NOT NULL CHECK(state IN('pending','approved','rejected','removed')),version INTEGER NOT NULL DEFAULT 0,at INTEGER NOT NULL)`,
 `CREATE INDEX bo_community_posts_rate ON bo_community_posts(uid,at)`,
 `CREATE INDEX bo_community_posts_feed ON bo_community_posts(state,seq)`,
 `CREATE TABLE bo_community_reports(post_id TEXT NOT NULL REFERENCES bo_community_posts(post_id),uid TEXT NOT NULL REFERENCES bo_community_members(uid),reason TEXT NOT NULL CHECK(reason IN('privacy','abuse','other')),at INTEGER NOT NULL,PRIMARY KEY(post_id,uid))`,
 `CREATE TABLE bo_community_receipts(uid TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('owner','shopper')),op TEXT NOT NULL,action TEXT NOT NULL,fingerprint TEXT NOT NULL,payload TEXT CHECK(payload IS NULL OR json_valid(payload)),result TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(result)),at INTEGER NOT NULL,PRIMARY KEY(uid,op))`,
 `CREATE TRIGGER bo_community_receipt_guard BEFORE INSERT ON bo_community_receipts BEGIN
 ${ensure(release,'release_inactive')}
 ${ensure("NEW.action IN('configure','leave','deny','ban') OR (NEW.action='moderate' AND "+v('decision')+" IN('removed','rejected')) OR "+gate,'community_inactive')}
 ${ensure("(NEW.role='owner' AND NEW.action IN('configure','invite','deny','moderate','ban')) OR (NEW.role='shopper' AND NEW.action IN('request','join','leave','submit','report'))",'actor_inactive')}
 END`,
 trigger('configure',`
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_config WHERE singleton=1 AND version=${v('version')})`,'version_changed')}
 UPDATE bo_community_config SET enabled=${v('enabled')},version=version+1 WHERE singleton=1;
 ${result(`json_object('enabled',${v('enabled')},'version',${v('version')}+1)`)}`),
 trigger('request',`
 ${ensure("NOT EXISTS(SELECT 1 FROM bo_community_members WHERE uid=NEW.uid AND (active=1 OR banned=1))",'membership_unavailable')}
 ${ensure("NOT EXISTS(SELECT 1 FROM bo_community_requests WHERE uid=NEW.uid AND (state='pending' OR (state='invited' AND expires>NEW.at) OR at>NEW.at-86400000))",'request_unavailable')}
 ${ensure("(SELECT count(*) FROM bo_community_requests WHERE state='pending')<500",'rate_limited')}
 INSERT INTO bo_community_requests(uid,request_id,at,state,expires) VALUES(NEW.uid,${v('request')},NEW.at,'pending',0)
 ON CONFLICT(uid) DO UPDATE SET request_id=excluded.request_id,at=NEW.at,state='pending',expires=0;
 ${result(`json_object('requested',1)`)}`),
 trigger('invite',`
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_requests r LEFT JOIN bo_community_members m ON m.uid=r.uid WHERE r.request_id=${v('request')} AND r.state='pending' AND coalesce(m.active,0)=0 AND coalesce(m.banned,0)=0)`,'request_unavailable')}
 UPDATE bo_community_requests SET state='invited',expires=NEW.at+3600000 WHERE request_id=${v('request')};
 ${result("json_object('invited',1)")}`),
 trigger('deny',`
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_requests WHERE request_id=${v('request')} AND state IN('pending','invited'))`,'request_unavailable')}
 UPDATE bo_community_requests SET state='denied',expires=0 WHERE request_id=${v('request')};
 ${result("json_object('denied',1)")}`),
 trigger('join',`
 ${ensure(`${v('consent')}='${COMMUNITY_POLICY}' AND NOT EXISTS(SELECT 1 FROM bo_community_members WHERE uid=NEW.uid AND (active=1 OR banned=1))`,'membership_unavailable')}
 ${ensure("EXISTS(SELECT 1 FROM bo_community_requests WHERE uid=NEW.uid AND state='invited' AND expires>NEW.at)",'request_unavailable')}
 UPDATE bo_community_requests SET state='used',expires=0 WHERE uid=NEW.uid;
 INSERT INTO bo_community_members(uid,alias,consent,joined,active,banned) VALUES(NEW.uid,${v('alias')},'${COMMUNITY_POLICY}',NEW.at,1,0)
 ON CONFLICT(uid) DO UPDATE SET alias=excluded.alias,consent=excluded.consent,joined=NEW.at,active=1 WHERE bo_community_members.banned=0;
 ${result("json_object('joined',1)")}`),
 trigger('leave',`
 ${ensure(member('NEW.uid')+" OR EXISTS(SELECT 1 FROM bo_community_requests WHERE uid=NEW.uid AND state IN('pending','invited'))",'membership_unavailable')}
 UPDATE bo_community_members SET active=0 WHERE uid=NEW.uid;
 UPDATE bo_community_requests SET state='cancelled',expires=0 WHERE uid=NEW.uid;
 UPDATE bo_community_posts SET state='removed',text='[removed]',version=version+1 WHERE uid=NEW.uid AND state<>'removed';
 ${result("json_object('left',1)")}`),
 trigger('submit',`
 ${ensure(member('NEW.uid'),'membership_unavailable')}
 ${ensure('(SELECT count(*) FROM bo_community_posts WHERE uid=NEW.uid AND at>=NEW.at-60000)<3 AND (SELECT count(*) FROM bo_community_posts WHERE uid=NEW.uid AND at>=NEW.at-86400000)<20','rate_limited')}
 INSERT INTO bo_community_posts(post_id,uid,text,state,version,at) VALUES(${v('post')},NEW.uid,${v('text')},'pending',0,NEW.at);
 ${result(`json_object('post',${v('post')},'state','pending')`)}`),
 trigger('moderate',`
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_posts p JOIN bo_community_members m ON m.uid=p.uid WHERE p.post_id=${v('post')} AND p.version=${v('version')} AND m.active=1 AND m.banned=0 AND ((p.state='pending' AND ${v('decision')} IN('approved','rejected')) OR (p.state='approved' AND ${v('decision')}='removed')))`,'moderation_changed')}
 UPDATE bo_community_posts SET state=${v('decision')},text=CASE WHEN ${v('decision')} IN('rejected','removed') THEN '[removed]' ELSE text END,version=version+1 WHERE post_id=${v('post')};
 ${result(`json_object('moderated',1,'state',${v('decision')})`)}`),
 trigger('ban',`
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_posts p JOIN bo_community_members m ON m.uid=p.uid WHERE p.post_id=${v('post')} AND p.version=${v('version')} AND m.active=1 AND m.banned=0)`,'moderation_changed')}
 UPDATE bo_community_members SET active=0,banned=1 WHERE uid=(SELECT uid FROM bo_community_posts WHERE post_id=${v('post')});
 UPDATE bo_community_posts SET state='removed',text='[removed]',version=version+1 WHERE uid=(SELECT uid FROM bo_community_posts WHERE post_id=${v('post')}) AND state<>'removed';
 ${result("json_object('banned',1)")}`),
 trigger('report',`
 ${ensure(member('NEW.uid'),'membership_unavailable')}
 ${ensure(`EXISTS(SELECT 1 FROM bo_community_posts p JOIN bo_community_members m ON m.uid=p.uid WHERE p.post_id=${v('post')} AND p.state='approved' AND m.active=1 AND m.banned=0 AND m.uid<>NEW.uid)`,'report_unavailable')}
 ${ensure('(SELECT count(*) FROM bo_community_reports WHERE uid=NEW.uid AND at>=NEW.at-86400000)<10','rate_limited')}
 INSERT INTO bo_community_reports(post_id,uid,reason,at) VALUES(${v('post')},NEW.uid,${v('reason')},NEW.at) ON CONFLICT(post_id,uid) DO NOTHING;
 ${result("json_object('reported',1)")}`)
];
export async function community({db,actor,command:c,enabled=false,now=Date.now()}={}){
 if(enabled!==true||!db?.prepare||!Number.isSafeInteger(now))return F(503,'community_unavailable');
 const owner=assertActor(actor,'owner'), shopper=assertActor(actor,'shopper')&&!actor.uid.startsWith('guest_');
 if(!owner&&!shopper)return F(403,'verified_account_required');
 if(!c||typeof c.type!=='string')return F(400,'invalid_request');
 if(shopper&&actor.emailVerified!==true&&!['status','leave'].includes(c.type))return F(403,'email_verification_required');
 const uid=await hash(BUSINESS_SCOPE+':community:'+actor.uid);
 const ready=async()=>Boolean((await db.prepare(`SELECT 1 ready WHERE (${release}) AND EXISTS(SELECT 1 FROM bo_community_config WHERE singleton=1 AND policy='${COMMUNITY_POLICY}')`).first())?.ready);
 try{
 if(!await ready())return F(503,'community_unavailable');
 if(c.type==='config'&&owner&&exact(c,['type'])){
 const r=await db.prepare('SELECT enabled,version,policy FROM bo_community_config WHERE singleton=1').first();return r?O(r):F(503,'community_unavailable');
 }
 if(c.type==='status'&&shopper&&exact(c,['type'])){
 const r=await db.prepare(`SELECT c.enabled,m.alias,m.active,m.banned,m.consent,q.state AS request_state,q.request_id,q.expires FROM bo_community_config c LEFT JOIN bo_community_members m ON m.uid=? LEFT JOIN bo_community_requests q ON q.uid=? WHERE c.singleton=1 AND (${release})`).bind(uid,uid).first();
 if(!r)return F(503,'community_unavailable');
 const joined=r.active===1&&r.banned===0&&r.consent===COMMUNITY_POLICY;
 return O({enabled:r.enabled===1,member:joined,banned:r.banned===1,policy:COMMUNITY_POLICY,request:r.request_state==='invited'&&r.expires<=now?'expired':r.request_state??null,...(['pending','invited'].includes(r.request_state)?{requestReference:r.request_id.slice(0,12)}:{}),...(joined?{alias:r.alias}:{})});
 }
 if(c.type==='requests'&&owner&&exact(c,['type'])) {
 const rows=(await db.prepare(`SELECT request_id id,at,state FROM bo_community_requests WHERE (state='pending' OR (state='invited' AND expires>?)) AND (${release}) ORDER BY at LIMIT 100`).bind(now).all()).results;
 return O({rows});
 }
 if(['feed','my_posts','moderation'].includes(c.type)){
 if(!exact(c,['type','after','limit'])||!ver(c.after)||!Number.isInteger(c.limit)||c.limit<1||c.limit>50)return F(400,'invalid_request');
 if(owner!==(c.type==='moderation'))return F(403,'membership_required');
 if(shopper&&!(await db.prepare(`SELECT 1 ok WHERE ${member('?')}`).bind(uid).first())?.ok)return F(403,'membership_required');
 const base="SELECT p.seq,p.post_id id,p.text,p.state,p.version,p.at,m.alias"+(owner?",(SELECT count(*) FROM bo_community_reports r WHERE r.post_id=p.post_id) reports":"")+" FROM bo_community_posts p JOIN bo_community_members m ON m.uid=p.uid WHERE p.seq>? AND m.active=1 AND m.banned=0 AND ('"+COMMUNITY_POLICY+"'=m.consent) AND ("+release+") AND ";
 const q=owner?db.prepare(base+"p.state IN('pending','approved') ORDER BY p.seq LIMIT ?").bind(c.after,c.limit+1):c.type==='my_posts'?db.prepare(base+`p.uid=? AND ${gate} ORDER BY p.seq LIMIT ?`).bind(c.after,uid,c.limit+1):db.prepare(base+`p.state='approved' AND ${gate} AND ${member('?')} ORDER BY p.seq LIMIT ?`).bind(c.after,uid,c.limit+1);
 const rows=(await q.all()).results;
 const page=rows.slice(0,c.limit);return O({rows:page,next:rows.length>c.limit?page.at(-1).seq:null});
 }
 if(typeof c.op!=='string'||!/^OP-[a-f0-9]{32}$/.test(c.op))return F(400,'invalid_operation');
 let payload;
 if(c.type==='configure'&&owner&&exact(c,['type','op','enabled','version'])&&typeof c.enabled==='boolean'&&ver(c.version))payload={enabled:c.enabled?1:0,version:c.version};
 else if(c.type==='request'&&shopper&&exact(c,['type','op']))payload={request:(await hash(uid+':'+c.op)).slice(0,32)};
 else if(['invite','deny'].includes(c.type)&&owner&&exact(c,['type','op','request'])&&id(c.request))payload={request:c.request};
 else if(c.type==='join'&&shopper&&exact(c,['type','op','consent'])&&c.consent===COMMUNITY_POLICY)payload={consent:c.consent,alias:'Member-'+(await hash(uid+':'+c.op)).slice(0,16).toUpperCase()};
 else if(c.type==='leave'&&shopper&&exact(c,['type','op']))payload={};
 else if(c.type==='submit'&&shopper&&exact(c,['type','op','text'])&&safeText(c.text))payload={text:c.text,post:(await hash(uid+':'+c.op)).slice(0,32)};
 else if(c.type==='moderate'&&owner&&exact(c,['type','op','post','version','decision'])&&id(c.post)&&ver(c.version)&&['approved','rejected','removed'].includes(c.decision))payload={post:c.post,version:c.version,decision:c.decision};
 else if(c.type==='ban'&&owner&&exact(c,['type','op','post','version'])&&id(c.post)&&ver(c.version))payload={post:c.post,version:c.version};
 else if(c.type==='report'&&shopper&&exact(c,['type','op','post','reason'])&&id(c.post)&&['privacy','abuse','other'].includes(c.reason))payload={post:c.post,reason:c.reason};
 else return F(400,'invalid_request');
 const fingerprint=await hash(JSON.stringify([c.type,payload])),prior=()=>db.prepare('SELECT role,action,fingerprint,result FROM bo_community_receipts WHERE uid=? AND op=?').bind(uid,c.op).first();
 const recover=r=>r.role===actor.role&&r.action===c.type&&r.fingerprint===fingerprint?O({...JSON.parse(r.result),replayed:true}):F(409,'operation_reused');
 const old=await prior();if(old)return recover(old);
 try{
 await db.prepare('INSERT INTO bo_community_receipts(uid,role,op,action,fingerprint,payload,at) VALUES(?,?,?,?,?,?,?)').bind(uid,actor.role,c.op,c.type,fingerprint,JSON.stringify(payload),now).run();
 const r=await prior();return r?{...recover(r),replayed:false}:F(503,'community_unconfirmed_retry_same_id');
 }catch(e){
 const r=await prior();if(r)return recover(r);
 for(const [code,status] of [['rate_limited',429],['version_changed',409],['moderation_changed',409],['request_unavailable',403],['membership_unavailable',403],['report_unavailable',403],['actor_inactive',403],['release_inactive',503],['community_inactive',503]])if(String(e?.message??'').includes(code))return F(status,code);
 return F(503,'community_unconfirmed_retry_same_id');
 }
 }catch{return F(503,'community_unconfirmed');}
}
