# UFeedback

Team 09 campus feedback application. React frontend, Express API, SQLite storage.

## Implemented locally

- Student reporting, QR location prefill, anonymous recovery codes, My Reports and account login.
- Staff inbox, department permissions, assignment, manual review, internal maintenance tickets, status updates and reporter tracking.
- Authorized photo upload, metadata-stripping re-encoding, curated similar issues and duplicate merging.
- Real statistics, manual summary drafts and publication.
- Optional OpenAI Responses integration with validated classifications, bounded tool execution, failure handling, source audit and grounded AI summary drafts.
- Optional OIDC sign-in with PKCE, browser-bound state/nonce, signature checks and one-time app-session exchange.
- Opt-in notification outbox, offline email previews and allowlisted SMTP transport.
- Weekly-job infrastructure, safe database migrations, demo data and database/photo snapshot verification.
- Black/white/grayscale responsive UI with concise task-focused copy.

## External connections

AI and OIDC remain disabled without configuration. Email defaults to local preview; it does not send email. Public deployment, real model quality/cost, live mail delivery and actual school sign-in still require external resources and live verification. Offline tests are not evidence that a provider or deployment has been tested.

See [external connection checklist](docs/EXTERNAL_CONNECTIONS.md) and [current verification](docs/PROGRESS.md).

## Start locally

Use Node.js 24.18.0 (24.14+ in the 24.x line), Git, and repository access.

```text
git clone https://github.com/tianyihuang0719/UFeedback.git
cd UFeedback
npm run setup
npm run dev
```

Windows PowerShell: use `npm.cmd` if execution policy blocks `npm`.

Open **http://127.0.0.1:5173**. API: **http://127.0.0.1:3001**.

Setup copies missing .env examples, installs locked dependencies and initializes locations. It preserves existing configuration and database records. Each teammate has an independent local database.

Create an administrator with your own private password:

```text
npm --prefix backend run create-user -- --email admin@example.test --name Admin --role admin
```

The command prompts privately. Student accounts can register through the UI. There are no default shared passwords.

## Optional demo data

Set a private `DEMO_PASSWORD` of at least 12 characters in your terminal, run `npm run demo`, then remove the environment variable. This creates explicitly labeled synthetic reports and local admin/student/facilities/dining accounts at `@demo.test`. It does not reset existing passwords. No real email is sent in default preview mode.

PowerShell example prompts without placing the password in terminal history:

```powershell
$taskDemoSecret = Read-Host 'Choose a local demo password' -AsSecureString
$env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new('', $taskDemoSecret).Password
npm.cmd run demo
Remove-Item Env:\DEMO_PASSWORD
```

## Commands

| Command from root                               | Purpose                                                          |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| `npm run setup`                                 | Install locked dependencies; stop dev servers first              |
| `npm run dev`                                   | Start both services; restart after backend changes               |
| `npm run dev:backend`                           | API with watch mode                                              |
| `npm run dev:frontend`                          | React dev server                                                 |
| `npm run check`                                 | Shared contract checks, offline/backend tests and frontend build |
| `npm test`                                      | Backend and offline integration tests; no paid calls             |
| `npm run build`                                 | Build frontend                                                   |
| `npm run demo`                                  | Add labeled demo data, with private DEMO_PASSWORD                |
| `npm run backup`                                | Create a new consistent database/photo snapshot                  |
| `npm run verify-backup -- <snapshot-directory>` | Verify database integrity and referenced photos                  |

Backup/restore details: [operations](docs/OPERATIONS.md). Live AI evaluation is a separate explicit opt-in command documented under external connections.

## Deployable package

The root Dockerfile packages the frontend and backend into one Node container. Root Compose uses one persistent data volume. It is prepared for a single-instance course deployment, not a horizontally scaled or ephemeral-disk deployment. Public URL, HTTPS/proxy, storage, secrets and backups must be configured and verified before public use.

## Collaboration

Use a short-lived task branch and a PR into main. Run checks and request peer review. See [CONTRIBUTING.md](CONTRIBUTING.md), [TEAM.md](docs/TEAM.md) and the [API contract](backend/docs/API.md).

GitHub's current account plan does not enforce branch protection for this private repository. The project remains private; review/green-CI requirements are a team agreement.
