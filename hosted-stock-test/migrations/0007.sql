-- Local synthetic Wallet only. No production account or payment data.
CREATE TABLE qa_wallet_accounts(
 uid TEXT PRIMARY KEY,
 balance INTEGER NOT NULL CHECK(typeof(balance)='integer' AND balance BETWEEN 0 AND 9007199254740991),
 version INTEGER NOT NULL DEFAULT 0 CHECK(typeof(version)='integer' AND version BETWEEN 0 AND 9007199254740991)
);
CREATE TABLE qa_wallet_events(
 order_id TEXT NOT NULL REFERENCES checkout_receipts(order_id),
 kind TEXT NOT NULL CHECK(kind IN ('debit','refund')),
 uid TEXT NOT NULL REFERENCES qa_wallet_accounts(uid),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 PRIMARY KEY(order_id,kind)
);
CREATE TRIGGER qa_wallet_event_no_update BEFORE UPDATE ON qa_wallet_events
BEGIN SELECT RAISE(ABORT,'wallet_event_is_append_only'); END;
CREATE TRIGGER qa_wallet_event_no_delete BEFORE DELETE ON qa_wallet_events
BEGIN SELECT RAISE(ABORT,'wallet_event_is_append_only'); END;
-- AFTER runs within the same SQL statement as the stock and order writes.
CREATE TRIGGER qa_wallet_debit AFTER INSERT ON checkout_receipts
WHEN CASE WHEN json_valid(NEW.intent) THEN json_type(NEW.intent,'$.receipt.walletApplied') IS NOT NULL ELSE 0 END
BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM qa_wallet_accounts
  WHERE uid=NEW.shopper_uid
   AND version=json_extract(NEW.intent,'$.receipt.walletVersion')
   AND json_type(NEW.intent,'$.receipt.walletApplied')='integer'
   AND json_extract(NEW.intent,'$.receipt.walletApplied') BETWEEN 1 AND balance
 ) THEN RAISE(ABORT,'wallet_changed') END;
 UPDATE qa_wallet_accounts
  SET balance=balance-json_extract(NEW.intent,'$.receipt.walletApplied'), version=version+1
  WHERE uid=NEW.shopper_uid;
 INSERT INTO qa_wallet_events(order_id,kind,uid,amount)
  VALUES(NEW.order_id,'debit',NEW.shopper_uid,json_extract(NEW.intent,'$.receipt.walletApplied'));
END;
-- The individual and bulk cancel paths both insert this receipt.
CREATE TRIGGER qa_wallet_refund AFTER INSERT ON return_receipts
WHEN EXISTS(SELECT 1 FROM qa_wallet_events WHERE order_id=NEW.order_id AND kind='debit')
BEGIN
 INSERT INTO qa_wallet_events(order_id,kind,uid,amount)
  SELECT order_id,'refund',uid,amount FROM qa_wallet_events WHERE order_id=NEW.order_id AND kind='debit';
 UPDATE qa_wallet_accounts
  SET balance=balance+(SELECT amount FROM qa_wallet_events WHERE order_id=NEW.order_id AND kind='debit'),version=version+1
  WHERE uid=(SELECT uid FROM qa_wallet_events WHERE order_id=NEW.order_id AND kind='debit');
END;
