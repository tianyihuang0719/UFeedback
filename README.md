# UFeedback

Team 09 campus feedback application. React + Express, PostgreSQL, private photos and username accounts. The deployment target is **Vercel Hobby + Supabase Free**.

Students choose a school when registering, then submit feedback, attach photos and track staff updates. Guests can report anonymously using a private tracking code. Staff review their school's queue, create internal maintenance tickets, post updates and view statistics. School administrators assign staff roles. School selection is self-declared; it does not verify enrollment.

## Local development

Use Node.js 24.18.0, Git and repository access:

```text
npm run setup
npm run dev
```

Windows: use `npm.cmd` if PowerShell blocks `npm`. Open http://127.0.0.1:5173. Each developer has an independent local PostgreSQL database powered by PGlite; no cloud account or Docker is needed.

Setup preserves `.env` and runtime data. When it finds the previous SQLite database and an empty new database, it imports records without changing the source. Existing password hashes remain valid. Imported usernames are listed privately in `backend/data/legacy-accounts.json`.

Create your local administrator (password is prompted privately):

```text
npm --prefix backend run create-user -- --username admin --school uw-tacoma --name Admin --role admin
```

Public registration creates students only. Staff permissions can then be assigned through the administrator's **Account** page. Save the account recovery code; resetting a password does not require email. School membership is fixed for each account.

The active campuses are UW Tacoma, UW Bothell and UW Seattle. [Campus buildings and official sources](docs/CAMPUS_LOCATIONS.md) lists the catalog; [the complete manual walkthrough](docs/ACCEPTANCE_WALKTHROUGH.md) starts with the 13-account setup for testing every role and campus.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run check` | Contracts, backend regression tests, frontend build, deployment configuration |
| `npm run demo` | Seed labeled examples; requires a private `DEMO_PASSWORD` |
| `npm run backup` | Database and photo snapshot in ignored local storage |
| `npm run verify-backup -- <directory>` | Verify snapshot checksums and photos |
| `npm --prefix backend run restore -- <directory>` | Restore into an empty database and private photo store |
| `npm --prefix backend run prepare:cloud` | Apply migrations and prepare a private Supabase bucket using configured credentials |

Never commit `.env`, credentials, databases, backups or uploaded photos.

## Deployment and status

Live course deployment: [UFeedback](https://ufeedback-tianyi.vercel.app/). Production follows `main`; see the verification record below.

Follow [DEPLOYMENT.md](docs/DEPLOYMENT.md). Production uses a Supabase PostgreSQL transaction pooler and private Storage bucket. Vercel serves the UI and API from one origin. No disk persistence or background process is required.

The zero-cost release explicitly disables model calls, school SSO and SMTP. Updates appear in **My reports** and private tracking. AI adapters and offline evaluation remain available for a later separately authorized integration; this release does not yet satisfy the course's final AI requirement.

See [verification status](docs/PROGRESS.md), [operations](docs/OPERATIONS.md), [API](backend/docs/API.md) and [scope changes](docs/PROJECT.md) for tested flows and remaining course work.

## Collaboration

Push short-lived task branches and open PRs into `main`; run checks and request a teammate's review. See [CONTRIBUTING.md](CONTRIBUTING.md) and [TEAM.md](docs/TEAM.md). The private repository's current GitHub plan does not enforce branch protection; review is a team agreement.
