# Frontend

React application with hash-based routes, real API calls and a grayscale interface.

| Route                | Screen                                                  |
| -------------------- | ------------------------------------------------------- |
| `#/report`           | New feedback; QR query `location` preselects a location |
| `#/track/:id`        | Private status tracking and photo access                |
| `#/my`               | Account reports and recovery keys saved on this browser |
| `#/login`            | Username login, school registration and account recovery |
| `#/account`          | Recovery code and school administrator role assignment |
| `#/staff`            | Staff queue and filters                                 |
| `#/staff/issues/:id` | Assignment, review, tickets, status, replies and merge  |
| `#/insights`         | Actual statistics, summaries and evidence links         |
| `#/locations`        | QR codes, download and print layout                     |

Run setup/dev/check from the root README. Vite proxies /api to the local backend. Vercel serves production assets and the same-origin /api function.

Sessions are retained in sessionStorage for the current browser tab and expire server-side. Recovery capabilities are retained in localStorage where available, with an in-memory fallback when storage is unavailable. Do not treat a report ID alone as authorization. Users should retain the private recovery code for anonymous reports.

All VITE_* values are public configuration. Provider credentials belong only on the server. The current release uses manual review and in-app updates; school membership is self-declared.

UI tests were manually exercised through the supported browser workflow. API/offline automation tests and production build run in CI; build success alone is not browser testing.
