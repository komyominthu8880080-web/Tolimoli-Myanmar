// Owner-assisted enrollment for migrated buyer records. A typed phone/member
// code alone never grants access to balances. No SMS, no external communication.
import {assertActor,releaseActive,BUSINESS_SCOPE} from './release-gate.mjs';
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''),random=n=>hex(crypto.getRandomValues(new Uint8Array(n))),hash=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))));
const sid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x),tokenRe=/^[a-f0-9]{64}$/,idRe=/^[a-f0-9]{32}$/;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const ok=x=>({ok:true,status:200,...x}),no=(status,code)=>({ok:false,status,code});
const active=`(SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='${BUSINESS_SCOPE}') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts))`;
export const memberEnrollmentSchema=[
 "CREATE TABLE bo_member_invite(id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,member_code TEXT NOT NULL,member_version INTEGER NOT NULL,issuer_uid TEXT NOT NULL,expires_ms INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),claimed_uid TEXT,claimed_ms INTEGER)",
 "CREATE UNIQUE INDEX bo_member_single_open_invite ON bo_member_invite(member_code) WHERE revoked=0 AND claimed_uid IS NULL",
 `CREATE TRIGGER bo_member_invite_issue_guard BEFORE INSERT ON bo_member_invite BEGIN SELECT CASE WHEN NOT(${active}) OR NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='member' AND key=NEW.member_code AND version=NEW.member_version) OR EXISTS(SELECT 1 FROM bo_member_identities WHERE member_code=NEW.member_code) OR NEW.claimed_uid IS NOT NULL OR NEW.revoked<>0 THEN RAISE(ABORT,'member_invite_unavailable') END; END;`,
 `CREATE TRIGGER bo_member_invite_update_guard BEFORE UPDATE ON bo_member_invite BEGIN SELECT CASE WHEN NOT(${active}) OR NEW.id<>OLD.id OR NEW.token_hash<>OLD.token_hash OR NEW.member_code<>OLD.member_code OR NEW.member_version<>OLD.member_version OR NEW.issuer_uid<>OLD.issuer_uid OR NEW.expires_ms<>OLD.expires_ms OR OLD.revoked=1 OR OLD.claimed_uid IS NOT NULL OR (NEW.claimed_uid IS NULL AND (NEW.revoked<>1 OR NEW.claimed_ms IS NOT NULL)) OR (NEW.claimed_uid IS NOT NULL AND (NEW.revoked<>0 OR NEW.claimed_ms IS NULL OR NEW.claimed_ms>=OLD.expires_ms OR NEW.claimed_uid LIKE 'guest_%' OR NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='member' AND key=OLD.member_code AND version=OLD.member_version))) THEN RAISE(ABORT,'member_invite_unavailable') END; END;`,
 "CREATE TRIGGER bo_member_invite_bind AFTER UPDATE OF claimed_uid ON bo_member_invite WHEN NEW.claimed_uid IS NOT NULL BEGIN INSERT INTO bo_member_identities(uid,member_code,verified) VALUES(NEW.claimed_uid,NEW.member_code,1); END;",
 "CREATE TRIGGER bo_member_invite_no_delete BEFORE DELETE ON bo_member_invite BEGIN SELECT RAISE(ABORT,'immutable_member_invite'); END;"
];
const validBalance=x=>Number.isSafeInteger(x)&&x>=0;
export async function memberEnrollment({db,actor,command:c,now=Date.now()}){
 const owner=assertActor(actor,'owner'),shopper=assertActor(actor,'shopper')&&!actor.uid.startsWith('guest_');
 if(!owner&&!shopper)return no(403,'member_identity_required');
 try{
  if(!await releaseActive(db))return no(503,'release_not_active');
  if(c.type==='review'){
   if(!owner||!exact(c,['type','memberCode'])||!sid(c.memberCode))return no(403,'owner_required');
   const r=await db.prepare("SELECT body,version FROM bo_documents WHERE kind='member' AND key=?").bind(c.memberCode).first();if(!r)return no(404,'member_not_found');const m=JSON.parse(r.body);
   const bound=await db.prepare('SELECT 1 AS present FROM bo_member_identities WHERE member_code=?').bind(c.memberCode).first();
   const pending=await db.prepare('SELECT id,expires_ms FROM bo_member_invite WHERE member_code=? AND revoked=0 AND claimed_uid IS NULL').bind(c.memberCode).first();
   return ok({memberCode:c.memberCode,name:m.name??'',phone:m.phone??'',version:r.version,bound:Boolean(bound),invite:pending?{id:pending.id,expires:pending.expires_ms}:null});
  }
  if(c.type==='issue'){
   if(!owner||!exact(c,['type','memberCode','expectedVersion','identityReviewed'])||!sid(c.memberCode)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||c.identityReviewed!==true)return no(403,'owner_member_review_required');
   const code=random(32),inviteId=random(16),expires=now+24*60*60*1000;
   const r=await db.prepare('INSERT INTO bo_member_invite(id,token_hash,member_code,member_version,issuer_uid,expires_ms) VALUES(?,?,?,?,?,?)').bind(inviteId,await hash(code),c.memberCode,c.expectedVersion,actor.uid,expires).run();
   if(!r.success)return no(503,'member_invite_unconfirmed');return ok({inviteId,code,expires});
  }
  if(c.type==='revoke'){
   if(!owner||!exact(c,['type','inviteId'])||!idRe.test(c.inviteId))return no(403,'owner_required');
   await db.prepare('UPDATE bo_member_invite SET revoked=1 WHERE id=? AND claimed_uid IS NULL AND revoked=0').bind(c.inviteId).run();const r=await db.prepare('SELECT revoked,claimed_uid FROM bo_member_invite WHERE id=?').bind(c.inviteId).first();
   return r?.revoked===1&&r.claimed_uid===null?ok({revoked:true}):no(409,'member_invite_unconfirmed');
  }
  if(c.type==='claim'){
   if(!shopper||!exact(c,['type','code'])||!tokenRe.test(c.code))return no(403,'member_invite_required');
   const row=await db.prepare('SELECT * FROM bo_member_invite WHERE token_hash=?').bind(await hash(c.code)).first();
   if(!row||row.revoked||row.expires_ms<=now||(row.claimed_uid&&row.claimed_uid!==actor.uid))return no(409,'member_invite_unconfirmed');
   if(!row.claimed_uid){try{await db.prepare('UPDATE bo_member_invite SET claimed_uid=?,claimed_ms=? WHERE id=? AND revoked=0 AND claimed_uid IS NULL AND expires_ms>?').bind(actor.uid,now,row.id,now).run();}catch{}}
   const verified=await db.prepare('SELECT b.member_code FROM bo_member_identities b JOIN bo_member_invite i ON i.member_code=b.member_code AND i.claimed_uid=b.uid WHERE b.uid=? AND b.verified=1 AND i.id=?').bind(actor.uid,row.id).first();
   if(!verified||!await releaseActive(db))return no(409,'member_invite_unconfirmed');return ok({bound:true});
  }
  if(c.type==='self'){
   if(!shopper||!exact(c,['type']))return no(403,'member_identity_required');
   const r=await db.prepare("SELECT b.member_code,d.body FROM bo_member_identities b JOIN bo_documents d ON d.kind='member' AND d.key=b.member_code WHERE b.uid=? AND b.verified=1").bind(actor.uid).first();
   if(!r)return ok({member:null});const m=JSON.parse(r.body);
   if(!['walletCredit','points','totalSpent','orderCount'].every(k=>validBalance(m[k])))return no(409,'member_ledger_review_required');
   if(!await releaseActive(db))return no(503,'release_not_active');return ok({member:{code:r.member_code,name:m.name??'',walletCredit:m.walletCredit,points:m.points,totalSpent:m.totalSpent,orderCount:m.orderCount,manualTier:m.manualTier??null}});
  }
  return no(400,'unknown_member_command');
 }catch{return no(409,'member_invite_unconfirmed');}
}
