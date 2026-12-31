// Explicit, temporary manifest, verified Owner and reviewed source. The
// installer creates only optional presentation metadata in one D1 batch.
// No automatic schema install or bulk backfill on a deployed Worker.
import {BUSINESS_SCOPE,assertActor,releaseActive} from './release-gate.mjs';
import {orderPresentationSchema,orderPresentationSchemaReady,orderPresentationNamespaceSQL,backfillOrderPublicIdsSQL,allocateOrderPublicIdSQL} from './order-presentation.mjs';
import {decodeTelegramRuntimeMode} from './telegram-runtime-mode.mjs';
const KEYS=['ownerUid','sourceSha','reviewedCommit','backupSha','bookmarkSha','day','schemaSha','expectedReceipts'];
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const digest=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(input)))),b=>b.toString(16).padStart(2,'0')).join('');
export const orderPresentationSchemaDigest=()=>digest([...orderPresentationSchema,backfillOrderPublicIdsSQL,allocateOrderPublicIdSQL]);
export const orderPresentationInstallDigest=p=>digest(['TLM-ORDER-PRESENTATION-V1',...KEYS.map(k=>p[k])]);
const no=(status,code)=>({ok:false,status,code});
const ok=x=>({ok:true,status:200,...x});
async function approved({db,actor,env,now}){
 if(!assertActor(actor,'owner')||env.APP_ENV!=='production'||env.BUSINESS_RELEASE_SCOPE!==BUSINESS_SCOPE||env.BUSINESS_UI_READY!=='1'||actor.uid!==env.BUSINESS_OWNER_UID)return null;
 const m=decodeTelegramRuntimeMode(env.BUSINESS_TELEGRAM_MODE).orderPresentationInstallPolicy;
 const p=m?.installPacket;
 if(!exact(m,['installPacket','installDigest'])||!exact(p,KEYS)||p.ownerUid!==actor.uid||!hex(p.sourceSha,64)||!hex(p.reviewedCommit,40)||!hex(p.backupSha,64)||!hex(p.bookmarkSha,64)||!hex(p.schemaSha,64)||p.day!==new Date(now).toISOString().slice(0,10)||!Number.isSafeInteger(p.expectedReceipts)||p.expectedReceipts<0||p.expectedReceipts>1000||p.schemaSha!==await orderPresentationSchemaDigest()||m.installDigest!==await orderPresentationInstallDigest(p))return null;
 if(!await releaseActive(db)||(await db.prepare('SELECT source_sha FROM bo_release_gate WHERE singleton=1').first())?.source_sha!==p.sourceSha||(await db.prepare('SELECT owner_uid FROM bo_stock_opening_mode WHERE singleton=1').first())?.owner_uid!==p.ownerUid)return null;
 return {p,approvalDigest:m.installDigest};
}
const rowCountsSQL="SELECT (SELECT count(*) FROM bo_receipts) receipts,(SELECT count(*) FROM bo_orders WHERE historical=0) active";
const counts=async db=>db.prepare(rowCountsSQL).first();
const installedCounts=async db=>db.prepare("SELECT (SELECT count(*) FROM bo_order_public_id_v1) aliases,(SELECT count(*) FROM bo_receipts r JOIN bo_orders o ON o.id=r.id WHERE o.historical=0 AND NOT EXISTS(SELECT 1 FROM bo_order_public_id_v1 a WHERE a.order_id=r.id)) missing").first();
export async function orderPresentationInstallStatus({db,actor,env,now=Date.now(),command:c}){
 try{
  if(!exact(c,['type'])||c.type!=='order_presentation_install_status')return no(400,'order_presentation_install_invalid');
  if(!assertActor(actor,'owner'))return no(403,'owner_required');
  if(await orderPresentationSchemaReady(db)){const x=await installedCounts(db);return ok({schemaReady:true,...x});}
  const a=await approved({db,actor,env,now});if(!a)return no(403,'order_presentation_install_disabled');
  if((await db.prepare(orderPresentationNamespaceSQL).all()).results.length)return no(409,'order_presentation_install_conflict');
  const x=await counts(db);if(x.receipts!==x.active||x.receipts!==a.p.expectedReceipts)return no(409,'order_presentation_count_changed');
  return ok({schemaReady:false,approvalDigest:a.approvalDigest,expectedReceipts:a.p.expectedReceipts});
 }catch{return no(503,'order_presentation_install_unconfirmed');}
}
export async function installOrderPresentation({db,actor,env,command:c,now=Date.now()}){
 try{
  const a=await approved({db,actor,env,now});if(!a)return no(403,'order_presentation_install_disabled');
  if(!exact(c,['type','approvalDigest','confirmInstall'])||c.type!=='order_presentation_install'||c.confirmInstall!==true||c.approvalDigest!==a.approvalDigest)return no(400,'order_presentation_install_invalid');
  if(await orderPresentationSchemaReady(db)){const x=await installedCounts(db);return x.aliases>=a.p.expectedReceipts?ok({schemaReady:true,alreadyInstalled:true,...x}):no(409,'order_presentation_install_conflict');}
  if((await db.prepare(orderPresentationNamespaceSQL).all()).results.length)return no(409,'order_presentation_install_conflict');
  const fence='bo_order_presentation_install_fence_v1';
  // Repeat the core writer/release/receipt-count checks inside the same
  // D1 transaction, so a newly arriving order forces a fresh reviewed count.
  const begin="INSERT INTO "+fence+" SELECT CASE WHEN (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker=?) AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND g.source_sha=? AND json_array_length(r.counts)>0 AND (SELECT count(*) FROM bo_opening_movements)=json_array_length(r.counts)) AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND owner_uid=?) AND (SELECT count(*) FROM bo_receipts)=? AND (SELECT count(*) FROM bo_orders WHERE historical=0)=? AND (SELECT count(*) FROM sqlite_master WHERE (name GLOB 'bo_order_public_id_v1*' OR name GLOB 'bo_order_tracking_v1*') AND type IN('table','trigger'))=0 THEN 1 ELSE 0 END";
  const end="INSERT INTO "+fence+" SELECT CASE WHEN (SELECT count(*) FROM bo_order_public_id_v1)=? AND NOT EXISTS(SELECT 1 FROM bo_receipts r LEFT JOIN bo_order_public_id_v1 a ON a.order_id=r.id WHERE a.order_id IS NULL) THEN 1 ELSE 0 END";
  try{await db.batch([db.prepare('CREATE TABLE '+fence+'(ok INTEGER NOT NULL CHECK(ok=1))'),db.prepare(begin).bind(BUSINESS_SCOPE,a.p.sourceSha,a.p.ownerUid,a.p.expectedReceipts,a.p.expectedReceipts),...orderPresentationSchema.map(q=>db.prepare(q)),db.prepare(backfillOrderPublicIdsSQL),db.prepare(end).bind(a.p.expectedReceipts),db.prepare('DROP TABLE '+fence)]);}catch{/* Lost response: exact readback; never blindly reapply DDL. */}
  if(!await orderPresentationSchemaReady(db))return no(409,'order_presentation_install_unconfirmed');
  const x=await installedCounts(db);return x.aliases>=a.p.expectedReceipts?ok({schemaReady:true,alreadyInstalled:false,...x}):no(409,'order_presentation_install_unconfirmed');
 }catch{return no(503,'order_presentation_install_unconfirmed');}
}
