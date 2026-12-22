// Owner-reviewed synthetic member binding in this dedicated hosted QA only.
// The configured Test shopper is the only eligible invite target. No SMS.
import {scoped} from './guest-test-entry.mjs';
const member='QA_ORIGINAL_MEMBER',hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const out=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const no=(status,code)=>out(status,{ok:false,code});
const exact=(c,keys)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===keys.length&&keys.every(k=>Object.hasOwn(c,k));
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_member_invite(id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,member_code TEXT NOT NULL CHECK(member_code='QA_ORIGINAL_MEMBER'),member_version INTEGER NOT NULL,expected_uid TEXT NOT NULL,expires_ms INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),claimed_uid TEXT,claimed_ms INTEGER)",
 "CREATE TABLE IF NOT EXISTS bo_member_binding(uid TEXT PRIMARY KEY,member_code TEXT NOT NULL UNIQUE CHECK(member_code='QA_ORIGINAL_MEMBER'),invite_id TEXT NOT NULL UNIQUE REFERENCES bo_member_invite(id))",
 `CREATE TRIGGER IF NOT EXISTS bo_member_claim_guard BEFORE UPDATE OF claimed_uid ON bo_member_invite WHEN NEW.claimed_uid IS NOT NULL BEGIN
 SELECT CASE WHEN OLD.claimed_uid IS NOT NULL OR OLD.revoked=1 OR NEW.claimed_uid<>OLD.expected_uid OR NEW.claimed_ms>=OLD.expires_ms OR NOT EXISTS(SELECT 1 FROM bo_release_write_gate) OR NOT EXISTS(SELECT 1 FROM bo_documents WHERE kind='member' AND key=OLD.member_code AND version=OLD.member_version) THEN RAISE(ABORT,'member_invite_unconfirmed') END;
 INSERT INTO bo_member_binding VALUES(NEW.claimed_uid,OLD.member_code,OLD.id); END`
];
export async function hostedMemberBinding(db,actor){
 if(actor.role!=='shopper')return {};
 try{const b=await db.prepare("SELECT b.member_code FROM bo_member_binding b JOIN bo_member_invite i ON i.id=b.invite_id AND i.claimed_uid=b.uid AND i.member_code=b.member_code AND i.revoked=0 JOIN bo_documents d ON d.kind='member' AND d.key=b.member_code WHERE b.uid=? AND EXISTS(SELECT 1 FROM bo_release_write_gate)").bind(actor.uid).first();
 return b?.member_code===member?{memberCode:member,memberOwnershipVerified:true}:{};}catch{return {};}
}
export async function hostedMemberInvite({request,env,db,actor,now}){
 try{
  if(!await scoped({request,env,db})||request.headers.get('content-type')!=='application/json'||!['owner','shopper'].includes(actor.role))return no(403,'member_test_scope_required');
  if(!await db.prepare('SELECT ready FROM bo_release_write_gate').first())return no(503,'member_test_scope_required');
  const raw=await request.text();if(raw.length>1024)return no(400,'member_invite_invalid');const c=JSON.parse(raw);
  if(c.type==='eligibility'){
   if(actor.role!=='owner'||!exact(c,['type','uid'])||!(/^[A-Za-z0-9_-]{8,128}$/u.test(c.uid)))return no(403,'owner_member_review_required');
   return out(200,{ok:true,eligible:c.uid===env.STOCK_TEST_SHOPPER_UID&&c.uid!==env.STOCK_TEST_OWNER_UID&&c.uid!==env.STOCK_TEST_PACKING_UID});
  }
  await db.batch(schema.map(q=>db.prepare(q)));
  if(c.type==='issue'){
   if(actor.role!=='owner'||!exact(c,['type','identityReviewed'])||c.identityReviewed!==true)return no(403,'owner_member_review_required');
   const target=env.STOCK_TEST_SHOPPER_UID;if(typeof target!=='string'||!/^[A-Za-z0-9_-]{8,128}$/u.test(target)||target===env.STOCK_TEST_OWNER_UID||target===env.STOCK_TEST_PACKING_UID)return no(409,'dedicated_test_shopper_required');
   const m=await db.prepare("SELECT version FROM bo_documents WHERE kind='member' AND key=?").bind(member).first(),existing=await db.prepare('SELECT uid FROM bo_member_binding WHERE member_code=?').bind(member).first();
   if(!m||existing)return no(409,'member_review_required');
   const code=random(32),id=random(16),expires=now+86400000;
   await db.prepare('INSERT INTO bo_member_invite(id,token_hash,member_code,member_version,expected_uid,expires_ms) VALUES(?,?,?,?,?,?)').bind(id,await hash(code),member,m.version,target,expires).run();
   return out(200,{ok:true,code,inviteId:id,expires});
  }
  if(c.type==='revoke'){
   if(actor.role!=='owner'||!exact(c,['type','inviteId'])||!(/^[a-f0-9]{32}$/u.test(c.inviteId)))return no(403,'owner_member_review_required');
   const r=await db.prepare('UPDATE bo_member_invite SET revoked=1 WHERE id=? AND claimed_uid IS NULL').bind(c.inviteId).run();return r.success&&r.meta.changes===1?out(200,{ok:true}):no(409,'member_invite_unconfirmed');
  }
  if(c.type!=='claim'||actor.role!=='shopper'||actor.uid!==env.STOCK_TEST_SHOPPER_UID||!exact(c,['type','code'])||!(/^[a-f0-9]{64}$/u.test(c.code)))return no(403,'member_invite_required');
  const i=await db.prepare('SELECT * FROM bo_member_invite WHERE token_hash=?').bind(await hash(c.code)).first();
  if(!i||i.revoked||i.expected_uid!==actor.uid||i.expires_ms<=now||i.claimed_uid&&i.claimed_uid!==actor.uid)return no(409,'member_invite_unconfirmed');
  if(!i.claimed_uid){try{await db.prepare('UPDATE bo_member_invite SET claimed_uid=?,claimed_ms=? WHERE id=? AND claimed_uid IS NULL AND revoked=0 AND expires_ms>?').bind(actor.uid,now,i.id,now).run();}catch{}}
  const claimed=await db.prepare('SELECT claimed_uid FROM bo_member_invite WHERE id=?').bind(i.id).first();
  return claimed?.claimed_uid===actor.uid&&(await hostedMemberBinding(db,actor)).memberOwnershipVerified?out(200,{ok:true,bound:true}):no(409,'member_invite_unconfirmed');
 }catch{return no(409,'member_invite_unconfirmed');}
}
