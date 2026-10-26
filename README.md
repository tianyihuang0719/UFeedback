# UFeedback

Campus feedback that gets acted on. Team 09 course project.

## Current status

- Implemented: persistent backend, local accounts and department permissions, report submission/tracking, staff processing, internal tickets, status history, real statistics and manual summary drafts.
- Prepared: React/Vite starter connected to the API, isolated AI work area, shared vocabulary, starter evaluation cases, CI, issue/PR templates and team workflow.
- Remaining: student/staff product pages, real AI and tool integration, AI summaries, final feature scope and public deployment.

The frontend currently shows a development connection check, not the finished product. No live model calls or paid services are required for baseline setup or CI.

## First-time setup

Install Git and Node.js **24.18.0** (24.14+ in the 24.x line is supported). Create a GitHub account and accept repository access from the owner.

```text
git clone https://github.com/tianyihuang0719/UFeedback.git
cd UFeedback
npm run setup
npm run dev
```

Windows PowerShell: use `npm.cmd` if execution policy blocks `npm`.

Open **http://127.0.0.1:5173**. Backend: **http://127.0.0.1:3001**.

`setup` installs exact dependencies from each module's lockfile, copies missing local environment examples without overwriting existing configuration, and creates demo locations. Each teammate has an independent local database.

To create a local staff/admin account:

```text
npm --prefix backend run create-user -- --email admin@example.test --name Admin --role admin
```

The command prompts privately for a password of at least 12 characters. There are no shared default credentials. Self-service registration creates students only.

## Common commands

| Command from repository root | Purpose |
| --- | --- |
| `npm run setup` | First setup, or refresh dependencies when lockfiles change; stop dev servers first |
| `npm run dev` | Start both services; frontend hot reloads, restart this command after backend changes |
| `npm run dev:backend` | Backend only, with watch mode |
| `npm run dev:frontend` | Frontend only |
| `npm run check` | Shared contract/fixture checks, backend tests, frontend build |
| `npm test` | Backend tests |
| `npm run build` | Frontend production build |

## Work areas

```text
frontend/                 A: React student and staff experience
backend/src/              B: APIs, authentication, domain rules and database
backend/src/ai/           C: model adapters, prompts and AI orchestration
backend/test/ai/          C: offline AI boundary and evaluation tests
backend/fixtures/ai/      C: synthetic evaluation data
shared/                  Shared contract; coordinate changes
docs/                    Onboarding, decisions, team workflow and proposal
.github/                 CI, review templates and starter tasks
scripts/                 Cross-platform setup and checks
```

Read [CONTRIBUTING.md](CONTRIBUTING.md), [team ownership](docs/TEAM.md), [GitHub setup](docs/GITHUB_SETUP.md), and the [API contract](backend/docs/API.md).

## Daily collaboration

Keep `main` runnable. Start each new task from updated `main`, use a short-lived task branch, push commits to that branch, then open a pull request. Review and pass CI before merging. Synchronize an unfinished branch with `origin/main` before continuing; pushing a branch does not merge it.

The initial repository import is the one bootstrap commit directly on `main`; ongoing work uses PRs. Do not share `.env`, real student data, local SQLite files or provider credentials through Git.

## Definition of done

The user flow works against real APIs, errors and permission boundaries are handled, checks pass, API/schema changes are documented, and another teammate reviews the PR. A scaffold, sample dataset or Dockerfile alone does not count as a completed feature or verified deployment.

Detailed backend operation and deployment notes: [backend/README.md](backend/README.md). Development progress estimates and remaining decisions: [docs/PROGRESS.md](docs/PROGRESS.md).
