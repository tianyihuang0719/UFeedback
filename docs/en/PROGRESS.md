> English version of [docs/PROGRESS.md](../PROGRESS.md). If the two differ, the original is the source of truth.

# Current Status

**Production manual-flow acceptance is recorded as of 2026-10-26: 105 of 110 items passed, 5 were not run, and G10 was fixed with production regression complete. Phase III status as of 2026-12-04: Groq AI is implemented and tested in the local multi-service environment, but is not deployed to production.**

## Live

Production URL: [UFeedback](https://ufeedback-tianyi.vercel.app/). The Vercel project deploys from GitHub `main`, using Vercel Hobby + Supabase Free and the platform free domain. No paid plan, model calls, or paid add-on services are enabled.

- Three campuses, UW Tacoma, UW Bothell, and UW Seattle, with official building directories of 23, 27, and 224 buildings respectively, see [location sources](CAMPUS_LOCATIONS.md). The original demo school and old locations are disabled, with existing feedback kept.
- Username registration and login, one-time recovery codes, session revocation; the school is self-declared and fixed after registration, with no enrollment verification.
- Student, staff, and admin permissions; privileged actions are isolated by school and department.
- Anonymous and logged-in feedback, QR code location prefill, private images, joining similar issues, merging duplicate issues.
- Staff review, assignment, internal maintenance tickets, public replies, status tracking, statistics, and manual weekly reports.
- Production still uses the Vercel entry point that forces AI off. The local Phase III setup integrates Groq triage, eligible maintenance-ticket creation, and statistics-grounded weekly summary drafts.
- The Phase III local stack provides an Express gateway plus three independent services, gateway OpenAPI YAML, React Router views, and report CRUD. `AI_MODE=mock npm start` exercises AI over the real service paths without Groq credentials.
- PostgreSQL persistence, local PGlite, lossless import of old SQLite, consistent backups and restore into an empty target.
- Same-origin frontend and backend on Vercel, Supabase private image storage, database rate limiting, dedicated project identity check, and database certificate verification.
- The online entry point force-disables AI; OIDC, email, and the long-running scheduler have left the runtime path, with the old security regression tests kept.

## Acceptance and fixes

The full method, item-by-item conclusions, screenshots, and logs are in the [acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md); later retests use the [walkthrough checklist](ACCEPTANCE_WALKTHROUGH.md).

| Item | Current result |
| --- | --- |
| 13 existing accounts | School, role, department, and permissions all re-checked; phone QR scanning passed in the user's own test |
| 110 acceptance items | 105 passed, 5 not run, no unfixed failures |
| G10 assignment filter | [PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16) merged and deployed; filters staff by the selected category, clears invalid assignments when the category changes, keeps valid admin assignments |
| Production regression | Four departments, General mapping, save and refresh, category switching, regular staff scope, and backend rejection of unauthorized access passed |
| Photo pages not run | E02, E04, E06 paused at the user's request, not counted as passed |
| Production pagination not run | F09, G04 had too few production samples; the existing 27 local samples passed as a supplement, still not counted as a production pass |

This round kept 10 new feedback items, 8 valid issues, and 5 tickets, all of which completed the required processing wrap-up; account permissions and temporary password changes have been restored. Full tracking codes, recovery codes, and login details are stored only in a Git-ignored private file on the local machine and are not written to GitHub. Records of cleaning up temporary data during early deployment tests do not mean this round's acceptance data has also been deleted.

## Automated checks and deployment verification

- `npm run check`: 50/50 backend tests, 19/19 frontend tests, API contract, frontend build, and deployment dependency checks passed.
- The Phase III multi-process integration suite runs with `npm run test:phase3`; the opt-in real-Groq check is `npm run test:phase3:live` and uses an isolated local database with synthetic feedback. These local checks do not mean production AI is deployed or that representative model-quality evaluation is complete; see the [root README](../../README.md).
- [The main CI for the acceptance report version](https://github.com/tianyihuang0719/UFeedback/actions/runs/40328268919) passed all four checks, including migration, connection pool, transaction, and statistics checks on native PostgreSQL 17. [The latest main checks](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain) update with later maintenance commits.
- The production build after the G10 fix is `/assets/index-DPIRVsOY.js`. After release, the health endpoint, report tracking, and data retention passed, see the release record in the report.
- Frontend lint exits 0 with no errors and 21 pre-existing warnings; do not write these warnings up as fixed.
- Production database and storage credentials are configured only in Vercel Production and are not given to PR Previews or the browser. Private files, databases, and uploaded material never enter Git.

## Still to do

- If full manual acceptance is resumed, retest the 3 photo page branches and 2 production pagination branches above.
- Evaluate Groq classification quality using suitable samples and explicit metrics; a small synthetic sample is not representative of campus-safety classification performance.
- If production AI is required, choose and deploy hosting for the gateway and three services, configure server-side keys, Groq, and budget limits, then complete end-to-end authorization and production regression. The current Vercel production entry remains AI-disabled.
- Assign A/B/C and CODEOWNERS after the two teammates provide their GitHub usernames and accept the invitations.
- Confirm the final grading criteria and deadline. Before the demo, re-check platform availability, free quota, and idle pause status, see [DEPLOYMENT.md](DEPLOYMENT.md).

Admin initialization, private credential storage, and upgrade and backup steps are in the [README](../../README.md), the [deployment doc](DEPLOYMENT.md), and the [operations doc](OPERATIONS.md) respectively.
