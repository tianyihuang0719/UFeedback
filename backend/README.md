# UFeedback backend

Express + PostgreSQL API. Local development uses embedded PGlite; production uses Supabase PostgreSQL and private Storage through Vercel. Follow the [root setup guide](../README.md) and [API contract](docs/API.md).

Username accounts choose a school at registration. Public users are students; a school administrator assigns staff roles. Privileged access checks school and department. Recovery codes are one-time secrets, and resetting a password revokes existing sessions.

Photos accept JPEG/PNG/WebP below 3 MiB, up to three per report, and are re-encoded without metadata. Every read requires ownership, a private tracking code or authorized staff access. The storage bucket is private.

Run root setup/dev/check commands. To create a privileged account, use:

```text
npm --prefix backend run create-user -- --username staff --school uw-tacoma --name Staff --role staff --department facilities
```

The CLI prompts privately for a password. No default credentials are committed. Existing SQLite data is preserved and can be imported into a separate empty PostgreSQL database.

The zero-cost production entry disables AI, SSO, SMTP and background scheduling. Offline adapter/security regression fixtures remain in test/legacy. Live AI integration remains a separate course requirement.

See [deployment](../docs/DEPLOYMENT.md), [operations](../docs/OPERATIONS.md) and [verified progress](../docs/PROGRESS.md). The test suite covers real HTTP workflows, permissions, concurrent recovery, migration and snapshot restoration; CI also uses native PostgreSQL 17.
