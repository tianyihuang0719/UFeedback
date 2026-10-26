CREATE TABLE schools (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
INSERT INTO schools(id,name) VALUES ('uw-tacoma','University of Washington Tacoma'),('demo-university','Demo University');
ALTER TABLE users ADD COLUMN username TEXT;
ALTER TABLE users ADD COLUMN school_id TEXT NOT NULL DEFAULT 'uw-tacoma' REFERENCES schools(id);
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
UPDATE users SET username = 'legacy_' || replace(id,'-','') WHERE username IS NULL;
ALTER TABLE users ALTER COLUMN username SET NOT NULL;
CREATE UNIQUE INDEX users_username ON users(lower(username));
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE locations ADD COLUMN school_id TEXT NOT NULL DEFAULT 'uw-tacoma' REFERENCES schools(id);
ALTER TABLE weekly_summaries ADD COLUMN school_id TEXT NOT NULL DEFAULT 'uw-tacoma' REFERENCES schools(id);
CREATE INDEX locations_school ON locations(school_id);
CREATE INDEX users_school ON users(school_id);
CREATE INDEX summaries_school ON weekly_summaries(school_id);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at BIGINT NOT NULL);
CREATE INDEX rate_limits_expiry ON rate_limits(reset_at);
-- Custom auth lives in the backend; public Data API callers receive no table access.
DO $$ DECLARE item RECORD; BEGIN
  FOR item IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item.tablename);
  END LOOP;
END $$;
