-- Local release rehearsal only. Batch header and all child receipts share
-- one SQLite statement, so any failed guard rolls back every row.
CREATE TABLE release_admin_batches(
  op_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('bulk_cancel','stock_import')),
  actor_uid TEXT NOT NULL CHECK(length(actor_uid) BETWEEN 8 AND 128),
  rows_json TEXT NOT NULL CHECK(json_valid(rows_json) AND json_type(rows_json)='array' AND json_array_length(rows_json) BETWEEN 1 AND 12),
  at_ms INTEGER NOT NULL CHECK(typeof(at_ms)='integer' AND at_ms>0)
);
CREATE TRIGGER release_admin_batch_no_update BEFORE UPDATE ON release_admin_batches
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER release_admin_batch_no_delete BEFORE DELETE ON release_admin_batches
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER release_bulk_cancel AFTER INSERT ON release_admin_batches
WHEN NEW.kind='bulk_cancel'
BEGIN
  INSERT INTO return_receipts(order_id,expected_version,actor_uid,at_ms)
  SELECT json_extract(j.value,'$.orderId'), json_extract(j.value,'$.version'), NEW.actor_uid, NEW.at_ms
  FROM json_each(NEW.rows_json) j;
END;
CREATE TRIGGER release_stock_sheet AFTER INSERT ON release_admin_batches
WHEN NEW.kind='stock_import'
BEGIN
  SELECT CASE WHEN EXISTS(
    SELECT 1 FROM json_each(NEW.rows_json) j
    LEFT JOIN return_stock s ON s.product_id=json_extract(j.value,'$.productId')
                            AND s.variant_id=json_extract(j.value,'$.variantId')
    WHERE s.product_id IS NULL OR s.version<>json_extract(j.value,'$.version')
        OR json_type(j.value,'$.counted') IS NOT 'integer'
        OR json_extract(j.value,'$.counted') NOT BETWEEN 0 AND 1000000
        OR abs(json_extract(j.value,'$.counted')-s.qty)>1000000
  ) THEN RAISE(ABORT,'stock_snapshot_changed') END;
  INSERT INTO stock_adjustment_receipts(op_id,product_id,variant_id,delta,expected_version,actor_uid,at_ms)
  SELECT NEW.op_id||':row:'||j.key,s.product_id,s.variant_id,json_extract(j.value,'$.counted')-s.qty,s.version,NEW.actor_uid,NEW.at_ms
    FROM json_each(NEW.rows_json) j
    JOIN return_stock s ON s.product_id=json_extract(j.value,'$.productId')
                       AND s.variant_id=json_extract(j.value,'$.variantId')
   WHERE s.qty<>json_extract(j.value,'$.counted');
END;
