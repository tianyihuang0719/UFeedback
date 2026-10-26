ALTER TABLE reports ADD COLUMN email_updates INTEGER NOT NULL DEFAULT 0 CHECK(email_updates IN (0,1));
ALTER TABLE issues ADD COLUMN public_visible INTEGER NOT NULL DEFAULT 0 CHECK(public_visible IN (0,1));
ALTER TABLE issues ADD COLUMN merged_into TEXT REFERENCES issues(id);
ALTER TABLE issues ADD COLUMN manual_override INTEGER NOT NULL DEFAULT 0 CHECK(manual_override IN (0,1));
ALTER TABLE weekly_summaries ADD COLUMN evidence_json TEXT;

CREATE TABLE photos (
 id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports(id),
 file_key TEXT NOT NULL UNIQUE, bytes INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX photos_report ON photos(report_id);
CREATE TABLE ai_jobs (
 report_id TEXT PRIMARY KEY REFERENCES reports(id),
 status TEXT NOT NULL CHECK(status IN ('queued','running','succeeded','failed','disabled')),
 attempts INTEGER NOT NULL DEFAULT 0, error_code TEXT, result_json TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE notification_outbox (
 id TEXT PRIMARY KEY, update_id TEXT NOT NULL REFERENCES issue_updates(id),
 user_id TEXT NOT NULL REFERENCES users(id), issue_id TEXT NOT NULL REFERENCES issues(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','preview','sent','failed','blocked')),
 attempts INTEGER NOT NULL DEFAULT 0, error_code TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(update_id,user_id)
);
CREATE TABLE external_identities (
 issuer TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(issuer,subject)
);
CREATE TABLE oidc_flows (
 state_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL,
 verifier TEXT NOT NULL, nonce TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE TABLE login_exchanges (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL
);
CREATE TABLE scheduled_runs (
 run_key TEXT PRIMARY KEY, status TEXT NOT NULL, error_code TEXT, attempts INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
);
CREATE TABLE ai_usage (id TEXT PRIMARY KEY, task TEXT NOT NULL, created_at TEXT NOT NULL);
