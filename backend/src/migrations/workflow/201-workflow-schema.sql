CREATE TABLE weekly_summaries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  category TEXT,
  content TEXT NOT NULL,
  stats_json TEXT NOT NULL,
  evidence_json TEXT,
  source TEXT NOT NULL CHECK(source IN ('staff', 'ai')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  published_at TEXT
);
CREATE INDEX summaries_school ON weekly_summaries(school_id);
CREATE TABLE ai_jobs (
  report_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('queued','running','succeeded','failed','disabled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  result_json TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE ai_usage (id TEXT PRIMARY KEY, task TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at BIGINT NOT NULL);
CREATE INDEX rate_limits_expiry ON rate_limits(reset_at);
