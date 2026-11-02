# UFeedback

Team 09 campus feedback application. React + Express, PostgreSQL, private photos and username accounts. The deployment target is **Vercel Hobby + Supabase Free**.

Students choose a school when registering, then submit feedback, attach photos and track staff updates. Guests can report anonymously using a private tracking code. Staff review their school's queue, create internal maintenance tickets, post updates and view statistics. School administrators assign staff roles. School selection is self-declared; it does not verify enrollment.

## Current release — October 26, 2026

[Open the live app](https://ufeedback-tianyi.vercel.app/) · [Latest main CI](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain) · [Acceptance results and evidence](docs/ACCEPTANCE_RESULTS_2026-10-26.md)

- Three UW campuses: Tacoma, Bothell and Seattle, with school and department access controls.
- Reporting, private tracking, staff assignments, internal maintenance tickets, status updates, insights and manual weekly summaries are deployed.
- The 13-account walkthrough recorded **105 passes out of 110 cases**, with **5 cases not executed** and no unresolved failure. The assignment selector defect G10 was fixed and passed production regression.
- Three photo-page cases were paused at the owner's request. Two production pagination cases lacked enough samples; both passed supplemental local checks with 27 records. These five cases are not counted as passes.
- `npm run check` passes all **46 backend tests**, contract checks, frontend build and deployment checks. CI also checks native PostgreSQL 17. See [current progress](docs/PROGRESS.md) for verification details and remaining work.
- Production AI, school SSO and email are disabled. Real AI integration and quality evaluation remain required course work.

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

Live course deployment: [UFeedback](https://ufeedback-tianyi.vercel.app/). Production follows `main`; see the [verification record](docs/PROGRESS.md).

Follow [DEPLOYMENT.md](docs/DEPLOYMENT.md). Production uses a Supabase PostgreSQL transaction pooler and private Storage bucket. Vercel serves the UI and API from one origin. No disk persistence or background process is required.

The zero-cost release explicitly disables model calls, school SSO and SMTP. Updates appear in **My reports** and private tracking. AI adapters and offline evaluation remain available for a later separately authorized integration; this release does not yet satisfy the course's final AI requirement.

See [verification status](docs/PROGRESS.md), [operations](docs/OPERATIONS.md), [API](backend/docs/API.md) and [scope changes](docs/PROJECT.md) for tested flows and remaining course work.

## Documentation

The docs under `docs/` are written in Chinese. English versions of each one live in [`docs/en/`](docs/en/) with the same filenames. If the two differ, the Chinese original is the source of truth. [API.md](backend/docs/API.md) and [CONTRIBUTING.md](CONTRIBUTING.md) are English only.

## Collaboration

Push short-lived task branches and open PRs into `main`; run checks and request a teammate's review. See [CONTRIBUTING.md](CONTRIBUTING.md) and [TEAM.md](docs/TEAM.md). The private repository's current GitHub plan does not enforce branch protection; review is a team agreement.
