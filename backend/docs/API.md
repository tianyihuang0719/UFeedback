# UFeedback API v0.3

Development origin: http://127.0.0.1:3001. Production is same-origin `/api`. JSON uses camelCase, UTC ISO timestamps and errors `{error:{code,message,requestId}}`.

## Authentication and scope

Sessions use `Authorization: Bearer <token>` and are stored as hashes. Lifetime is 24 hours by default. Report capability uses `X-Tracking-Token`, never a URL parameter. User: `{id,username,schoolId,displayName,role,department}`. Public registration creates only students. School selection is self-declared and fixed for the account. All staff endpoints restrict school and, for staff, department; administrators act within their own school.

| Route | Body / response |
| --- | --- |
| POST /api/auth/register | `{username,schoolId,password,displayName}` → 201 `{user,token,expiresAt,recoveryCode}` |
| POST /api/auth/login | `{username,password}` → `{user,token,expiresAt}` |
| GET /api/auth/me | Session required → `{user}` |
| POST /api/auth/logout | Session required → 204; revokes current session |
| POST /api/auth/recover | `{username,recoveryCode,password}` → `{recoveryCode}`; changes password, consumes old code and revokes all sessions |
| POST /api/auth/recovery-code | Session + `{password}` → `{recoveryCode}`; replaces previous code |
| POST /api/admin/roles | Admin + `{username,role,department?}`; role student/staff only, same-school existing account; revokes target sessions and clears assignments |

Usernames are case-insensitive, 3–40 ASCII letters/numbers/dots/underscores/hyphens, starting with a letter or number. Passwords are 12–128 characters, names 1–80. Recovery codes are 43-character random capabilities, stored as hashes and displayed only when issued. School, role and email fields cannot be added to login. Unknown registration fields are rejected. Administrator creation remains CLI-only.

## Public metadata

- GET /health: database connectivity status; not proof of a live model or complete deployment.
- GET /api/meta: enums and real feature flags. Production AI, email and OIDC are disabled.
- GET /api/schools: `{items:[{id,name}]}` active schools.
- GET /api/locations?schoolId=...: `{items:[{id,name,building,schoolId}]}`; an authenticated account always uses its own school. Guests default to uw-tacoma if omitted.
- GET /api/locations/:id: active building metadata including schoolId. Retired room/demo IDs return 404; existing report tracking remains available.
- GET /api/locations/:id/qr: SVG linking to PUBLIC_APP_URL and `#/report?school=...&location=...`.
- GET /api/similar?locationId=...&text=...: at most five staff-approved public issue titles; keyword matching only. Private report content is never returned.

## Feedback

POST /api/reports: `{locationId,category,rating,description,anonymous?,issueId?}`. Category facilities/dining/events/other; rating integer 1–5; description 5–4000 characters. Anonymous defaults true for guests. Named reports require login. A logged-in user cannot submit at another school's location. `issueId` joins an open public issue at the same location/category. Legacy `emailUpdates:false` is tolerated; true is rejected because SMTP is unavailable.

201 response: `{report,issue,trackingToken}`. Save the capability before adding photos. GET /api/reports/:reportId requires report ownership or the capability and returns `{report,issue,updates,timeline,automation}`. Staff use their authorized issue endpoint for report access. GET /api/my/reports requires login and supports pagination.

Photos: GET/POST /api/reports/:id/photos and GET /api/photos/:id require report ownership, tracking capability or authorized staff. Upload exactly one multipart `photo`, JPEG/PNG/WebP, below 3 MiB, at most three per report. Images are re-encoded as WebP, strip metadata and are bounded to 1600px/20MP input. Storage keys and service credentials are never exposed. Reads are proxied only after authorization.

## Staff workflow

All `/api/staff` routes require staff/admin. Lists use limit 1–100 (default 25), offset 0–1000000, and return `{items,total,limit,offset}` unless noted.

| Route | Behavior |
| --- | --- |
| GET /api/staff/users | Same-school assignable staff, further restricted to staff department |
| GET /api/staff/issues | Filters status/category/urgency/reviewStatus/locationId/q |
| GET /api/staff/issues/:id | Issue, reports, tickets, history and updates; anonymous reporter identity hidden |
| PATCH /api/staff/issues/:id | title/category/urgency/triageReason/assigneeId/publicVisible; only admin transfers departments |
| POST /api/staff/issues/:id/status | `{status,message?}`; open↔acknowledged→resolved→open; ticket status follows |
| POST /api/staff/issues/:id/updates | `{message}`; visible to reporters in tracking/My reports |
| POST /api/staff/reports/:id/triage | Shared triage schema; manual decisions protected from AI overwrite |
| POST /api/staff/issues/:id/tickets | `{reason}`; one active facilities ticket, idempotent |
| POST /api/staff/tickets/:id/cancel | `{reason}`; history retained |
| POST /api/staff/issues/:id/merge | `{targetIssueId}`; same school/location/department; preserve reports and audit |
| GET /api/staff/stats | start/end/category; half-open UTC interval, at most 366 days; actual rating aggregates |
| GET/POST /api/staff/summaries | List or create `{content,start?,end?,category?}` with stored stats snapshot |
| POST /api/staff/summaries/:id/publish | Publish an authorized draft |

AI routes POST /api/staff/reports/:id/ai and POST /api/staff/summaries/generate remain gated and return 503 when disabled. No automatic cron/worker is part of the zero-cost release. OIDC and notification-outbox HTTP routes have been removed. Old adapter fixtures are only exercised offline in tests.

## Reliability

PostgreSQL is used locally and remotely. Transactions pin a connection, support nested savepoints and serialize course-workload mutations across instances. Persistent limits: API 300/min/IP, auth 20/15min/IP, report creation 60/hour/IP. Limits return 429 with Retry-After. Production runs through Vercel's trusted proxy; do not expose a trust-proxy-enabled local server directly to arbitrary clients.

JSON limit: 32 KiB. No secrets or bodies in logs. Codes include validation 400, session 401, permission 403, absent/inaccessible 404, conflict 409, size 413, limit 429, service unavailable 503. PostgreSQL public tables have RLS enabled without browser policies; all authorization passes through the backend. Credentials never belong in VITE_*.
