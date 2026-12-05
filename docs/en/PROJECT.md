> English version of [docs/PROJECT.md](../PROJECT.md). If the two differ, the original is the source of truth.

# Current Project Scope

The original Phase I proposal is saved in phase1-proposal.pdf. The core of the app stays the same: scan a code or pick a location to give feedback, ratings and photos, anonymous tracking, staff review, internal maintenance tickets, processing updates, statistics, and weekly reports.

Adjustments confirmed with the user:

- Vercel Hobby + Supabase Free, with a cost target of 0.
- Sprint 2 microservices plan: one independent Express API Gateway plus feedback, workflow, and AI services. All four processes have their own `package.json` and port; each backend service validates its own internal `x-api-key`, supplied by the gateway. Root `npm run install-all` and `npm start` install and launch the local cluster. The `vercel.json` rewrite to `api/index.js` is not the API Gateway and does not meet the gateway deployment requirement.
- Username/password registration and login, school chosen at registration; the school is self-reported and enrollment is not verified.
- Data is isolated by school; staff are further restricted by department. Self-registration cannot obtain staff or admin permissions.
- Account recovery codes replace email resets; in-app tracking replaces SMTP notifications.
- Phase III integrates Groq in the local multi-service environment for AI triage, constrained maintenance-ticket tool calls, and statistics-grounded weekly summary drafts; staff must still review AI results. The Vercel production entry remains AI-disabled, and production deployment and model-quality evaluation remain to be done.
- Groq is designed around tool calls: `getFeedbackStats` reads authorized statistics through Feedback, and `createMaintenanceTicket` is validated and executed by Workflow; the model does not access the database or internal services directly.
- PostgreSQL and private object storage replace the production local SQLite/file directory.
- Black, white, and gray interface, keeping only essential task instructions.

The manual-processing version is deployed; the 13-account acceptance record is 105 of 110 items passed and 5 not run. G10 has been fixed and production regression is complete, see the [acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md). Phase III AI is implemented and tested locally but is not deployed to production. Confirm whether the final course rubric requires production AI; deployment status, deadline, full grading criteria, and the other two teammates' accounts remain to be confirmed.

Duplicate suggestions use keyword matching on staff-approved public titles, not AI semantic detection. The school ticket system is implemented inside the app. The current schools are UW Tacoma, UW Bothell, and UW Seattle, with building directories from the official maps; the original demo school and old locations are only disabled, with existing records kept. The directory and sources are in [CAMPUS_LOCATIONS.md](CAMPUS_LOCATIONS.md).
