CREATE TABLE release_stock_sheet_drafts(
  draft_id TEXT PRIMARY KEY,
  actor_uid TEXT NOT NULL CHECK(length(actor_uid) BETWEEN 8 AND 128),
  rows_json TEXT NOT NULL CHECK(json_valid(rows_json) AND json_type(rows_json)='array' AND json_array_length(rows_json) BETWEEN 1 AND 12),
  before_json TEXT NOT NULL CHECK(json_valid(before_json) AND json_type(before_json)='array'),
  created_at_ms INTEGER NOT NULL CHECK(typeof(created_at_ms)='integer' AND created_at_ms>0)
);
CREATE TRIGGER release_sheet_no_update BEFORE UPDATE ON release_stock_sheet_drafts
BEGIN SELECT RAISE(ABORT,'draft_is_immutable'); END;
CREATE TRIGGER release_sheet_no_delete BEFORE DELETE ON release_stock_sheet_drafts
BEGIN SELECT RAISE(ABORT,'draft_is_immutable'); END;
