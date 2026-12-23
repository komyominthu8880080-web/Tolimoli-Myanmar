CREATE TABLE bo_scope(marker TEXT PRIMARY KEY CHECK(marker='tolimoli-business-rehearsal-v1'));
CREATE TABLE bo_release_gate(singleton INTEGER PRIMARY KEY CHECK(singleton=1),phase TEXT NOT NULL CHECK(phase IN('frozen','active')),source_sha TEXT NOT NULL CHECK(length(source_sha)=64),archive_verified INTEGER NOT NULL CHECK(archive_verified IN(0,1)),writer_fence_verified INTEGER NOT NULL CHECK(writer_fence_verified IN(0,1)));
CREATE TABLE bo_documents(
 kind TEXT NOT NULL CHECK(kind IN('config','product','combo','member','coupon')),
 key TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>=0), body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(kind,key)
);
CREATE TABLE bo_stock(
 product_id TEXT NOT NULL, variant_key TEXT NOT NULL, qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty BETWEEN 0 AND 1000000),
 version INTEGER NOT NULL CHECK(version>=0), PRIMARY KEY(product_id,variant_key)
);
CREATE TABLE bo_orders(id TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)), historical INTEGER NOT NULL CHECK(historical IN(0,1)));
CREATE TABLE bo_receipts(
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, intent TEXT NOT NULL CHECK(json_valid(intent)),
 order_json TEXT NOT NULL CHECK(json_valid(order_json)), guards TEXT NOT NULL CHECK(json_valid(guards) AND json_type(guards)='array'),
 demand TEXT NOT NULL CHECK(json_valid(demand) AND json_type(demand)='array' AND json_array_length(demand) BETWEEN 1 AND 100),
 finance TEXT NOT NULL CHECK(json_valid(finance)), at_ms INTEGER NOT NULL CHECK(at_ms>0), proof_data TEXT CHECK(proof_data IS NULL OR length(proof_data)<=955736)
);
CREATE UNIQUE INDEX bo_proof_digest_unique ON bo_receipts(json_extract(order_json,'$.paymentProof.digest')) WHERE json_extract(order_json,'$.paymentProof.digest') IS NOT NULL;
CREATE UNIQUE INDEX bo_proof_reference_unique ON bo_receipts(upper(json_extract(order_json,'$.paymentProof.reference'))) WHERE coalesce(json_extract(order_json,'$.paymentProof.reference'),'')<>'';
CREATE TRIGGER bo_proof_guard BEFORE INSERT ON bo_receipts BEGIN SELECT CASE WHEN (json_extract(NEW.order_json,'$.payment')='COD' AND NEW.proof_data IS NOT NULL) OR (json_extract(NEW.order_json,'$.payment')<>'COD' AND (NEW.proof_data IS NULL OR length(json_extract(NEW.order_json,'$.paymentProof.digest'))<>64 OR json_extract(NEW.order_json,'$.paymentProof.digest') IS NULL)) THEN RAISE(ABORT,'payment_proof_required') END; SELECT CASE WHEN NEW.proof_data IS NOT NULL AND (SELECT coalesce(sum(length(proof_data)),0) FROM bo_receipts)+length(NEW.proof_data)>134217728 THEN RAISE(ABORT,'private_proof_capacity') END; END;
CREATE TABLE bo_movements(
 receipt_id TEXT NOT NULL REFERENCES bo_receipts(id), product_id TEXT NOT NULL,variant_key TEXT NOT NULL,
 before_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL,version INTEGER NOT NULL,
 PRIMARY KEY(receipt_id,product_id,variant_key), CHECK(before_qty>after_qty AND after_qty>=0)
);
CREATE TRIGGER bo_apply_checkout AFTER INSERT ON bo_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts)) THEN RAISE(ABORT,'release_not_active') END;
 SELECT CASE WHEN (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-business-rehearsal-v1')<>1 THEN RAISE(ABORT,'wrong_scope') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_orders WHERE id=NEW.id) THEN RAISE(ABORT,'order_exists') END;
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM json_each(NEW.guards) g LEFT JOIN bo_documents d
  ON d.kind=json_extract(g.value,'$.kind') AND d.key=json_extract(g.value,'$.key')
  WHERE d.key IS NULL OR d.version<>json_extract(g.value,'$.version')
 ) THEN RAISE(ABORT,'quote_changed') END;
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM json_each(NEW.demand) l LEFT JOIN bo_stock s
  ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey')
  WHERE s.product_id IS NULL OR json_type(l.value,'$.qty')<>'integer' OR json_extract(l.value,'$.qty')<=0
    OR s.qty<json_extract(l.value,'$.qty')
 ) THEN RAISE(ABORT,'stock_unavailable') END;
 SELECT CASE WHEN EXISTS(
 SELECT 1 FROM json_each(NEW.demand) GROUP BY json_extract(value,'$.productId'),json_extract(value,'$.variantKey') HAVING count(*)>1
 ) THEN RAISE(ABORT,'duplicate_demand') END;
 SELECT CASE WHEN json_extract(NEW.finance,'$.memberCode') IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM bo_documents WHERE kind='member' AND key=json_extract(NEW.finance,'$.memberCode')
 AND json_extract(body,'$.walletCredit')>=json_extract(NEW.finance,'$.walletUsed') AND json_extract(body,'$.points')>=json_extract(NEW.finance,'$.pointsUsed')
 ) THEN RAISE(ABORT,'balance_changed') END;
 SELECT CASE WHEN json_extract(NEW.finance,'$.couponKey') IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM bo_documents WHERE kind='coupon' AND key=json_extract(NEW.finance,'$.couponKey')
 AND coalesce(json_extract(body,'$.used'),json_extract(body,'$.usedCount'),0)=json_extract(NEW.finance,'$.couponUsedBefore')
 AND (json_extract(body,'$.limit')=0 OR coalesce(json_extract(body,'$.used'),json_extract(body,'$.usedCount'),0)<json_extract(body,'$.limit'))
 ) THEN RAISE(ABORT,'coupon_changed') END;
 INSERT INTO bo_orders(id,body,historical) VALUES(NEW.id,NEW.order_json,0);
 INSERT INTO bo_movements(receipt_id,product_id,variant_key,before_qty,after_qty,version)
 SELECT NEW.id,s.product_id,s.variant_key,s.qty,s.qty-json_extract(l.value,'$.qty'),s.version+1
 FROM json_each(NEW.demand) l JOIN bo_stock s ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey');
 UPDATE bo_stock SET qty=(SELECT after_qty FROM bo_movements WHERE receipt_id=NEW.id AND product_id=bo_stock.product_id AND variant_key=bo_stock.variant_key),
 version=version+1
 WHERE (product_id,variant_key) IN (SELECT product_id,variant_key FROM bo_movements WHERE receipt_id=NEW.id);
 UPDATE bo_documents SET body=json_set(body,'$.walletCredit',json_extract(body,'$.walletCredit')-json_extract(NEW.finance,'$.walletUsed'),
 '$.points',json_extract(body,'$.points')-json_extract(NEW.finance,'$.pointsUsed')),version=version+1
 WHERE kind='member' AND key=json_extract(NEW.finance,'$.memberCode') AND (json_extract(NEW.finance,'$.walletUsed')>0 OR json_extract(NEW.finance,'$.pointsUsed')>0);
 UPDATE bo_documents SET body=CASE WHEN json_type(body,'$.usedCount') IS NULL THEN json_set(body,'$.used',json_extract(NEW.finance,'$.couponUsedBefore')+1)
 ELSE json_set(body,'$.used',json_extract(NEW.finance,'$.couponUsedBefore')+1,'$.usedCount',json_extract(NEW.finance,'$.couponUsedBefore')+1) END,version=version+1
 WHERE kind='coupon' AND key=json_extract(NEW.finance,'$.couponKey');
END;
CREATE TRIGGER bo_receipt_no_update BEFORE UPDATE ON bo_receipts BEGIN SELECT RAISE(ABORT,'immutable_receipt'); END;
CREATE TRIGGER bo_receipt_no_delete BEFORE DELETE ON bo_receipts BEGIN SELECT RAISE(ABORT,'immutable_receipt'); END;
CREATE TRIGGER bo_movement_no_update BEFORE UPDATE ON bo_movements BEGIN SELECT RAISE(ABORT,'immutable_movement'); END;
CREATE TRIGGER bo_movement_no_delete BEFORE DELETE ON bo_movements BEGIN SELECT RAISE(ABORT,'immutable_movement'); END;
CREATE TABLE bo_order_state(id TEXT PRIMARY KEY REFERENCES bo_orders(id),status TEXT NOT NULL CHECK(status IN('pending','packed','dispatched','delivered','settled','cancelled')),version INTEGER NOT NULL CHECK(version>=0),received TEXT NOT NULL CHECK(json_valid(received)));
INSERT INTO bo_order_state SELECT id,'pending',0,'[]' FROM bo_orders WHERE historical=0;
CREATE TRIGGER bo_new_order_state AFTER INSERT ON bo_orders WHEN NEW.historical=0 BEGIN
 INSERT INTO bo_order_state VALUES(NEW.id,'pending',0,'[]');
END;
CREATE TABLE bo_admin_receipts(id TEXT PRIMARY KEY,uid TEXT NOT NULL,intent TEXT NOT NULL CHECK(json_valid(intent)),plan TEXT NOT NULL CHECK(json_valid(plan)),result TEXT NOT NULL CHECK(json_valid(result)),at_ms INTEGER NOT NULL CHECK(at_ms>0));
CREATE TABLE bo_admin_movements(receipt_id TEXT NOT NULL REFERENCES bo_admin_receipts(id),product_id TEXT NOT NULL,variant_key TEXT NOT NULL,before_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL,version INTEGER NOT NULL,reason TEXT NOT NULL,PRIMARY KEY(receipt_id,product_id,variant_key),CHECK(before_qty>=0 AND after_qty>=0 AND before_qty<>after_qty));
CREATE TRIGGER bo_admin_apply AFTER INSERT ON bo_admin_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_release_gate g JOIN bo_opening_receipt r ON r.singleton=1 AND r.source_sha=g.source_sha WHERE g.singleton=1 AND g.phase='active' AND g.archive_verified=1 AND g.writer_fence_verified=1 AND json_array_length(r.counts)>0 AND (SELECT COUNT(*) FROM bo_opening_movements)=json_array_length(r.counts)) THEN RAISE(ABORT,'release_not_active') END;
 SELECT CASE WHEN (SELECT count(*) FROM bo_scope WHERE marker='tolimoli-business-rehearsal-v1')<>1 THEN RAISE(ABORT,'wrong_scope') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_receipts WHERE id=NEW.id) THEN RAISE(ABORT,'request_id_reused') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.stock') l LEFT JOIN bo_stock s ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey')
 WHERE s.product_id IS NULL OR EXISTS(SELECT 1 FROM bo_documents d WHERE d.kind='product' AND d.key=s.product_id AND json_extract(d.body,'$.stockArchived')=1) OR (json_extract(l.value,'$.expectedVersion') IS NOT NULL AND s.version<>json_extract(l.value,'$.expectedVersion')) OR s.qty+json_extract(l.value,'$.delta') NOT BETWEEN 0 AND 1000000) THEN RAISE(ABORT,'stock_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.docs') l LEFT JOIN bo_documents d ON d.kind=json_extract(l.value,'$.kind') AND d.key=json_extract(l.value,'$.key')
 WHERE d.key IS NULL OR d.version<>json_extract(l.value,'$.version')) THEN RAISE(ABORT,'catalog_or_finance_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.orders') l LEFT JOIN bo_order_state o ON o.id=json_extract(l.value,'$.id')
 WHERE o.id IS NULL OR o.version<>json_extract(l.value,'$.version') OR o.status<>json_extract(l.value,'$.beforeStatus')) THEN RAISE(ABORT,'order_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.stock') GROUP BY json_extract(value,'$.productId'),json_extract(value,'$.variantKey') HAVING count(*)>1) THEN RAISE(ABORT,'duplicate_count_row') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.docs') GROUP BY json_extract(value,'$.kind'),json_extract(value,'$.key') HAVING count(*)>1) THEN RAISE(ABORT,'duplicate_doc') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.orders') GROUP BY json_extract(value,'$.id') HAVING count(*)>1) THEN RAISE(ABORT,'duplicate_order') END;
 INSERT INTO bo_admin_movements
 SELECT NEW.id,s.product_id,s.variant_key,s.qty,s.qty+json_extract(l.value,'$.delta'),s.version+1,json_extract(l.value,'$.reason')
 FROM json_each(NEW.plan,'$.stock') l JOIN bo_stock s ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey')
 WHERE json_extract(l.value,'$.delta')<>0;
 UPDATE bo_stock SET qty=(SELECT after_qty FROM bo_admin_movements WHERE receipt_id=NEW.id AND product_id=bo_stock.product_id AND variant_key=bo_stock.variant_key),version=version+1
 WHERE (product_id,variant_key) IN(SELECT product_id,variant_key FROM bo_admin_movements WHERE receipt_id=NEW.id);
 UPDATE bo_documents SET body=(SELECT json_extract(value,'$.body') FROM json_each(NEW.plan,'$.docs') WHERE json_extract(value,'$.kind')=bo_documents.kind AND json_extract(value,'$.key')=bo_documents.key),version=version+1
 WHERE (kind,key) IN(SELECT json_extract(value,'$.kind'),json_extract(value,'$.key') FROM json_each(NEW.plan,'$.docs'));
 UPDATE bo_orders SET body=(SELECT json_extract(value,'$.body') FROM json_each(NEW.plan,'$.orders') WHERE json_extract(value,'$.id')=bo_orders.id)
 WHERE id IN(SELECT json_extract(value,'$.id') FROM json_each(NEW.plan,'$.orders'));
 UPDATE bo_order_state SET status=(SELECT json_extract(value,'$.status') FROM json_each(NEW.plan,'$.orders') WHERE json_extract(value,'$.id')=bo_order_state.id),
 received=(SELECT json_extract(value,'$.received') FROM json_each(NEW.plan,'$.orders') WHERE json_extract(value,'$.id')=bo_order_state.id),version=version+1
 WHERE id IN(SELECT json_extract(value,'$.id') FROM json_each(NEW.plan,'$.orders'));
 INSERT INTO bo_documents(kind,key,version,body)
 SELECT 'product',json_extract(value,'$.id'),0,json_extract(value,'$.body') FROM json_each(NEW.plan,'$.create');
 INSERT INTO bo_stock(product_id,variant_key,qty,version)
 SELECT json_extract(p.value,'$.id'),v.value,0,0 FROM json_each(NEW.plan,'$.create') p, json_each(p.value,'$.variants') v;
END;
CREATE TRIGGER bo_admin_receipt_no_update BEFORE UPDATE ON bo_admin_receipts BEGIN SELECT RAISE(ABORT,'immutable_receipt'); END;
CREATE TRIGGER bo_admin_receipt_no_delete BEFORE DELETE ON bo_admin_receipts BEGIN SELECT RAISE(ABORT,'immutable_receipt'); END;
CREATE TRIGGER bo_admin_movement_no_update BEFORE UPDATE ON bo_admin_movements BEGIN SELECT RAISE(ABORT,'immutable_movement'); END;
CREATE TRIGGER bo_admin_movement_no_delete BEFORE DELETE ON bo_admin_movements BEGIN SELECT RAISE(ABORT,'immutable_movement'); END;
CREATE TRIGGER bo_checkout_admin_id_guard BEFORE INSERT ON bo_receipts
 WHEN EXISTS(SELECT 1 FROM bo_admin_receipts WHERE id=NEW.id)
 BEGIN SELECT RAISE(ABORT,'request_id_reused'); END;
CREATE TABLE bo_order_demand_override(id TEXT PRIMARY KEY REFERENCES bo_orders(id),demand TEXT NOT NULL CHECK(json_valid(demand) AND json_type(demand)='array'));
CREATE TRIGGER bo_admin_integration_guard BEFORE INSERT ON bo_admin_receipts BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.plan,'$.guards') l LEFT JOIN bo_documents d ON d.kind=json_extract(l.value,'$.kind') AND d.key=json_extract(l.value,'$.key')
  WHERE d.key IS NULL OR d.version<>json_extract(l.value,'$.version')) THEN RAISE(ABORT,'quote_changed') END;
END;
CREATE TRIGGER bo_admin_integration_apply AFTER INSERT ON bo_admin_receipts BEGIN
 INSERT INTO bo_order_demand_override(id,demand)
 SELECT json_extract(value,'$.id'),json_extract(value,'$.newDemand') FROM json_each(NEW.plan,'$.orders') WHERE json_type(value,'$.newDemand')='array'
 ON CONFLICT(id) DO UPDATE SET demand=excluded.demand;
 INSERT INTO bo_stock(product_id,variant_key,qty,version)
 SELECT json_extract(value,'$.productId'),json_extract(value,'$.variantKey'),0,0 FROM json_each(NEW.plan,'$.variantAdd');
END;
CREATE TABLE bo_opening_stage(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 source_sha TEXT NOT NULL CHECK(length(source_sha)=64),
 expected_lines INTEGER NOT NULL CHECK(expected_lines BETWEEN 1 AND 10000),
 review_ids TEXT NOT NULL CHECK(json_valid(review_ids) AND json_type(review_ids)='array')
);
CREATE TABLE bo_opening_receipt(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 source_sha TEXT NOT NULL, uid TEXT NOT NULL CHECK(length(trim(uid))>0),
 at_ms INTEGER NOT NULL CHECK(at_ms>0), counts TEXT NOT NULL CHECK(json_valid(counts) AND json_type(counts)='array'),
 reviews TEXT NOT NULL CHECK(json_valid(reviews) AND json_type(reviews)='array')
);
CREATE TABLE bo_opening_movements(
 product_id TEXT NOT NULL,variant_key TEXT NOT NULL,opening_qty INTEGER NOT NULL CHECK(opening_qty BETWEEN 0 AND 1000000),
 PRIMARY KEY(product_id,variant_key)
);
CREATE TRIGGER bo_opening_checkout_guard BEFORE INSERT ON bo_receipts
 WHEN NOT EXISTS(SELECT 1 FROM bo_opening_receipt) BEGIN SELECT RAISE(ABORT,'opening_count_required'); END;
CREATE TRIGGER bo_opening_admin_guard BEFORE INSERT ON bo_admin_receipts
 WHEN NOT EXISTS(SELECT 1 FROM bo_opening_receipt) BEGIN SELECT RAISE(ABORT,'opening_count_required'); END;
CREATE TRIGGER bo_opening_placeholder_guard BEFORE INSERT ON bo_stock
 WHEN NOT EXISTS(SELECT 1 FROM bo_opening_receipt) AND (NEW.qty<>0 OR NEW.version<>0)
 BEGIN SELECT RAISE(ABORT,'old_stock_forbidden'); END;
CREATE TRIGGER bo_opening_stock_update_guard BEFORE UPDATE ON bo_stock
 WHEN NOT EXISTS(SELECT 1 FROM bo_opening_receipt)
 BEGIN SELECT RAISE(ABORT,'opening_count_required'); END;
CREATE TRIGGER bo_opening_receipt_guard BEFORE INSERT ON bo_opening_receipt BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_opening_stage WHERE source_sha=NEW.source_sha AND expected_lines=json_array_length(NEW.counts) AND expected_lines=(SELECT count(*) FROM bo_stock)) THEN RAISE(ABORT,'opening_snapshot_changed') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_stock WHERE qty<>0 OR version<>0) OR EXISTS(SELECT 1 FROM bo_receipts) OR EXISTS(SELECT 1 FROM bo_admin_receipts) OR EXISTS(SELECT 1 FROM bo_orders WHERE historical=0) THEN RAISE(ABORT,'opening_not_fresh') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.counts) l LEFT JOIN bo_stock s ON s.product_id=json_extract(l.value,'$.productId') AND s.variant_key=json_extract(l.value,'$.variantKey') WHERE s.product_id IS NULL OR coalesce(json_type(l.value,'$.qty'),'missing')<>'integer' OR json_extract(l.value,'$.qty') NOT BETWEEN 0 AND 1000000) THEN RAISE(ABORT,'invalid_opening_count') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.counts) GROUP BY json_extract(value,'$.productId'),json_extract(value,'$.variantKey') HAVING count(*)<>1) THEN RAISE(ABORT,'duplicate_opening_count') END;
 SELECT CASE WHEN json_array_length(NEW.reviews)<>(SELECT json_array_length(review_ids) FROM bo_opening_stage) OR EXISTS(SELECT 1 FROM json_each(NEW.reviews) r WHERE NOT EXISTS(SELECT 1 FROM bo_opening_stage s,json_each(s.review_ids) i WHERE i.value=json_extract(r.value,'$.orderId')) OR coalesce(json_extract(r.value,'$.disposition'),'') NOT IN('shipped_or_removed','segregated_not_sellable','resolved_before_cutoff','deferred_pending') OR coalesce(json_type(r.value,'$.evidence'),'')<>'text' OR length(trim(json_extract(r.value,'$.evidence')))=0) OR EXISTS(SELECT 1 FROM json_each(NEW.reviews) GROUP BY json_extract(value,'$.orderId') HAVING count(*)<>1) THEN RAISE(ABORT,'opening_review_required') END;
END;
CREATE TRIGGER bo_opening_apply AFTER INSERT ON bo_opening_receipt BEGIN
 INSERT INTO bo_opening_movements SELECT json_extract(value,'$.productId'),json_extract(value,'$.variantKey'),json_extract(value,'$.qty') FROM json_each(NEW.counts);
 UPDATE bo_stock SET qty=(SELECT opening_qty FROM bo_opening_movements WHERE product_id=bo_stock.product_id AND variant_key=bo_stock.variant_key),version=1;
END;
CREATE TRIGGER bo_opening_receipt_no_update BEFORE UPDATE ON bo_opening_receipt BEGIN SELECT RAISE(ABORT,'immutable_opening'); END;
CREATE TRIGGER bo_opening_receipt_no_delete BEFORE DELETE ON bo_opening_receipt BEGIN SELECT RAISE(ABORT,'immutable_opening'); END;
CREATE TRIGGER bo_opening_movement_no_update BEFORE UPDATE ON bo_opening_movements BEGIN SELECT RAISE(ABORT,'immutable_opening'); END;
CREATE TRIGGER bo_opening_movement_no_delete BEFORE DELETE ON bo_opening_movements BEGIN SELECT RAISE(ABORT,'immutable_opening'); END;
CREATE TRIGGER bo_opening_stage_no_update BEFORE UPDATE ON bo_opening_stage BEGIN SELECT RAISE(ABORT,'immutable_opening_stage'); END;
CREATE TRIGGER bo_opening_stage_no_delete BEFORE DELETE ON bo_opening_stage BEGIN SELECT RAISE(ABORT,'immutable_opening_stage'); END;
CREATE TABLE bo_legacy_state(
 id TEXT PRIMARY KEY REFERENCES bo_orders(id),
 version INTEGER NOT NULL CHECK(version>=0),
 state TEXT NOT NULL CHECK(json_valid(state) AND json_type(state)='object')
);
CREATE TRIGGER bo_legacy_history_immutable_update BEFORE UPDATE ON bo_orders WHEN OLD.historical=1 BEGIN SELECT RAISE(ABORT,'historical_order_immutable'); END;
CREATE TRIGGER bo_legacy_history_immutable_delete BEFORE DELETE ON bo_orders WHEN OLD.historical=1 BEGIN SELECT RAISE(ABORT,'historical_order_immutable'); END;
CREATE TRIGGER bo_legacy_admin_guard BEFORE INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.legacy')='object' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_opening_receipt r,json_each(r.reviews) x WHERE json_extract(x.value,'$.orderId')=json_extract(NEW.plan,'$.legacy.id') AND json_extract(x.value,'$.disposition') IN('shipped_or_removed','segregated_not_sellable','deferred_pending')) THEN RAISE(ABORT,'legacy_review_required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_orders WHERE historical=1 AND id=json_extract(NEW.plan,'$.legacy.id')) THEN RAISE(ABORT,'legacy_order_missing') END;
 SELECT CASE WHEN json_extract(NEW.plan,'$.legacy.version')=-1 AND EXISTS(SELECT 1 FROM bo_legacy_state WHERE id=json_extract(NEW.plan,'$.legacy.id')) THEN RAISE(ABORT,'legacy_order_changed') END;
 SELECT CASE WHEN json_extract(NEW.plan,'$.legacy.version')>=0 AND NOT EXISTS(SELECT 1 FROM bo_legacy_state WHERE id=json_extract(NEW.plan,'$.legacy.id') AND version=json_extract(NEW.plan,'$.legacy.version')) THEN RAISE(ABORT,'legacy_order_changed') END;
END;
CREATE TRIGGER bo_legacy_admin_apply AFTER INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.legacy')='object' BEGIN
 INSERT INTO bo_legacy_state(id,version,state) VALUES(json_extract(NEW.plan,'$.legacy.id'),json_extract(NEW.plan,'$.legacy.version')+1,json_extract(NEW.plan,'$.legacy.state'))
 ON CONFLICT(id) DO UPDATE SET state=excluded.state,version=excluded.version;
END;
CREATE TABLE bo_payment_evidence(
 reference TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES bo_orders(id),
 direction TEXT NOT NULL CHECK(direction IN('payment','refund')),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 provider TEXT NOT NULL,receipt_id TEXT NOT NULL UNIQUE REFERENCES bo_admin_receipts(id)
);
CREATE TRIGGER bo_payment_guard BEFORE INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.paymentEvidence')='object' BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bo_payment_evidence WHERE reference=json_extract(NEW.plan,'$.paymentEvidence.reference')) THEN RAISE(ABORT,'payment_reference_reused') END;
END;
CREATE TRIGGER bo_payment_apply AFTER INSERT ON bo_admin_receipts WHEN json_type(NEW.plan,'$.paymentEvidence')='object' BEGIN
 INSERT INTO bo_payment_evidence(reference,order_id,direction,amount,provider,receipt_id)
 VALUES(json_extract(NEW.plan,'$.paymentEvidence.reference'),json_extract(NEW.plan,'$.paymentEvidence.orderId'),json_extract(NEW.plan,'$.paymentEvidence.direction'),json_extract(NEW.plan,'$.paymentEvidence.amount'),json_extract(NEW.plan,'$.paymentEvidence.provider'),NEW.id);
END;
CREATE TRIGGER bo_payment_evidence_no_update BEFORE UPDATE ON bo_payment_evidence BEGIN SELECT RAISE(ABORT,'immutable_payment_evidence'); END;
CREATE TRIGGER bo_payment_evidence_no_delete BEFORE DELETE ON bo_payment_evidence BEGIN SELECT RAISE(ABORT,'immutable_payment_evidence'); END;
CREATE TABLE bo_chat_threads(
 id TEXT PRIMARY KEY, owner_uid TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN('open','closed')),
 last_update INTEGER NOT NULL CHECK(last_update>0), version INTEGER NOT NULL CHECK(version>=0)
);
CREATE TABLE bo_chat_messages(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 id TEXT NOT NULL UNIQUE, thread_id TEXT NOT NULL REFERENCES bo_chat_threads(id), author_uid TEXT NOT NULL,
 sender TEXT NOT NULL CHECK(sender IN('user','admin')), text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 2000),
 at_ms INTEGER NOT NULL CHECK(at_ms>0)
);
CREATE INDEX bo_chat_messages_thread_seq ON bo_chat_messages(thread_id,seq);
CREATE TRIGGER bo_chat_message_guard BEFORE INSERT ON bo_chat_messages BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_chat_threads t WHERE t.id=NEW.thread_id AND t.status='open' AND (NEW.sender='admin' OR t.owner_uid=NEW.author_uid)) THEN RAISE(ABORT,'chat_not_available') END;
END;
CREATE TRIGGER bo_chat_message_apply AFTER INSERT ON bo_chat_messages BEGIN
 UPDATE bo_chat_threads SET last_update=max(last_update,NEW.at_ms),version=version+1 WHERE id=NEW.thread_id;
END;
CREATE TRIGGER bo_chat_message_no_update BEFORE UPDATE ON bo_chat_messages BEGIN SELECT RAISE(ABORT,'immutable_chat_message'); END;
CREATE TRIGGER bo_chat_message_no_delete BEFORE DELETE ON bo_chat_messages BEGIN SELECT RAISE(ABORT,'immutable_chat_message'); END;
CREATE TABLE bo_chat_status_receipts(
 id TEXT PRIMARY KEY,thread_id TEXT NOT NULL REFERENCES bo_chat_threads(id),author_uid TEXT NOT NULL,
 before_version INTEGER NOT NULL CHECK(before_version>=0),status TEXT NOT NULL CHECK(status IN('open','closed')),at_ms INTEGER NOT NULL
);
CREATE TRIGGER bo_chat_status_guard BEFORE INSERT ON bo_chat_status_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_chat_threads WHERE id=NEW.thread_id AND version=NEW.before_version) THEN RAISE(ABORT,'chat_status_changed') END;
END;
CREATE TRIGGER bo_chat_status_apply AFTER INSERT ON bo_chat_status_receipts BEGIN
 UPDATE bo_chat_threads SET status=NEW.status,version=version+1,last_update=max(last_update,NEW.at_ms) WHERE id=NEW.thread_id;
END;
CREATE TRIGGER bo_chat_status_no_update BEFORE UPDATE ON bo_chat_status_receipts BEGIN SELECT RAISE(ABORT,'immutable_chat_status'); END;
CREATE TRIGGER bo_chat_status_no_delete BEFORE DELETE ON bo_chat_status_receipts BEGIN SELECT RAISE(ABORT,'immutable_chat_status'); END;
CREATE TABLE bo_chat_media(
 id TEXT PRIMARY KEY REFERENCES bo_chat_messages(id),thread_id TEXT NOT NULL REFERENCES bo_chat_threads(id),author_uid TEXT NOT NULL,
 digest TEXT NOT NULL CHECK(length(digest)=64),mime TEXT NOT NULL CHECK(mime IN('image/png','image/jpeg','image/webp','video/mp4','video/webm')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 12582912),object_key TEXT NOT NULL UNIQUE
);
CREATE TRIGGER bo_chat_media_guard BEFORE INSERT ON bo_chat_media BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bo_chat_messages m WHERE m.id=NEW.id AND m.thread_id=NEW.thread_id AND m.author_uid=NEW.author_uid) THEN RAISE(ABORT,'chat_media_not_available') END;
END;
CREATE TRIGGER bo_chat_media_no_update BEFORE UPDATE ON bo_chat_media BEGIN SELECT RAISE(ABORT,'immutable_chat_media'); END;
CREATE TRIGGER bo_chat_media_no_delete BEFORE DELETE ON bo_chat_media BEGIN SELECT RAISE(ABORT,'immutable_chat_media'); END;
CREATE TABLE bo_chat_telegram_topic(
 group_id TEXT NOT NULL,topic_id INTEGER NOT NULL CHECK(topic_id>0),thread_id TEXT NOT NULL UNIQUE REFERENCES bo_chat_threads(id),
 PRIMARY KEY(group_id,topic_id)
);
CREATE TRIGGER bo_chat_telegram_topic_no_update BEFORE UPDATE ON bo_chat_telegram_topic BEGIN SELECT RAISE(ABORT,'immutable_chat_topic'); END;
CREATE TRIGGER bo_chat_telegram_topic_no_delete BEFORE DELETE ON bo_chat_telegram_topic BEGIN SELECT RAISE(ABORT,'immutable_chat_topic'); END;
CREATE TABLE bo_chat_telegram_outbox(
 message_id TEXT PRIMARY KEY REFERENCES bo_chat_messages(id),
 status TEXT NOT NULL CHECK(status IN('claimed','sent','uncertain')),
 telegram_message_id INTEGER, at_ms INTEGER NOT NULL
);
CREATE TABLE bo_member_identities(uid TEXT PRIMARY KEY,member_code TEXT NOT NULL UNIQUE,verified INTEGER NOT NULL CHECK(verified IN(0,1)));
CREATE TABLE bo_guest_sessions(token_hash TEXT PRIMARY KEY,uid TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL,revoked INTEGER NOT NULL CHECK(revoked IN(0,1)));
INSERT INTO bo_scope VALUES('tolimoli-business-rehearsal-v1');
INSERT INTO bo_documents VALUES('product','QA-P1',0,'{"id":"QA-P1","name":"TEST ONLY product","sku":"QA","price":15000,"cost":8000,"colors":[]}');
INSERT INTO bo_documents VALUES('config','shop_delivery_config',0,'{"companies":[{"id":"qa-carrier","name":"TEST delivery","townDetails":[{"name":"Yangon","fee":3000,"cod":true}]}]}');
INSERT INTO bo_documents VALUES('config','shop_stock_config',0,'{"minOrderAmount":0}');
INSERT INTO bo_documents VALUES('config','shop_vip_config',0,'{"enabled":false}');
INSERT INTO bo_documents VALUES('config','shop_member_config',0,'{"silverPct":0,"goldPct":0,"platinumPct":0,"silverFreeDeli":false,"goldFreeDeli":false,"platinumFreeDeli":false,"goldTarget":1,"goldOrders":1,"platinumTarget":2,"platinumOrders":2,"pointRedeemKs":1}');
INSERT INTO bo_documents VALUES('config','foc_campaign_settings',0,'{"enabled":false,"mode":"choice","minSpend":50000,"tier2MinSpend":0}');
INSERT INTO bo_stock VALUES('QA-P1','',0,0);
INSERT INTO bo_opening_stage VALUES(1,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',1,'[]');
INSERT INTO bo_opening_receipt VALUES(1,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','synthetic-owner',1797984000000,'[{"productId":"QA-P1","variantKey":"","qty":20}]','[]');
INSERT INTO bo_release_gate VALUES(1,'active','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',1,1);