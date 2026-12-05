# Frontend

React application with React Router hash routes, real API calls and a grayscale interface. Views use the same-origin `/api` gateway; local `npm start` proxies that path to the Express gateway rather than calling services directly.

| Route                | Screen                                                  |
| -------------------- | ------------------------------------------------------- |
| `#/report`           | New feedback; QR query `location` preselects a location |
| `#/track/:id`        | Private status tracking and photo access                |
| `#/my`               | Account report CRUD and recovery keys saved on this browser |
| `#/login`            | Username login, school registration and account recovery |
| `#/account`          | Recovery code and school administrator role assignment |
| `#/staff`            | Staff queue and filters                                 |
| `#/staff/issues/:id` | Assignment, manual/AI review, tickets, status, replies and merge |
| `#/insights`         | Actual statistics, manual/AI summary drafts and evidence links |
| `#/locations`        | QR codes, download and print layout                     |

Run setup/dev/check from the root README. The root `npm start` launcher configures Vite to proxy `/api` to the local Phase III gateway; standalone Vite defaults to the combined backend on port 3001 unless `API_PROXY_TARGET` is set. Staff can run AI review on a report and generate a grounded weekly summary when the gateway reports `features.aiTriage`; manual review and summaries remain available when AI is disabled. Eligible urgent facilities triage may create a maintenance ticket, which staff can inspect and cancel. Signed-in reporters can edit their description/rating or soft-archive a report from **My reports**; archived data remains available to staff for audit.

Vercel currently serves production assets and a same-origin `/api` function that forces AI off. The local gateway and three services are not deployed there. See the [deployment guide](../docs/DEPLOYMENT.md) before changing the production API route. Do not put Groq or internal service credentials in frontend configuration.

Sessions are retained in sessionStorage for the current browser tab and expire server-side. Recovery capabilities are retained in localStorage where available, with an in-memory fallback when storage is unavailable. Do not treat a report ID alone as authorization. Users should retain the private recovery code for anonymous reports.

All VITE_* values are public configuration. Provider credentials belong only on the server. The current release uses manual review and in-app updates; school membership is self-declared.

UI tests were manually exercised through the supported browser workflow. API/offline automation tests and production build run in CI; build success alone is not browser testing.
