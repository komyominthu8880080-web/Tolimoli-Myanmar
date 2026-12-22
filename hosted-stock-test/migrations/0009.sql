-- QA-only stock movement ledger. Opening quantities are recorded system balances,
-- not proof of historical physical counts or previously returned goods.
ALTER TABLE stock_adjustment_receipts ADD COLUMN reason TEXT NOT NULL DEFAULT 'legacy_test_adjustment';
ALTER TABLE return_receipts ADD COLUMN received INTEGER NOT NULL DEFAULT 0 CHECK(received IN(0,1));
CREATE TABLE stock_opening(
 product_id TEXT NOT NULL, variant_id TEXT NOT NULL, qty INTEGER NOT NULL, version INTEGER NOT NULL,
 PRIMARY KEY(product_id,variant_id)
);
INSERT INTO stock_opening SELECT product_id,variant_id,qty,version FROM return_stock;
CREATE TABLE stock_movements(
 seq INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN('checkout','cancel','received_return','adjustment','physical_count')),
 reference TEXT NOT NULL, product_id TEXT NOT NULL, variant_id TEXT NOT NULL,
 delta INTEGER NOT NULL CHECK(typeof(delta)='integer' AND delta<>0),
 before_qty INTEGER NOT NULL CHECK(before_qty>=0), after_qty INTEGER NOT NULL CHECK(after_qty>=0),
 version INTEGER NOT NULL CHECK(version>0), actor_uid TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 240), at_ms INTEGER NOT NULL,
 CHECK(after_qty=before_qty+delta),
 UNIQUE(kind,reference,product_id,variant_id), UNIQUE(product_id,variant_id,version)
);
CREATE TRIGGER stock_movement_no_update BEFORE UPDATE ON stock_movements BEGIN SELECT RAISE(ABORT,'movement_is_append_only'); END;
CREATE TRIGGER stock_movement_no_delete BEFORE DELETE ON stock_movements BEGIN SELECT RAISE(ABORT,'movement_is_append_only'); END;
CREATE TRIGGER stock_opening_no_update BEFORE UPDATE ON stock_opening BEGIN SELECT RAISE(ABORT,'opening_is_append_only'); END;
CREATE TRIGGER stock_opening_no_delete BEFORE DELETE ON stock_opening BEGIN SELECT RAISE(ABORT,'opening_is_append_only'); END;
-- A recorded order may reserve stock; a dispatched order must not be treated
-- as sellable merely because its status is being changed.
DROP TRIGGER apply_confirmed_return;
CREATE TRIGGER apply_confirmed_return BEFORE INSERT ON return_receipts
BEGIN
  SELECT CASE WHEN NEW.received=1 AND (SELECT status FROM return_orders WHERE id=NEW.order_id)<>'delivered' THEN RAISE(ABORT,'order_changed') END;
  SELECT CASE WHEN (SELECT status FROM return_orders WHERE id=NEW.order_id)='delivered' AND NEW.received<>1 THEN RAISE(ABORT,'physical_return_required') END;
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
-- Receipt INSERT and stock movement log succeed or roll back together.
CREATE TRIGGER stock_log_checkout AFTER INSERT ON checkout_receipts
BEGIN
 INSERT INTO stock_movements(kind,reference,product_id,variant_id,delta,before_qty,after_qty,version,actor_uid,reason,at_ms)
 SELECT 'checkout',NEW.order_id,s.product_id,s.variant_id,-l.qty,s.qty+l.qty,s.qty,s.version,NEW.shopper_uid,'order_reservation',NEW.at_ms
 FROM return_stock s JOIN return_lines l USING(product_id,variant_id) WHERE l.order_id=NEW.order_id;
END;
CREATE TRIGGER stock_log_return AFTER INSERT ON return_receipts
BEGIN
 INSERT INTO stock_movements(kind,reference,product_id,variant_id,delta,before_qty,after_qty,version,actor_uid,reason,at_ms)
 SELECT CASE NEW.received WHEN 1 THEN 'received_return' ELSE 'cancel' END,NEW.order_id,s.product_id,s.variant_id,l.qty,s.qty-l.qty,s.qty,s.version,NEW.actor_uid,
 CASE NEW.received WHEN 1 THEN 'physical_return_sellable_confirmed' ELSE 'release_reserved_stock' END,NEW.at_ms
 FROM return_stock s JOIN return_lines l USING(product_id,variant_id) WHERE l.order_id=NEW.order_id;
END;
CREATE TRIGGER stock_log_adjust AFTER INSERT ON stock_adjustment_receipts
BEGIN
 INSERT INTO stock_movements(kind,reference,product_id,variant_id,delta,before_qty,after_qty,version,actor_uid,reason,at_ms)
 SELECT CASE WHEN EXISTS(SELECT 1 FROM release_admin_batches b WHERE b.kind='stock_import' AND substr(NEW.op_id,1,length(b.op_id)+5)=b.op_id||':row:') THEN 'physical_count' ELSE 'adjustment' END,
 NEW.op_id,s.product_id,s.variant_id,NEW.delta,s.qty-NEW.delta,s.qty,s.version,NEW.actor_uid,
 CASE WHEN EXISTS(SELECT 1 FROM release_admin_batches b WHERE b.kind='stock_import' AND substr(NEW.op_id,1,length(b.op_id)+5)=b.op_id||':row:') THEN 'physical_sellable_count' ELSE NEW.reason END,NEW.at_ms
 FROM return_stock s WHERE s.product_id=NEW.product_id AND s.variant_id=NEW.variant_id;
END;
-- Missing or bypassed mutations are detectable; do not pretend the prior
-- inventory was reconciled. A new product must have explicit opening evidence.
CREATE VIEW stock_ledger_integrity AS
 SELECT s.product_id,s.variant_id,s.qty,s.version,o.qty opening_qty,o.version opening_version,
 COALESCE(SUM(m.delta),0) movement_delta,COUNT(m.seq) movement_count,
 CASE WHEN o.product_id IS NOT NULL AND s.qty=o.qty+COALESCE(SUM(m.delta),0)
 AND s.version=o.version+COUNT(m.seq)
 AND NOT EXISTS(SELECT 1 FROM stock_movements k WHERE k.product_id=s.product_id AND k.variant_id=s.variant_id AND
  (k.version<=o.version OR k.version>s.version OR k.before_qty<>o.qty+COALESCE((SELECT SUM(p.delta) FROM stock_movements p WHERE p.product_id=k.product_id AND p.variant_id=k.variant_id AND p.version<k.version),0)))
 THEN 1 ELSE 0 END AS matched
 FROM return_stock s LEFT JOIN stock_opening o USING(product_id,variant_id) LEFT JOIN stock_movements m USING(product_id,variant_id)
 GROUP BY s.product_id,s.variant_id
 UNION ALL SELECT o.product_id,o.variant_id,NULL,NULL,o.qty,o.version,0,0,0 FROM stock_opening o
 LEFT JOIN return_stock s USING(product_id,variant_id) WHERE s.product_id IS NULL;

CREATE TRIGGER stock_movement_chain BEFORE INSERT ON stock_movements
BEGIN
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM stock_opening o WHERE o.product_id=NEW.product_id AND o.variant_id=NEW.variant_id
 AND NEW.before_qty=COALESCE((SELECT after_qty FROM stock_movements m WHERE m.product_id=NEW.product_id AND m.variant_id=NEW.variant_id ORDER BY version DESC LIMIT 1),o.qty)
 AND NEW.version=1+COALESCE((SELECT MAX(version) FROM stock_movements m WHERE m.product_id=NEW.product_id AND m.variant_id=NEW.variant_id),o.version))
 THEN RAISE(ABORT,'stock_ledger_unmatched') END;
END;
