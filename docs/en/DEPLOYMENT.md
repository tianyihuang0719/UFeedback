> English version of [docs/DEPLOYMENT.md](../DEPLOYMENT.md). If the two differ, the original is the source of truth.

# Zero-Cost Deployment

Goal: Vercel Hobby hosts the current frontend and manual-workflow API, and Supabase Free provides PostgreSQL and private image storage. Use the platforms' free domains. Do not enable Pro, paid trials, custom domain purchases, or production AI calls.

Current production site: [UFeedback](https://ufeedback-tianyi.vercel.app/). The Vercel project `ufeedback` deploys from `main`; the dedicated Supabase project `ufeedback` is in us-east-1. The first launch and data retention across redeploys have been accepted, see PROGRESS.md. The steps below are for later maintenance or for setting up a separate environment from scratch.

The latest full operation record is in the [2026-10-26 acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md): 13 accounts, 105 of 110 items passed, 5 not run; the G10 assignee list issue has been fixed and production regression is complete. The photo page and production pagination branches that were not run do not count as passed, and a successful deployment does not replace those acceptance checks.

## Required accounts

- Existing GitHub: public repository `tianyihuang0719/UFeedback`.
- Vercel: personal Hobby project, deployed by the repository owner; teammates collaborate through GitHub PRs.
- Supabase: a new project under a Free organization. Supabase Auth is not needed; login is implemented by this project.

A logged-in account does not mean the project has been created. The chosen project name is `ufeedback`, the Tacoma admin username is `tiany`, and Bothell / Seattle are `tiany_bothell` / `tiany_seattle`. Only the three UW campuses are supported at present; Demo University has been disabled. The database password is kept by the project owner; do not post it to GitHub or write it into VITE_*.

## Order

1. Create a dedicated project on Supabase Free and save the database password. A US region close to the Vercel functions is recommended for the database.
2. Copy the **Transaction pooler** PostgreSQL URL from Connect (usually port 6543) and enable TLS verification. Do not put the Session pooler, the database password, or the service_role key in the frontend.
3. Configure the Supabase entries from the table below in a local private environment, then run `npm --prefix backend run prepare:cloud`. This command runs the versioned migrations, seeds locations, and creates or verifies the private `feedback-photos` bucket. An existing public bucket will refuse to continue.
4. If old data needs to be migrated, back up and verify first following OPERATIONS.md, then restore into an empty target database; do not create new users first and then import the old database.
5. Create the initial admin: `npm --prefix backend run create-user -- --username <name> --school uw-tacoma --name <display-name> --role admin`. Enter the password through the local private prompt. Keep DATABASE_URL pointing at the intended target.
6. Import the GitHub repository in Vercel, with Root Directory set to the repository root. The configuration is already in vercel.json. Node.js 24.x. Use the official main or an explicitly chosen reviewed branch.
7. Add the server-side environment variables, bind the production domain, then redeploy. Configure real database credentials only for Production; do not let every PR Preview use production data by default.
8. Verify the flows below, then record the actual URL and deployed version.

| Server-side variable | Content |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler URL, including the database password and `sslmode=verify-full` |
| `STORAGE_PROVIDER` | `supabase` |
| `SUPABASE_URL` | Project HTTPS URL |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key used only by the backend |
| `SUPABASE_STORAGE_BUCKET` | `feedback-photos` |
| `PUBLIC_APP_URL` | Final HTTPS site origin, no trailing slash |
| `AI_ENABLED` | `0`; the Vercel entry point also force-disables AI |

VITE_API_BASE_URL is not needed for the current same-origin API. Do not use paid database integrations from the Vercel Marketplace, and do not enable Cron, SMTP, or a long-running worker. Manual review and statistics currently work.

## Phase III AI deployment status

The Phase III Express API gateway and the feedback, workflow, and AI services, including Groq's `getFeedbackStats` and `createMaintenanceTicket` tool flows, are implemented and tested in the local multi-service environment. They are not deployed to the production site. The current Vercel entry point still uses `api/index.js` and forces `AI_ENABLED=0`; setting model variables in Vercel alone will not enable AI.

Before enabling production AI, choose and deploy hosting that can run the gateway and all three independent services, then route the production frontend's `/api` requests to the gateway (same-origin proxy, or a public `VITE_API_BASE_URL` set at build time with the gateway's `CORS_ORIGINS` configured). The gateway must reach the services using `FEEDBACK_SERVICE_URL`, `WORKFLOW_SERVICE_URL`, and `AI_SERVICE_URL`, with the corresponding `FEEDBACK_SERVICE_KEY`, `WORKFLOW_SERVICE_KEY`, and `AI_SERVICE_KEY`. Each service accepts only its own `x-api-key`; use distinct random values stored only on the server.

Configure `AI_ENABLED=1`, `GROQ_API_KEY`, and `GROQ_MODEL` only for the AI service, and `AI_DAILY_TASK_LIMIT` for the workflow service. Configure database and storage variables securely for the chosen host. Never put internal service keys or the Groq key in `VITE_*`. Keep production AI disabled until deployment, end-to-end authorization checks, budget/limit checks, and production regression are complete; this section is not a copy-paste production deployment recipe.

The cloud preparation command only accepts an empty dedicated database or one carrying the UFeedback identity marker, and stops when it finds tables from another application. Migration 004 creates the project marker, and the online entry point also checks that marker to avoid connecting to another project by mistake.

The Supabase database connection uses the public CA certificate `backend/certs/supabase-ca-2021.crt` provided by the console, and verifies both the certificate chain and the hostname. The certificate comes from the [official database certificate download](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) and is not a service secret; do not use a connection configuration that turns off certificate verification.

## Launch acceptance

- `/health` returns ok; the home page, static assets, school list, and QR are reachable.
- Registration, username login, one-time recovery code reset, logout, and expired sessions behave as expected.
- Create a test account in each of the three campuses and confirm that reports, photos, tickets, people, statistics, and weekly reports do not cross boundaries. Full steps are in the [walkthrough checklist](ACCEPTANCE_WALKTHROUGH.md).
- Anonymous reports can be recovered with the tracking code; without a tracking code or an authorized account they cannot be read.
- Upload an image smaller than 3 MB and confirm re-encoding, private authorized download, and at most three photos per report.
- Staff review, create tickets, and update status; students can see the updates.
- After a redeploy, accounts, reports, and photos remain; a backup can be restored into a separate empty target.
- Unauthorized Supabase public Data API and public Storage URLs cannot read data.
- The Vercel and Supabase consoles still show the free plans, with no paid add-ons.

## Free-tier limits

Free does not mean unlimited use or a promise of permanent availability. Supabase Free currently includes limits such as a 500 MB database and 1 GB of file storage, and idle projects may be paused; when a limit is exceeded, stop uploading/using and clean up or export data instead of upgrading to a paid plan. Vercel Hobby is used for a non-commercial course demo; GitHub Actions usage depends on the repository and account's current free quota, so avoid pointless repeated builds. Check that the services are awake before a demo.

References: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [function limits](https://vercel.com/docs/functions/limitations), [Supabase Free](https://supabase.com/pricing), [cost control](https://supabase.com/docs/guides/platform/cost-control), [PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres). The actual console is the authority on plans; no charges have been authorized.
