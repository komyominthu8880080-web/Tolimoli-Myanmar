-- Partial physical intake is distinct from financial cancellation/refund.
-- Only inspected sellable units are returned to availability. Damaged units
-- are recorded without increasing stock. Multiple receipts cannot exceed sold units.
CREATE TABLE return_intakes(
 op_id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES return_orders(id),
 expected_version INTEGER NOT NULL, actor_uid TEXT NOT NULL, at_ms INTEGER NOT NULL,
 rows_json TEXT NOT NULL CHECK(json_valid(rows_json) AND json_type(rows_json)='array' AND json_array_length(rows_json) BETWEEN 1 AND 12)
);
CREATE TABLE return_intake_lines(
 op_id TEXT NOT NULL REFERENCES return_intakes(op_id), order_id TEXT NOT NULL REFERENCES return_orders(id),
 product_id TEXT NOT NULL, variant_id TEXT NOT NULL, sellable INTEGER NOT NULL, damaged INTEGER NOT NULL,
 CHECK(typeof(sellable)='integer' AND typeof(damaged)='integer' AND sellable>=0 AND damaged>=0 AND sellable+damaged>0),
 PRIMARY KEY(op_id,product_id,variant_id)
);
CREATE TRIGGER return_intake_immutable_update BEFORE UPDATE ON return_intakes BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER return_intake_immutable_delete BEFORE DELETE ON return_intakes BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER return_intake_line_immutable_update BEFORE UPDATE ON return_intake_lines BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER return_intake_line_immutable_delete BEFORE DELETE ON return_intake_lines BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
-- A subsequent full legacy cancellation must not re-add stock that was
-- already physically received by a partial intake.
CREATE TRIGGER block_full_return_after_intake BEFORE INSERT ON return_receipts
WHEN EXISTS(SELECT 1 FROM return_intakes WHERE order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'return_intake_exists'); END;
CREATE TRIGGER return_intake_apply AFTER INSERT ON return_intakes
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM return_orders WHERE id=NEW.order_id AND version=NEW.expected_version AND (status='delivered' OR (status='packed' AND EXISTS(SELECT 1 FROM release_dispatch_receipts d WHERE d.order_id=NEW.order_id))))
 OR EXISTS(SELECT 1 FROM return_receipts WHERE order_id=NEW.order_id) THEN RAISE(ABORT,'order_changed') END;
 SELECT CASE WHEN EXISTS(
 SELECT 1 FROM json_each(NEW.rows_json) j
 LEFT JOIN return_lines l ON l.order_id=NEW.order_id AND l.product_id=json_extract(j.value,'$.productId') AND l.variant_id=json_extract(j.value,'$.variantId')
 LEFT JOIN return_stock s ON s.product_id=l.product_id AND s.variant_id=l.variant_id
 WHERE l.order_id IS NULL OR s.product_id IS NULL
 OR json_type(j.value,'$.sellable') IS NOT 'integer' OR json_type(j.value,'$.damaged') IS NOT 'integer'
 OR json_extract(j.value,'$.sellable')<0 OR json_extract(j.value,'$.damaged')<0
 OR json_extract(j.value,'$.sellable')+json_extract(j.value,'$.damaged')<=0
 OR json_extract(j.value,'$.sellable')+json_extract(j.value,'$.damaged')+
 COALESCE((SELECT SUM(p.sellable+p.damaged) FROM return_intake_lines p WHERE p.order_id=NEW.order_id AND p.product_id=l.product_id AND p.variant_id=l.variant_id),0)>l.qty
 ) THEN RAISE(ABORT,'return_quantity_exceeds_order') END;
 INSERT INTO return_intake_lines(op_id,order_id,product_id,variant_id,sellable,damaged)
 SELECT NEW.op_id,NEW.order_id,json_extract(value,'$.productId'),json_extract(value,'$.variantId'),json_extract(value,'$.sellable'),json_extract(value,'$.damaged') FROM json_each(NEW.rows_json);
 UPDATE return_stock SET qty=qty+(SELECT l.sellable FROM return_intake_lines l WHERE l.op_id=NEW.op_id AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id)
 WHERE EXISTS(SELECT 1 FROM return_intake_lines l WHERE l.op_id=NEW.op_id AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id AND l.sellable>0);
 INSERT INTO stock_movements(kind,reference,product_id,variant_id,delta,before_qty,after_qty,version,actor_uid,reason,at_ms)
 SELECT 'received_return',NEW.op_id,s.product_id,s.variant_id,l.sellable,s.qty-l.sellable,s.qty,s.version,NEW.actor_uid,'inspected_sellable_return',NEW.at_ms
 FROM return_stock s JOIN return_intake_lines l USING(product_id,variant_id) WHERE l.op_id=NEW.op_id AND l.sellable>0;
 UPDATE return_orders SET version=version+1 WHERE id=NEW.order_id;
END;
-- Metadata can change without writing the old inventory value back. New
-- synthetic products get an explicit zero opening, never arbitrary stock.
ALTER TABLE catalog_info ADD COLUMN supplier TEXT NOT NULL DEFAULT '';
CREATE TABLE catalog_metadata_receipts(
 op_id TEXT PRIMARY KEY, product_id TEXT NOT NULL, expected_version INTEGER NOT NULL,
 title TEXT NOT NULL, supplier TEXT NOT NULL, actor_uid TEXT NOT NULL, at_ms INTEGER NOT NULL
);
CREATE TRIGGER catalog_metadata_apply AFTER INSERT ON catalog_metadata_receipts
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM catalog_info WHERE product_id=NEW.product_id AND version=NEW.expected_version)
 THEN RAISE(ABORT,'catalog_changed') END;
 UPDATE catalog_info SET title=NEW.title,supplier=NEW.supplier,version=version+1 WHERE product_id=NEW.product_id;
END;
CREATE TRIGGER catalog_metadata_immutable_update BEFORE UPDATE ON catalog_metadata_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER catalog_metadata_immutable_delete BEFORE DELETE ON catalog_metadata_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
-- Do not equate packed to physically handed to the carrier. A dispatch
-- receipt prevents ordinary cancellation from releasing inventory.
CREATE TABLE release_dispatch_receipts(
 order_id TEXT PRIMARY KEY REFERENCES return_orders(id),
 expected_version INTEGER NOT NULL, actor_uid TEXT NOT NULL, at_ms INTEGER NOT NULL
);
CREATE TRIGGER dispatch_apply BEFORE INSERT ON release_dispatch_receipts
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM return_orders WHERE id=NEW.order_id AND version=NEW.expected_version AND status='packed')
 THEN RAISE(ABORT,'dispatch_order_changed') END;
 UPDATE return_orders SET version=version+1 WHERE id=NEW.order_id;
END;
CREATE TRIGGER dispatch_no_update BEFORE UPDATE ON release_dispatch_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER dispatch_no_delete BEFORE DELETE ON release_dispatch_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER dispatched_cancel_guard BEFORE INSERT ON return_receipts
WHEN EXISTS(SELECT 1 FROM release_dispatch_receipts WHERE order_id=NEW.order_id) AND NEW.received<>1
BEGIN SELECT RAISE(ABORT,'physical_return_required'); END;

DROP TRIGGER apply_confirmed_return;
CREATE TRIGGER apply_confirmed_return BEFORE INSERT ON return_receipts
BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM return_intakes WHERE order_id=NEW.order_id) THEN RAISE(ABORT,'return_intake_exists') END;
  SELECT CASE WHEN NEW.received=1 AND ((SELECT status FROM return_orders WHERE id=NEW.order_id)<>'delivered' AND NOT EXISTS(SELECT 1 FROM release_dispatch_receipts WHERE order_id=NEW.order_id)) THEN RAISE(ABORT,'order_changed') END;
  SELECT CASE WHEN ((SELECT status FROM return_orders WHERE id=NEW.order_id)='delivered' OR EXISTS(SELECT 1 FROM release_dispatch_receipts WHERE order_id=NEW.order_id)) AND NEW.received<>1 THEN RAISE(ABORT,'physical_return_required') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM return_receipts WHERE order_id = NEW.order_id)
    THEN RAISE(ABORT, 'return_already_applied') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM return_orders WHERE id = NEW.order_id AND version = NEW.expected_version
      AND status IN ('pending','packed','delivered'))
    THEN RAISE(ABORT, 'order_changed') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM return_lines WHERE order_id=NEW.order_id) OR EXISTS (
    SELECT 1 FROM return_lines l LEFT JOIN return_stock s
      ON s.product_id=l.product_id AND s.variant_id=l.variant_id
    WHERE l.order_id=NEW.order_id AND s.product_id IS NULL)
    THEN RAISE(ABORT, 'stock_mapping_missing') END;
  UPDATE return_stock SET qty = qty + (
    SELECT l.qty FROM return_lines l WHERE l.order_id=NEW.order_id
      AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id)
  WHERE EXISTS (SELECT 1 FROM return_lines l WHERE l.order_id=NEW.order_id
      AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id);
  UPDATE return_orders SET status='cancelled', version=version+1 WHERE id=NEW.order_id;
END;
