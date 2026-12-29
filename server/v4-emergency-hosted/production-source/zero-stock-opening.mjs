import {emergencyCheckoutEnabled} from './checkout-emergency.mjs';
// Zero balances are intentionally a placeholder, not a physical stock count.
// During manual recount Admin may save absolute counts (including zero) while
// Checkout remains blocked in both HTTP and database triggers.
export const zeroStockSchema=[
 "CREATE TABLE bo_stock_opening_mode(singleton INTEGER PRIMARY KEY CHECK(singleton=1),mode TEXT NOT NULL CHECK(mode IN('physical_count','zero_pending')),checkout_enabled INTEGER NOT NULL CHECK(checkout_enabled IN(0,1)),owner_uid TEXT NOT NULL,approved_at INTEGER NOT NULL CHECK(approved_at>0))",
 "CREATE TABLE bo_stock_recount_confirmed(product_id TEXT NOT NULL,variant_key TEXT NOT NULL,counted INTEGER NOT NULL CHECK(counted>=0),receipt_id TEXT NOT NULL REFERENCES bo_admin_receipts(id),PRIMARY KEY(product_id,variant_key))",
 "CREATE TRIGGER bo_zero_opening_mode_guard BEFORE INSERT ON bo_stock_opening_mode BEGIN SELECT CASE WHEN NEW.mode='zero_pending' AND (NEW.checkout_enabled<>0 OR NOT EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='frozen') OR EXISTS(SELECT 1 FROM bo_stock WHERE qty<>0) OR EXISTS(SELECT 1 FROM bo_receipts)) THEN RAISE(ABORT,'zero_opening_requires_frozen_empty_stock') END; END;",
 "CREATE TRIGGER bo_zero_opening_checkout_guard BEFORE INSERT ON bo_receipts WHEN EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE mode='zero_pending' AND checkout_enabled=0) BEGIN SELECT RAISE(ABORT,'physical_recount_required'); END;",
 "CREATE TRIGGER bo_recount_apply AFTER INSERT ON bo_admin_receipts WHEN EXISTS(SELECT 1 FROM bo_stock_opening_mode WHERE mode='zero_pending' AND checkout_enabled=0) BEGIN INSERT INTO bo_stock_recount_confirmed(product_id,variant_key,counted,receipt_id) SELECT json_extract(l.value,'$.productId'),json_extract(l.value,'$.variantKey'),CASE WHEN s.version=json_extract(l.value,'$.expectedVersion') THEN s.qty+json_extract(l.value,'$.delta') ELSE s.qty END,NEW.id FROM json_each(NEW.plan,'$.stock') l JOIN bo_stock s ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey') WHERE json_extract(l.value,'$.reason')='physical_sellable_count' ON CONFLICT(product_id,variant_key) DO UPDATE SET counted=excluded.counted,receipt_id=excluded.receipt_id; END;",
 "CREATE TRIGGER bo_zero_opening_no_delete BEFORE DELETE ON bo_stock_opening_mode BEGIN SELECT RAISE(ABORT,'immutable_opening_mode'); END;",
 "CREATE TRIGGER bo_zero_opening_unlock_guard BEFORE UPDATE ON bo_stock_opening_mode BEGIN SELECT CASE WHEN NEW.mode<>OLD.mode OR NEW.owner_uid<>OLD.owner_uid OR NEW.approved_at<>OLD.approved_at OR OLD.mode<>'zero_pending' OR OLD.checkout_enabled<>0 OR NEW.checkout_enabled<>1 OR NOT EXISTS(SELECT 1 FROM bo_release_gate WHERE singleton=1 AND phase='active' AND archive_verified=1 AND writer_fence_verified=1) OR EXISTS(SELECT 1 FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id LEFT JOIN bo_stock_recount_confirmed r ON r.product_id=s.product_id AND r.variant_key=s.variant_key WHERE coalesce(json_extract(d.body,'$.stockArchived'),0)=0 AND r.product_id IS NULL) THEN RAISE(ABORT,'complete_physical_recount_required') END; END;"
];
export async function checkoutEnabled(db){
 return emergencyCheckoutEnabled(db);
}

// Install-only prerequisites refer to the irreversible physical opening flag,
// never the reversible effective checkout availability.
export async function physicalRecountPending(db){
 try{return (await db.prepare("SELECT 1 ready FROM bo_stock_opening_mode WHERE singleton=1 AND mode='zero_pending' AND checkout_enabled=0").first())?.ready===1}catch{return false}
}
