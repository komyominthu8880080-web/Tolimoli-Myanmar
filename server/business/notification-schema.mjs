// Queue metadata only, never historical order/customer content.
export const notificationSchema=[
 "CREATE TABLE bo_provider_outbox(\n event_kind TEXT NOT NULL CHECK(event_kind IN('order','chat')),\n event_id TEXT NOT NULL,\n status TEXT NOT NULL CHECK(status IN('queued','claimed','sent','uncertain')),\n queued_at INTEGER NOT NULL,\n claimed_at INTEGER,\n provider_id INTEGER,\n PRIMARY KEY(event_kind,event_id)\n);",
 "CREATE TRIGGER bo_queue_order_notify AFTER INSERT ON bo_receipts BEGIN\n INSERT INTO bo_provider_outbox VALUES('order',NEW.id,'queued',NEW.at_ms,NULL,NULL);\nEND;",
 "CREATE TRIGGER bo_queue_chat_notify AFTER INSERT ON bo_chat_messages WHEN NEW.sender='user' BEGIN\n INSERT INTO bo_provider_outbox VALUES('chat',NEW.id,'queued',NEW.at_ms,NULL,NULL);\nEND;",
 "CREATE TRIGGER bo_provider_outbox_immutable BEFORE UPDATE ON bo_provider_outbox BEGIN\n SELECT CASE WHEN NEW.event_kind<>OLD.event_kind OR NEW.event_id<>OLD.event_id OR NEW.queued_at<>OLD.queued_at OR NOT (\n (OLD.status='queued' AND NEW.status='claimed' AND NEW.claimed_at>=OLD.queued_at AND NEW.provider_id IS NULL)\n OR (OLD.status='claimed' AND NEW.status='sent' AND NEW.claimed_at=OLD.claimed_at AND NEW.provider_id>0)\n OR (OLD.status='claimed' AND NEW.status='uncertain' AND NEW.claimed_at=OLD.claimed_at AND NEW.provider_id IS NULL)\n ) THEN RAISE(ABORT,'invalid_notification_transition') END;\nEND;",
 "CREATE TRIGGER bo_provider_outbox_no_delete BEFORE DELETE ON bo_provider_outbox BEGIN SELECT RAISE(ABORT,'immutable_notification_event');END;"
];
