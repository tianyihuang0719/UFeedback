ALTER TABLE reports ADD COLUMN updated_at TEXT;
ALTER TABLE reports ADD COLUMN archived_at TEXT;

UPDATE reports SET updated_at = created_at WHERE updated_at IS NULL;

CREATE INDEX reports_active_issue ON reports(issue_id) WHERE archived_at IS NULL;
