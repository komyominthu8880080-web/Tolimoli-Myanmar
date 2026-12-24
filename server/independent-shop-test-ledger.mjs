import {products,questions,replies,productBy,draft} from '../public/independent-shop-test-assets/catalog.mjs';
const TAG='INDEPENDENT_SHOP_PRIVATE_CHAT_TEST_V1',SCOPE='tolimoli-business-rehearsal-v1';
const ACTIVE="((SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='tolimoli-business-rehearsal-v1') AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts)))";
const meta="CREATE TABLE qa_ind_chat_meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),tag TEXT NOT NULL CHECK(tag='"+TAG+"'),schema_hash TEXT NOT NULL CHECK(length(schema_hash)=64),owner_binding TEXT NOT NULL CHECK(length(owner_binding)=64),buyer_binding TEXT CHECK(buyer_binding IS NULL OR length(buyer_binding)=64),enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),version INTEGER NOT NULL CHECK(version>=0),created_ms INTEGER NOT NULL)";
const rows="CREATE TABLE qa_ind_chat_rows(seq INTEGER PRIMARY KEY,op TEXT NOT NULL UNIQUE CHECK(length(op)=36),buyer_binding TEXT NOT NULL CHECK(length(buyer_binding)=64),sender TEXT NOT NULL CHECK(sender IN('shopper','owner')),product_id TEXT NOT NULL CHECK(product_id IN("+products.map(p=>"'"+p.id+"'").join(',')+")),kind TEXT NOT NULL,reply_to INTEGER REFERENCES qa_ind_chat_rows(seq),at_ms INTEGER NOT NULL,CHECK((sender='shopper' AND reply_to IS NULL AND kind IN('availability','detail','delivery')) OR (sender='owner' AND reply_to IS NOT NULL AND kind IN('received','detail','delivery'))))";
const initGuard="CREATE TRIGGER qa_ind_chat_meta_insert_guard BEFORE INSERT ON qa_ind_chat_meta BEGIN SELECT CASE WHEN NOT "+ACTIVE+" OR NEW.buyer_binding IS NOT NULL OR NEW.enabled<>1 OR NEW.version<>0 THEN RAISE(ABORT,'qa_ind_chat_init_guard') END; END";
const metaGuard="CREATE TRIGGER qa_ind_chat_meta_update_guard BEFORE UPDATE ON qa_ind_chat_meta BEGIN SELECT CASE WHEN NOT "+ACTIVE+" OR NEW.singleton<>OLD.singleton OR NEW.tag<>OLD.tag OR NEW.schema_hash<>OLD.schema_hash OR NEW.owner_binding<>OLD.owner_binding OR NEW.created_ms<>OLD.created_ms OR NOT ((OLD.buyer_binding IS NULL AND NEW.buyer_binding IS NOT NULL AND NEW.enabled=OLD.enabled AND NEW.version=OLD.version) OR (NEW.buyer_binding IS OLD.buyer_binding AND NEW.version=OLD.version+1 AND NEW.enabled<>OLD.enabled)) THEN RAISE(ABORT,'qa_ind_chat_meta_guard') END; END";
const insertGuard="CREATE TRIGGER qa_ind_chat_row_insert_guard BEFORE INSERT ON qa_ind_chat_rows BEGIN SELECT CASE WHEN NOT "+ACTIVE+" OR NOT EXISTS(SELECT 1 FROM qa_ind_chat_meta WHERE singleton=1 AND enabled=1 AND (buyer_binding=NEW.buyer_binding OR (buyer_binding IS NULL AND NEW.sender='shopper'))) OR (NEW.sender='owner' AND NOT EXISTS(SELECT 1 FROM qa_ind_chat_rows b WHERE b.seq=NEW.reply_to AND b.buyer_binding=NEW.buyer_binding AND b.sender='shopper' AND b.product_id=NEW.product_id)) OR (SELECT count(*) FROM qa_ind_chat_rows)>=100 OR (SELECT count(*) FROM qa_ind_chat_rows WHERE sender=NEW.sender AND at_ms>NEW.at_ms-60000)>=10 THEN RAISE(ABORT,'qa_ind_chat_write_guard') END; END";
const bind="CREATE TRIGGER qa_ind_chat_bind_buyer AFTER INSERT ON qa_ind_chat_rows WHEN NEW.sender='shopper' AND (SELECT buyer_binding FROM qa_ind_chat_meta WHERE singleton=1) IS NULL BEGIN UPDATE qa_ind_chat_meta SET buyer_binding=NEW.buyer_binding WHERE singleton=1 AND buyer_binding IS NULL; END";
const noUpdate="CREATE TRIGGER qa_ind_chat_rows_immutable_update BEFORE UPDATE ON qa_ind_chat_rows BEGIN SELECT RAISE(ABORT,'qa_ind_chat_immutable'); END";
const noDelete="CREATE TRIGGER qa_ind_chat_rows_immutable_delete BEFORE DELETE ON qa_ind_chat_rows BEGIN SELECT RAISE(ABORT,'qa_ind_chat_immutable'); END";
const noMetaDelete="CREATE TRIGGER qa_ind_chat_meta_immutable_delete BEFORE DELETE ON qa_ind_chat_meta BEGIN SELECT RAISE(ABORT,'qa_ind_chat_immutable'); END";
export const schema=Object.freeze([meta,rows,"CREATE UNIQUE INDEX qa_ind_chat_one_reply ON qa_ind_chat_rows(reply_to) WHERE sender='owner'",initGuard,metaGuard,insertGuard,bind,noUpdate,noDelete,noMetaDelete]);
const norm=s=>String(s??'').replace(/\s+/g,' ').trim().replace(/;$/,'');
const expected=new Map(schema.map(s=>[s.match(/^CREATE (?:UNIQUE )?(?:TABLE|INDEX|TRIGGER) (qa_ind_chat_[A-Za-z0-9_]+)/)[1],norm(s)]));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const schemaHash=()=>sha(JSON.stringify(schema));
export const ownerBinding=()=>sha('qa-independent-private-chat-v1:owner:406768e879cf841ff842478d8b38d1eb7b6e18020d00c60dbb3a2c3478127902');
const queryNs=async db=>(await db.prepare("SELECT name,sql FROM sqlite_master WHERE name GLOB 'qa_ind_chat_*' AND type IN('table','index','trigger','view') ORDER BY name").all()).results;
async function state(db){
 const ns=await queryNs(db);if(!ns.length)return {kind:'absent'};
 if(ns.length!==expected.size||ns.some(r=>norm(r.sql)!==expected.get(r.name)))return {kind:'conflict'};
 const row=await db.prepare('SELECT tag,schema_hash,owner_binding,buyer_binding,enabled,version FROM qa_ind_chat_meta WHERE singleton=1').first();
 if(!row||row.tag!==TAG||row.schema_hash!==await schemaHash()||row.owner_binding!==await ownerBinding()||![0,1].includes(row.enabled)||!Number.isSafeInteger(row.version)||row.version<0||!(row.buyer_binding==null||/^[a-f0-9]{64}$/.test(row.buyer_binding)))return {kind:'conflict'};
 return {kind:'ready',...row};
}
const out=(status,data)=>({status,body:{ok:status<300,testOnly:true,...data}});
const fail=(status,code)=>out(status,{code});
const ready=s=>({ready:s.kind==='ready',enabled:s.kind==='ready'&&s.enabled===1,version:s.kind==='ready'?s.version:0});
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const operation=v=>typeof v==='string'&&/^MSG-[a-f0-9]{32}$/.test(v);
const publicRow=r=>{const p=productBy(r.product_id);return {seq:r.seq,sender:r.sender,product:{name:p.name,sku:p.sku,price:p.price},text:r.sender==='shopper'?draft(p,r.kind):replies[r.kind],replyTo:r.reply_to??null};};
async function read(db,s,actor){
 if(s.kind!=='ready')return out(200,{...ready(s),messages:[],readOnly:true,memberLinked:false});
 if(actor.role==='shopper'&&s.buyer_binding!==actor.binding)return out(200,{...ready(s),messages:[],readOnly:s.enabled!==1||s.buyer_binding!=null,memberLinked:false});
 if(!s.buyer_binding)return out(200,{...ready(s),messages:[],readOnly:true,memberLinked:false});
 const rs=(await db.prepare('SELECT seq,sender,product_id,kind,reply_to FROM qa_ind_chat_rows WHERE buyer_binding=? ORDER BY seq LIMIT 100').bind(s.buyer_binding).all()).results;
 return out(200,{...ready(s),messages:rs.map(publicRow),readOnly:s.enabled!==1,memberLinked:false});
}
export async function isolatedChat({db,actor,path,command:c,now,releaseActive}){
 // Caller checks actual rehearsal binding + exact Firebase identity, never
 // receives actor or release gate in request. No non-namespace data read except
 // the release scope marker that guards every statement/trigger.
 if(!actor?.verified||!['shopper','owner'].includes(actor.role)||!(/^[a-f0-9]{64}$/).test(actor.binding)||!Number.isSafeInteger(now)||!await releaseActive(db))return fail(403,'test_not_ready');
 let s=await state(db);
 if(s.kind==='conflict')return fail(409,'test_namespace_conflict');
 const owner=actor.role==='owner';
 if(owner&&actor.binding!==await ownerBinding())return fail(403,'test_owner_required');
 if((path==='identity'&&!owner||path==='owner-identity'&&owner)&&exact(c,[]))return out(200,{...ready(s),accountVerified:true,memberLinked:false,readOnly:s.kind!=='ready'||s.enabled!==1||(!owner&&s.buyer_binding!=null&&s.buyer_binding!==actor.binding)});
 if((path==='read'&&!owner||path==='owner-read'&&owner)&&exact(c,[]))return read(db,s,actor);
 if(path==='owner-init'&&owner&&exact(c,['ack'])&&c.ack==='TEST PRIVATE CHAT ONLY'){
  if(s.kind==='ready')return out(200,{...ready(s),replayed:true});
  // Exact additive migration only; no DROP/ALTER or modification of old tables.
  try{await db.batch([...schema.map(q=>db.prepare(q)),db.prepare('INSERT INTO qa_ind_chat_meta VALUES(1,?,?,?,NULL,1,0,?)').bind(TAG,await schemaHash(),actor.binding,now)]);}catch{}
  s=await state(db);return s.kind==='ready'?out(200,{...ready(s)}):fail(503,'test_init_unconfirmed');
 }
 if(s.kind!=='ready')return fail(409,'test_init_required');
 if(path==='owner-toggle'&&owner&&exact(c,['enabled','expectedVersion'])&&typeof c.enabled==='boolean'&&Number.isSafeInteger(c.expectedVersion)){
  if(s.version!==c.expectedVersion)return fail(409,'test_version_changed');
  if((s.enabled===1)===c.enabled)return out(200,{...ready(s),replayed:true});
  try{await db.prepare('UPDATE qa_ind_chat_meta SET enabled=?,version=version+1 WHERE singleton=1 AND version=? RETURNING version').bind(c.enabled?1:0,s.version).first();}catch{}
  const n=await state(db);return n.kind==='ready'&&n.version===s.version+1&&n.enabled===(c.enabled?1:0)?out(200,{...ready(n)}):fail(409,'test_version_changed');
 }
 let binding=actor.binding,sender='shopper',pid,kind,reply=null;
 if(path==='send'&&!owner&&exact(c,['op','productId','kind'])&&operation(c.op)&&productBy(c.productId)&&Object.hasOwn(questions,c.kind)){
  pid=c.productId;kind=c.kind;
 }else if(path==='owner-reply'&&owner&&exact(c,['op','replyTo','kind'])&&operation(c.op)&&Number.isSafeInteger(c.replyTo)&&c.replyTo>0&&Object.hasOwn(replies,c.kind)&&s.buyer_binding){
  const parent=await db.prepare("SELECT seq,product_id FROM qa_ind_chat_rows WHERE seq=? AND buyer_binding=? AND sender='shopper'").bind(c.replyTo,s.buyer_binding).first();
  if(!parent)return fail(403,'test_message_unavailable');sender='owner';binding=s.buyer_binding;pid=parent.product_id;kind=c.kind;reply=parent.seq;
 }else return fail(403,'test_command_denied');
 if(!owner&&s.buyer_binding&&s.buyer_binding!==binding)return fail(403,'test_identity_mismatch');
 const prior=async()=>db.prepare('SELECT seq,buyer_binding,sender,product_id,kind,reply_to FROM qa_ind_chat_rows WHERE op=?').bind(c.op).first();
 const match=r=>r&&r.buyer_binding===binding&&r.sender===sender&&r.product_id===pid&&r.kind===kind&&(r.reply_to??null)===reply;
 let found=await prior();if(found)return match(found)?out(200,{replayed:true,sent:true}):fail(409,'test_operation_reused');
 if(s.enabled!==1)return fail(403,'test_chat_off');
 try{await db.prepare('INSERT INTO qa_ind_chat_rows(op,buyer_binding,sender,product_id,kind,reply_to,at_ms) VALUES(?,?,?,?,?,?,?)').bind(c.op,binding,sender,pid,kind,reply,now).run();}catch{}
 found=await prior();if(match(found))return out(200,{sent:true,replayed:false});
 return fail(found?409:503,found?'test_operation_reused':'test_send_unconfirmed');
}
