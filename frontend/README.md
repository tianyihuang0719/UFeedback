# Frontend

React application with hash-based routes, real API calls and a grayscale interface.

| Route                | Screen                                                  |
| -------------------- | ------------------------------------------------------- |
| `#/report`           | New feedback; QR query `location` preselects a location |
| `#/track/:id`        | Private status tracking and photo access                |
| `#/my`               | Account reports and recovery keys saved on this browser |
| `#/login`            | Local registration/login and configured OIDC option     |
| `#/staff`            | Staff queue and filters                                 |
| `#/staff/issues/:id` | Assignment, review, tickets, status, replies and merge  |
| `#/insights`         | Actual statistics, summaries and evidence links         |
| `#/notifications`    | Opt-in outbox and preview/delivery state                |
| `#/locations`        | QR codes, download and print layout                     |

Run setup/dev/check from the root README. Vite proxies /api to the local backend. Production bundles default to the same-origin /api path, served by the root container.

Sessions are retained in sessionStorage for the current browser tab and expire server-side. Recovery capabilities are retained in localStorage where available, with an in-memory fallback when storage is unavailable. Do not treat a report ID alone as authorization. Users should retain the private recovery code for anonymous reports.

All VITE_* values are public configuration. Provider credentials belong only on the server. The UI hides unavailable OIDC sign-in and explicitly indicates manual review/local mail preview where relevant.

UI tests were manually exercised through the supported browser workflow. API/offline automation tests and production build run in CI; build success alone is not browser testing.
