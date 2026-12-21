PRAGMA foreign_keys = ON;
CREATE TABLE return_orders (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('pending','packed','delivered','cancelled')),
  version INTEGER NOT NULL CHECK (version >= 0)
);
CREATE TABLE return_lines (
  order_id TEXT NOT NULL REFERENCES return_orders(id),
  product_id TEXT NOT NULL,
  variant_id TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL CHECK (typeof(qty)='integer' AND qty BETWEEN 1 AND 1000000),
  PRIMARY KEY (order_id, product_id, variant_id)
);
CREATE TABLE return_stock (
  product_id TEXT NOT NULL,
  variant_id TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL CHECK (typeof(qty)='integer' AND qty BETWEEN 0 AND 9007199254740991),
  PRIMARY KEY (product_id, variant_id)
);
CREATE TABLE return_receipts (
  order_id TEXT PRIMARY KEY REFERENCES return_orders(id),
  expected_version INTEGER NOT NULL CHECK (expected_version >= 0),
  actor_uid TEXT NOT NULL CHECK (length(actor_uid) BETWEEN 8 AND 128),
  at_ms INTEGER NOT NULL CHECK (typeof(at_ms)='integer' AND at_ms > 0)
);
CREATE TRIGGER apply_confirmed_return BEFORE INSERT ON return_receipts
BEGIN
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
CREATE TRIGGER prevent_reopen_after_restock BEFORE UPDATE OF status ON return_orders
WHEN OLD.status='cancelled' AND NEW.status<>'cancelled'
  AND EXISTS(SELECT 1 FROM return_receipts WHERE order_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'reopen_requires_stock_deduction');
END;
CREATE TRIGGER prevent_return_receipt_updates BEFORE UPDATE ON return_receipts
BEGIN SELECT RAISE(ABORT, 'receipt_is_append_only'); END;
CREATE TRIGGER prevent_return_receipt_deletes BEFORE DELETE ON return_receipts
BEGIN SELECT RAISE(ABORT, 'receipt_is_append_only'); END;