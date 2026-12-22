ALTER TABLE return_stock ADD COLUMN version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0);
CREATE TRIGGER stock_version_after_qty AFTER UPDATE OF qty ON return_stock
WHEN OLD.qty<>NEW.qty
BEGIN
  UPDATE return_stock SET version=OLD.version+1 WHERE product_id=NEW.product_id AND variant_id=NEW.variant_id;
END;
CREATE TABLE catalog_info (
  product_id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  version INTEGER NOT NULL DEFAULT 0 CHECK (version>=0)
);
CREATE TABLE checkout_receipts (
  order_id TEXT PRIMARY KEY REFERENCES return_orders(id),
  shopper_uid TEXT NOT NULL,
  cart TEXT NOT NULL CHECK (json_valid(cart) AND json_type(cart)='array' AND json_array_length(cart) BETWEEN 1 AND 100),
  at_ms INTEGER NOT NULL CHECK(typeof(at_ms)='integer' AND at_ms>0)
);
CREATE TRIGGER checkout_reserve BEFORE INSERT ON checkout_receipts
BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM return_orders WHERE id=NEW.order_id)
    THEN RAISE(ABORT,'order_exists') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.cart) i LEFT JOIN return_stock s
      ON s.product_id=json_extract(i.value,'$.productId') AND s.variant_id=json_extract(i.value,'$.variantId')
    WHERE s.product_id IS NULL OR json_type(i.value,'$.qty') IS NOT 'integer'
       OR json_extract(i.value,'$.qty') NOT BETWEEN 1 AND 1000000
       OR s.qty<json_extract(i.value,'$.qty')
  ) THEN RAISE(ABORT,'stock_unavailable') END;
  INSERT INTO return_orders(id,status,version) VALUES(NEW.order_id,'pending',0);
  INSERT INTO return_lines(order_id,product_id,variant_id,qty)
  SELECT NEW.order_id,json_extract(value,'$.productId'),json_extract(value,'$.variantId'),json_extract(value,'$.qty')
  FROM json_each(NEW.cart);
  UPDATE return_stock SET qty=qty-(
    SELECT l.qty FROM return_lines l WHERE l.order_id=NEW.order_id
      AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id)
  WHERE EXISTS(SELECT 1 FROM return_lines l WHERE l.order_id=NEW.order_id
      AND l.product_id=return_stock.product_id AND l.variant_id=return_stock.variant_id);
END;
CREATE TABLE stock_adjustment_receipts (
  op_id TEXT PRIMARY KEY, product_id TEXT NOT NULL, variant_id TEXT NOT NULL,
  delta INTEGER NOT NULL CHECK(typeof(delta)='integer' AND delta BETWEEN -1000000 AND 1000000 AND delta<>0),
  expected_version INTEGER NOT NULL, actor_uid TEXT NOT NULL,
  at_ms INTEGER NOT NULL CHECK(typeof(at_ms)='integer' AND at_ms>0)
);
CREATE TRIGGER stock_adjustment_apply BEFORE INSERT ON stock_adjustment_receipts
BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM stock_adjustment_receipts WHERE op_id=NEW.op_id)
    THEN RAISE(ABORT,'adjustment_exists') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM return_stock WHERE product_id=NEW.product_id AND variant_id=NEW.variant_id
      AND version=NEW.expected_version AND qty+NEW.delta BETWEEN 0 AND 9007199254740991
  ) THEN RAISE(ABORT,'stock_changed') END;
  UPDATE return_stock SET qty=qty+NEW.delta WHERE product_id=NEW.product_id AND variant_id=NEW.variant_id;
END;
CREATE TRIGGER checkout_receipt_no_update BEFORE UPDATE ON checkout_receipts
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER checkout_receipt_no_delete BEFORE DELETE ON checkout_receipts
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER stock_adjustment_no_update BEFORE UPDATE ON stock_adjustment_receipts
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER stock_adjustment_no_delete BEFORE DELETE ON stock_adjustment_receipts
BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;