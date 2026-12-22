CREATE TABLE release_pack_receipts(
 order_id TEXT PRIMARY KEY REFERENCES return_orders(id),
 expected_version INTEGER NOT NULL CHECK(expected_version>=0),
 actor_uid TEXT NOT NULL CHECK(length(actor_uid) BETWEEN 8 AND 128),
 at_ms INTEGER NOT NULL CHECK(at_ms>0)
);
CREATE TRIGGER release_pack_transition BEFORE INSERT ON release_pack_receipts
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM return_orders WHERE id=NEW.order_id AND status='pending' AND version=NEW.expected_version)
   THEN RAISE(ABORT,'packing_order_changed') END;
 UPDATE return_orders SET status='packed',version=version+1 WHERE id=NEW.order_id;
END;
CREATE TRIGGER release_pack_no_update BEFORE UPDATE ON release_pack_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
CREATE TRIGGER release_pack_no_delete BEFORE DELETE ON release_pack_receipts BEGIN SELECT RAISE(ABORT,'receipt_is_append_only'); END;
