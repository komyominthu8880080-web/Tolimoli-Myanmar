// Dedicated synthetic payment receipt only; neither this route nor a receipt
// can confirm money. Never use a production database or a real payment service.
import {scoped} from './guest-test-entry.mjs';
import {verifiedHostedGuest} from './guest-test-session.mjs';
import {createFreeD1PrivateMedia} from './free-d1-private-media.mjs';
import {releasePaymentSlip} from './hosted-payment-slip.mjs';
const mediaDatabase='4d6c6aa4-6448-4239-9eb4-4af301e09fcd';
const no=(status,code)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store'}});
const schema=[
 "CREATE TABLE IF NOT EXISTS bo_payment_slips(id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES bo_orders(id),uid TEXT NOT NULL,digest TEXT NOT NULL CHECK(length(digest)=64),mime TEXT NOT NULL CHECK(mime IN('image/png','image/jpeg','image/webp')),size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 2097152),object_key TEXT NOT NULL UNIQUE,at_ms INTEGER NOT NULL)",
 `CREATE TRIGGER IF NOT EXISTS bo_payment_slip_guard BEFORE INSERT ON bo_payment_slips BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_write_gate)
 OR (NEW.uid GLOB 'QA_GUEST_*' AND NOT EXISTS(SELECT 1 FROM bo_release_guest WHERE uid=NEW.uid AND active=1 AND expires_ms>NEW.at_ms))
 OR NOT EXISTS(SELECT 1 FROM bo_receipts r JOIN bo_orders o ON o.id=r.id AND o.historical=0 JOIN bo_order_state s ON s.id=o.id WHERE r.id=NEW.order_id AND r.uid=NEW.uid AND s.status='pending' AND json_extract(o.body,'$.payment')<>'COD' AND json_extract(o.body,'$.paymentState')='awaiting_verification')
 OR (SELECT count(*) FROM bo_payment_slips WHERE order_id=NEW.order_id)>=3 THEN RAISE(ABORT,'payment_slip_unconfirmed') END; END`,
 "CREATE TRIGGER IF NOT EXISTS bo_payment_slip_no_update BEFORE UPDATE ON bo_payment_slips BEGIN SELECT RAISE(ABORT,'immutable_payment_slip'); END",
 "CREATE TRIGGER IF NOT EXISTS bo_payment_slip_no_delete BEFORE DELETE ON bo_payment_slips BEGIN SELECT RAISE(ABORT,'immutable_payment_slip'); END"
];
export async function hostedPaymentSlip({request,env,db,actor,now}){
 try{
  if(!await scoped({request,env,db})||env.STOCK_TEST_MEDIA_DATABASE_ID!==mediaDatabase||request.headers.get('content-type')!=='application/json')return no(503,'payment_test_scope_unconfirmed');
  if(!actor)actor=await verifiedHostedGuest(request,db,now);
  if(!actor||!['owner','shopper'].includes(actor.role))return no(403,'private_payment_identity_required');
  if(!await db.prepare('SELECT ready FROM bo_release_write_gate').first())return no(503,'payment_test_scope_unconfirmed');
  const store=await createFreeD1PrivateMedia({db:env.TLM_FREE_MEDIA_QA_DB,businessDb:db,clock:()=>now});
  if(!store)return no(503,'payment_test_media_unconfirmed');
  await db.batch(schema.map(q=>db.prepare(q)));
  return await releasePaymentSlip({request,actor,db,store,now});
 }catch{return no(503,'payment_slip_unconfirmed');}
}
