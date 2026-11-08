> English version of [docs/OPERATIONS.md](../OPERATIONS.md). If the two differ, the original is the source of truth.

# Data Operations

## Local upgrade

`npm run setup` keeps the old SQLite file and imports the data into a separate `backend/data/postgres`. The new version uses asynchronous PostgreSQL; local PGlite and the cloud pg driver run the same SQL. Migration 003 adds the school, username, recovery code, and shared rate-limit tables, and enables RLS on the public tables. The backend database role handles server-side SQL; the browser has no database credentials.

Migration 005 narrows the selectable schools to the three UW campuses and replaces the old room/demo locations with buildings from the official maps. Existing location rows are only deactivated; feedback, photos, tracking, and history are kept. Back up and verify first, then run prepare:cloud for the cloud; the Vercel production entry point does not run migrations automatically. A running local backend must be restarted to apply migrations. New QR codes are searched by school on Location QR codes, downloaded by page, or printed as the current page.

Old account passwords remain valid; usernames are generated from the original email prefix, with a number appended on conflict. The mapping is written only to the ignored `backend/data/legacy-accounts.json`. The original SQLite and images are not deleted. Import is only allowed into an empty user/report target, and all records are written in one transaction; a failure rolls back. Old email/identity data is kept for migration only and provides no online sending or NetID login.

## Snapshot and restore

After stopping writes or scheduling a maintenance window:

```text
npm run backup
npm run verify-backup -- backend/data/backups/<snapshot>
npm --prefix backend run restore -- <absolute-snapshot-path>
```

A snapshot contains data.json, private photos, and a SHA-256 manifest. It contains password hashes, sessions, and private reports, so it must be kept in a restricted local directory and not uploaded to GitHub. After verifying the checksums, the restore command only writes into an empty database; photos do not overwrite existing objects, and on failure it tries to clean up the photos newly uploaded in this run. There is no distributed transaction across the database and object storage; if the network drops during cleanup, check for orphaned files.

Before a cloud backup, configure DATABASE_URL, STORAGE_PROVIDER=supabase, and the server-side storage credentials. Before a restore, confirm the target DATABASE_URL and use a separate empty database and an empty private bucket. If old data is migrated at first launch, restore before creating the admin. When an admin already exists, decide first which data set to keep; do not wipe the database to bypass the protection.

Supabase Free does not provide the automatic backup guarantee this project needs; export a copy manually before every important demo and major change, and keep it locally. Migrations run only during setup/prepare:cloud, not on every Vercel cold start.

## Troubleshooting

- `SETUP_REQUIRED`: check the Vercel environment variables, database migrations, and private bucket configuration.
- Photo 413: each photo must be smaller than 3 MB; at most three.
- 429: wait for Retry-After. Rate limits are shared in the database and are not cleared by a redeploy.
- Cannot log in: the username differs from the original email; check the local migration mapping. New accounts use the saved recovery code; when logged in, the recovery code can be replaced under Account.
- Wrong school chosen: school membership cannot be changed freely. Register a new account with the correct school; moving existing records across schools needs a separately designed migration.
- Supabase paused: restore it from the console, then rerun the health and core-flow acceptance.
