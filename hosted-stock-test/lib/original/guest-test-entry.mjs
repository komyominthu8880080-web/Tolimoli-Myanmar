// Actual hosted test guest rehearsal only. The owner must create a guest
// session before the public checkout status or writer can be used. No public
// guest-minting, production DB access, or real payment notification.
import {releaseGuestSession} from './guest-test-session.mjs';
const HOST='https://tolimoli-stock-test-20261222.pages.dev',scope='tolimoli-stock-test-20261222-dedicated-v1',database='f2613dde-8420-423c-afdb-843c2016b5fa',snapshot='c'.repeat(64);
const no=(status,code)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store'}});
export async function scoped({request,env,db}){
 if(new URL(request.url).origin!==HOST||request.method!=='POST'||request.headers.get('origin')!==HOST||env.APP_ENV!=='stock-test'||env.STOCK_TEST_SCOPE!==scope||env.STOCK_TEST_DATABASE_ID!==database||env.FIREBASE_DB_URL||env.FIREBASE_DB_SECRET)return false;
 const m=await db.prepare('SELECT marker FROM isolated_host_scope LIMIT 2').all();if(m.results.length!==1||m.results[0].marker!==scope)return false;
 const o=await db.prepare('SELECT source_sha FROM bo_opening_receipt LIMIT 2').all();return o.results.length===1&&o.results[0].source_sha===snapshot;
}
const migration=[
 "CREATE TABLE IF NOT EXISTS bo_release_guest(uid TEXT PRIMARY KEY CHECK(uid GLOB 'QA_GUEST_*'),token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64),expires_ms INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN(0,1)),pending_id TEXT,last_ack_id TEXT)",
 `CREATE VIEW IF NOT EXISTS bo_release_write_gate AS SELECT 1 AS ready FROM bo_opening_stage s JOIN bo_opening_receipt r ON r.singleton=s.singleton AND r.source_sha=s.source_sha WHERE s.singleton=1 AND s.source_sha='${snapshot}' AND s.expected_lines=(SELECT count(*) FROM bo_opening_movements) AND (SELECT count(*) FROM isolated_host_scope WHERE marker='${scope}')=1 AND (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-bounded-checkout-test-v1')=1`,
 `CREATE TRIGGER IF NOT EXISTS bo_guest_guard BEFORE INSERT ON bo_receipts WHEN NEW.uid GLOB 'QA_GUEST_*' BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_write_gate) OR NOT EXISTS(SELECT 1 FROM bo_release_guest WHERE uid=NEW.uid AND active=1 AND expires_ms>NEW.at_ms AND pending_id IS NULL AND json_type(NEW.finance,'$.memberCode')='null' AND json_extract(NEW.finance,'$.walletUsed')=0 AND json_extract(NEW.finance,'$.pointsUsed')=0) THEN RAISE(ABORT,'release_writer_closed') END; END`,
 `CREATE TRIGGER IF NOT EXISTS bo_guest_hold AFTER INSERT ON bo_receipts WHEN NEW.uid GLOB 'QA_GUEST_*' BEGIN UPDATE bo_release_guest SET pending_id=NEW.id WHERE uid=NEW.uid; END`
];
export async function hostedGuestCommand({request,env,db,now}){
 try{if(!await scoped({request,env,db}))return no(503,'guest_test_scope_unconfirmed');
  const gate=await db.prepare('SELECT ready FROM bo_release_write_gate').first();if(!gate)return no(503,'guest_test_unconfirmed');
  return await releaseGuestSession({request,db,now});
 }catch{return no(503,'guest_test_unconfirmed');}
}
export async function enableHostedGuest({request,env,db,actor,now}){
 try{if(actor?.role!=='owner'||!await scoped({request,env,db}))return no(403,'guest_test_owner_required');
  if(request.headers.get('content-type')!=='application/json'||await request.text()!=='{"type":"open"}')return no(400,'guest_test_request_invalid');
  await db.batch(migration.map(q=>db.prepare(q)));
  const gate=await db.prepare('SELECT ready FROM bo_release_write_gate').first();if(!gate)return no(503,'guest_test_unconfirmed');
  const headers=new Headers({'Origin':HOST,'Content-Type':'application/json'});if(request.headers.has('cookie'))headers.set('Cookie',request.headers.get('cookie'));
  return await releaseGuestSession({request:new Request(HOST+'/api/guest-session',{method:'POST',headers,body:'{"type":"open"}'}),db,now,allowOpen:true});
 }catch{return no(503,'guest_test_unconfirmed');}
}
