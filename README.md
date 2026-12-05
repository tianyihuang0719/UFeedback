# UFeedback

Team 09 campus feedback application. React + Express, PostgreSQL, private photos and username accounts. The deployment target is **Vercel Hobby + Supabase Free**.

Students choose a school when registering, then submit feedback, attach photos and track staff updates. Guests can report anonymously using a private tracking code. Staff review their school's queue, create internal maintenance tickets, post updates and view statistics. School administrators assign staff roles. School selection is self-declared; it does not verify enrollment.

## Current release — October 26, 2026

[Open the live app](https://ufeedback-tianyi.vercel.app/) · [Latest main CI](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain) · [Acceptance results and evidence](docs/ACCEPTANCE_RESULTS_2026-10-26.md)

- Three UW campuses: Tacoma, Bothell and Seattle, with school and department access controls.
- Reporting, private tracking, staff assignments, internal maintenance tickets, status updates, insights and manual weekly summaries are deployed.
- The 13-account walkthrough recorded **105 passes out of 110 cases**, with **5 cases not executed** and no unresolved failure. The assignment selector defect G10 was fixed and passed production regression.
- Three photo-page cases were paused at the owner's request. Two production pagination cases lacked enough samples; both passed supplemental local checks with 27 records. These five cases are not counted as passes.
- `npm run check` passes all **50 backend tests**, contract checks, frontend build and deployment checks. CI also checks native PostgreSQL 17. See [current progress](docs/PROGRESS.md) for verification details and remaining work.
- Production AI, school SSO and email are disabled. Phase III AI triage, conditional maintenance-ticket creation and grounded weekly summary generation are implemented and have been exercised locally with Groq. Production AI remains off until the gateway and services are deployed and configured; model-quality evaluation and production verification remain.

## Phase III local development

Use Node.js 24.14+ (24.x). From the repository root:

```sh
npm run install-all
npm start
```

Open [the app](http://127.0.0.1:5173), [Swagger UI](http://127.0.0.1:4000/docs/), [OpenAPI YAML](http://127.0.0.1:4000/openapi.yaml) or [gateway health](http://127.0.0.1:4000/health). The root launcher starts four independent Express processes and Vite, applies the existing migrations once, and runs a persistent PostgreSQL instance on loopback port 55432. Local database files, private photos and randomly generated per-service keys live under the ignored `backend/data/phase3/` directory. To use an existing dedicated local development database, set `PHASE3_DATABASE_URL` before starting.

| Backend package | Port | Responsibility |
| --- | --- | --- |
| `backend/api-gateway` | 4000 | Public API routes, streaming uploads, service forwarding, OpenAPI and health |
| `backend/feedback-service` | 4001 | Accounts, campuses, reports, private tracking, photos and scoped statistics |
| `backend/workflow-service` | 4002 | Staff inbox, triage, issue history, maintenance tickets and weekly drafts |
| `backend/ai-service` | 4003 | Groq tool selection, validated tool arguments and execution acknowledgements |

**Sprint 2 architecture plan:** one public Express API Gateway forwards requests to three independently packaged services. All four processes have their own `package.json` and port; each backend service validates its own internal `x-api-key`, which the gateway supplies. The root `npm run install-all` and `npm start` commands install and launch the complete local stack. Business services also validate the user's existing bearer session or report tracking token. For example, opening `http://127.0.0.1:4002/health` directly returns 401.

Vercel's `/api` rewrite to `api/index.js` is not this API Gateway and does not satisfy the microservices requirement. The gateway is the separate Express process on port 4000; production AI remains disabled until that gateway and all three services are deployed and connected.

To create a local staff account, leave the cluster running and use a second terminal. The CLI prompts privately for the password.

```sh
npm run create-user -- --username facilities.staff --name "Facilities Staff" --school uw-tacoma --role staff --department facilities
```

### Groq and verification

Installation creates `backend/ai-service/.env` from the example on first use. Set `GROQ_API_KEY` there, set `AI_ENABLED=1`, and restart the stack to enable live calls. The default model is `openai/gpt-oss-120b`; a replacement must support Groq local tool calling and strict structured outputs. The model key is supplied only to the AI process. Manual workflows work with AI disabled.

For a no-credential, no-network AI demonstration, start the normal stack with `AI_MODE=mock npm start`. Mock mode runs the fixture-backed AI agent service on the usual port and exercises the same gateway/service tool-call paths; the default `npm start` behavior remains the configured Groq/disabled mode.

- **Weekly draft.** Sign in as staff, open **Insights**, choose a period containing feedback and select **Generate AI draft**. Groq requests `getFeedbackStats`, Feedback reads within the staff member's school and department, and Workflow saves the validated narrative, cited issue IDs and actual stats as a draft.
- **Maintenance.** Select **Run AI review** on a facilities report. For an urgent eligible decision, Groq requests `createMaintenanceTicket`. Workflow rechecks the report, staff overrides and issue version in the transaction that updates triage, tickets and history. A retry reuses the existing active ticket.
- **Tool-calling boundary.** Groq requests named tools; it does not call the database or services directly. The AI service resolves `getFeedbackStats` through Feedback and passes a validated `createMaintenanceTicket` request to Workflow for authorization and execution.
- **Checks.** Run `npm run check` for backend and frontend regression tests, the build, contracts and the current Vercel bundle check. Run `npm run test:phase3` for the multi-process integration suite with a simulated model. Run `npm run test:phase3:live` to verify real Groq calls with a synthetic report. Both Phase III commands start and clean up an independent local database.

## Combined backend development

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

The zero-cost release explicitly disables model calls, school SSO and SMTP. Updates appear in **My reports** and private tracking. The Phase III AI flows described above run in the local multi-service setup but are not enabled on the live deployment. Model-quality evaluation and production verification remain.

See [verification status](docs/PROGRESS.md), [operations](docs/OPERATIONS.md), [API](backend/docs/API.md) and [scope changes](docs/PROJECT.md) for tested flows and remaining course work.

## Documentation

The docs under `docs/` are written in Chinese. English versions of each one live in [`docs/en/`](docs/en/) with the same filenames. If the two differ, the Chinese original is the source of truth. [API.md](backend/docs/API.md) and [CONTRIBUTING.md](CONTRIBUTING.md) are English only.

## Collaboration

Push short-lived task branches and open PRs into `main`; run checks and request a teammate's review. See [CONTRIBUTING.md](CONTRIBUTING.md) and [TEAM.md](docs/TEAM.md). The public repository's current GitHub settings do not enforce branch protection; review is a team agreement.
