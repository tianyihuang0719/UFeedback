CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('student', 'staff', 'admin')),
  department TEXT CHECK(department IN ('facilities', 'dining', 'events', 'general')),
  created_at TEXT NOT NULL,
  CHECK(role != 'staff' OR department IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  building TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('facilities', 'dining', 'events', 'other')),
  department TEXT NOT NULL CHECK(department IN ('facilities', 'dining', 'events', 'general')),
  urgency TEXT NOT NULL DEFAULT 'normal' CHECK(urgency IN ('low', 'normal', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'acknowledged', 'resolved')),
  review_status TEXT NOT NULL DEFAULT 'needs_review' CHECK(review_status IN ('needs_review', 'reviewed')),
  triage_reason TEXT NOT NULL,
  assignee_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS issue_queue ON issues(department, status, urgency, created_at);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT REFERENCES users(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  category TEXT NOT NULL CHECK(category IN ('facilities', 'dining', 'events', 'other')),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  description TEXT NOT NULL,
  anonymous INTEGER NOT NULL CHECK(anonymous IN (0, 1)),
  tracking_hash TEXT NOT NULL UNIQUE,
  triage_status TEXT NOT NULL DEFAULT 'needs_review' CHECK(triage_status IN ('needs_review', 'reviewed')),
  triage_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_owner ON reports(user_id, created_at);
CREATE INDEX IF NOT EXISTS reports_issue ON reports(issue_id);
CREATE INDEX IF NOT EXISTS reports_time ON reports(created_at);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  status TEXT NOT NULL CHECK(status IN ('open', 'acknowledged', 'resolved', 'cancelled')),
  urgency TEXT NOT NULL CHECK(urgency IN ('low', 'normal', 'urgent')),
  source TEXT NOT NULL CHECK(source IN ('staff', 'ai')),
  reason TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- Cancelled tickets remain in the audit history. An issue has at most one current ticket.
CREATE UNIQUE INDEX IF NOT EXISTS one_current_ticket ON tickets(issue_id) WHERE status != 'cancelled';

CREATE TABLE IF NOT EXISTS status_history (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  ticket_id TEXT REFERENCES tickets(id),
  actor_id TEXT REFERENCES users(id),
  event TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS history_issue ON status_history(issue_id, created_at);

CREATE TABLE IF NOT EXISTS issue_updates (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS weekly_summaries (
  id TEXT PRIMARY KEY,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  category TEXT,
  content TEXT NOT NULL,
  stats_json TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('staff', 'ai')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  published_at TEXT
);
