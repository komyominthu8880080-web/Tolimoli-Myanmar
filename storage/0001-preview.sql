CREATE TABLE tlm_owner_qa_scope (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  scope TEXT NOT NULL CHECK (scope = 'tolimoli-owner-preview-v1')
);
INSERT INTO tlm_owner_qa_scope (id, scope) VALUES (1, 'tolimoli-owner-preview-v1');
CREATE TABLE tlm_owner_qa_events (
  seq INTEGER PRIMARY KEY CHECK (seq BETWEEN 1 AND 5),
  order_id TEXT NOT NULL CHECK (order_id IN ('QA-DASH-01','QA-DASH-02','QA-DASH-03')),
  action TEXT NOT NULL CHECK (action IN ('pack','deliver','settle')),
  actor_uid TEXT NOT NULL,
  at_ms INTEGER NOT NULL
);