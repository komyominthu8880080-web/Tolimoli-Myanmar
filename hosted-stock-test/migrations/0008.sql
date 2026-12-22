CREATE TABLE qa_vip_profiles(
 uid TEXT PRIMARY KEY, bps INTEGER NOT NULL CHECK(bps BETWEEN 0 AND 10000),
 free_delivery INTEGER NOT NULL CHECK(free_delivery IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0)
);
CREATE TABLE qa_coupon_policy(
 code TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('percent_items','fixed_items','fixed_delivery')),
 value INTEGER NOT NULL CHECK(typeof(value)='integer' AND value BETWEEN 1 AND 1000000 AND (kind<>'percent_items' OR value<=10000)),
 paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
 expires_at INTEGER NOT NULL, max_uses INTEGER NOT NULL CHECK(max_uses>0),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0)
);
CREATE TABLE qa_coupon_uses(
 order_id TEXT PRIMARY KEY REFERENCES checkout_receipts(order_id),
 code TEXT NOT NULL REFERENCES qa_coupon_policy(code)
);
CREATE INDEX qa_coupon_uses_code ON qa_coupon_uses(code);
CREATE TRIGGER qa_coupon_use_no_update BEFORE UPDATE ON qa_coupon_uses
BEGIN SELECT RAISE(ABORT,'coupon_use_is_append_only'); END;
CREATE TRIGGER qa_coupon_use_no_delete BEFORE DELETE ON qa_coupon_uses
BEGIN SELECT RAISE(ABORT,'coupon_use_is_append_only'); END;
CREATE TRIGGER qa_benefits_commit AFTER INSERT ON checkout_receipts
WHEN CASE WHEN json_valid(NEW.intent) THEN json_type(NEW.intent,'$.benefits')='object' ELSE 0 END
BEGIN
 SELECT CASE WHEN json_type(NEW.intent,'$.benefits.vip')='object' AND NOT EXISTS (
  SELECT 1 FROM qa_vip_profiles
  WHERE uid=NEW.shopper_uid AND revision=json_extract(NEW.intent,'$.benefits.vip.revision')
   AND bps=json_extract(NEW.intent,'$.benefits.vip.bps')
   AND free_delivery=json_extract(NEW.intent,'$.benefits.vip.freeDelivery')
 ) THEN RAISE(ABORT,'benefits_changed') END;
 SELECT CASE WHEN json_type(NEW.intent,'$.benefits.vip')='null'
  AND EXISTS (SELECT 1 FROM qa_vip_profiles WHERE uid=NEW.shopper_uid)
  THEN RAISE(ABORT,'benefits_changed') END;
 SELECT CASE WHEN json_type(NEW.intent,'$.benefits.coupon')='object' AND NOT EXISTS (
  SELECT 1 FROM qa_coupon_policy c
  WHERE c.code=json_extract(NEW.intent,'$.benefits.coupon.code')
   AND c.kind=json_extract(NEW.intent,'$.benefits.coupon.kind')
   AND c.value=json_extract(NEW.intent,'$.benefits.coupon.value')
   AND c.revision=json_extract(NEW.intent,'$.benefits.coupon.revision')
   AND c.paused=0 AND c.expires_at>NEW.at_ms
   AND (SELECT count(*) FROM qa_coupon_uses u WHERE u.code=c.code)<c.max_uses
 ) THEN RAISE(ABORT,'coupon_unavailable') END;
 INSERT INTO qa_coupon_uses(order_id,code)
 SELECT NEW.order_id,json_extract(NEW.intent,'$.benefits.coupon.code')
 WHERE json_type(NEW.intent,'$.benefits.coupon')='object';
END;
