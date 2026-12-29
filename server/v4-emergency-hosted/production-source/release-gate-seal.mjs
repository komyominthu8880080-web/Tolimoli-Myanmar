// Install exclusively as a single atomic D1 batch on the verified live binding.
// The proof records the already-completed immutable opening, not current Stock.
// No existing table, receipt, stock balance, order or checkout flag is changed.
export const releaseSealSchema=[
 "CREATE TABLE bo_release_proof_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),source_sha TEXT NOT NULL CHECK(length(source_sha)=64),movement_count INTEGER NOT NULL CHECK(typeof(movement_count)='integer' AND movement_count>0))",
 `CREATE TRIGGER bo_release_proof_v1_insert BEFORE INSERT ON bo_release_proof_v1 BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_release_proof_v1) OR NOT (
 (SELECT count(*) FROM bo_scope)=1 AND EXISTS(SELECT 1 FROM bo_scope WHERE marker='tolimoli-business-live-v1')
 AND EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha
 WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1
 AND g.source_sha=NEW.source_sha AND json_array_length(r.counts)=NEW.movement_count
 AND (SELECT count(*) FROM bo_opening_movements)=NEW.movement_count
 AND NOT EXISTS(SELECT 1 FROM json_each(r.counts) c LEFT JOIN bo_opening_movements m
 ON m.product_id=json_extract(c.value,'$.productId') AND m.variant_key=json_extract(c.value,'$.variantKey')
 WHERE m.product_id IS NULL OR m.opening_qty IS NOT json_extract(c.value,'$.qty')))
 AND EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE singleton=1 AND checkout_enabled=0)
 ) THEN RAISE(ABORT,'release_proof_unconfirmed') END;
 END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER bo_release_proof_v1_${op.toLowerCase()} BEFORE ${op} ON bo_release_proof_v1 BEGIN SELECT RAISE(ABORT,'immutable_release_proof'); END`),
 // Include INSERT explicitly: existing opening immutability guards cover UPDATE
 // and DELETE, but INSERT OR REPLACE can otherwise evade DELETE triggers.
 ...['bo_opening_receipt','bo_opening_movements'].flatMap(table=>['INSERT','UPDATE','DELETE'].map(op=>
 `CREATE TRIGGER bo_release_proof_v1_${table}_${op.toLowerCase()} BEFORE ${op} ON ${table}
 WHEN EXISTS(SELECT 1 FROM bo_release_proof_v1 WHERE singleton=1)
 BEGIN SELECT RAISE(ABORT,'sealed_opening_evidence'); END`))
].map(sql=>sql.replace(/\s+/g,' '));
export const releaseSealInsert=`INSERT INTO bo_release_proof_v1(singleton,source_sha,movement_count)
 VALUES(1,?,?)`;
export async function installReleaseSeal(db,{sourceSha,movementCount}){
 if(!/^[a-f0-9]{64}$/.test(sourceSha)||!Number.isSafeInteger(movementCount)||movementCount<1)throw Error('invalid_release_proof_target');
 // No HTTP route. Use only the authorized maintenance workflow with exact
 // production binding, after backup. D1 batch rolls back every DDL on failure.
 return db.batch([...releaseSealSchema.map(q=>db.prepare(q)),db.prepare(releaseSealInsert).bind(sourceSha,movementCount)]);
}
