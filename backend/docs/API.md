# UFeedback API contract v0.2

Local API: http://127.0.0.1:3001. JSON fields use camelCase; timestamps are UTC ISO 8601. The existing v0.1 endpoints remain compatible; new fields and routes are additive.

## Common rules

- Login/register return `{user,token,expiresAt}`. Send `Authorization: Bearer <token>`; default session lifetime is 24 hours.
- Tracking uses `X-Tracking-Token`, never a token query parameter. A report ID alone is not authorization.
- Self-service registration only creates student accounts. Staff/admin are created by the management CLI.
- Staff are restricted to their department; administrators can access/transfer across departments.
- Pagination: limit 1–100 (default 25), offset 0–1000000. Responses use `{items,total,limit,offset}`.
- Errors: `{error:{code,message,requestId}}`; branch on status/code rather than message text.
- Common statuses: 400 validation, 401 session, 403 permission, 404 absent/inaccessible, 409 conflict, 413 upload/body limit, 429 rate/task limit, 502 provider failure, 503 unconfigured service.
- JSON bodies are limited to 32 KB and reject unknown fields where a fixed input contract is defined.
- Browser origins must match CORS configuration; default development allows localhost and 127.0.0.1 on port 5173.

## Vocabulary

| Field         | Values                                 |
| ------------- | -------------------------------------- |
| category      | facilities / dining / events / other   |
| department    | facilities / dining / events / general |
| urgency       | low / normal / urgent                  |
| issue status  | open / acknowledged / resolved         |
| review status | needs_review / reviewed                |
| ticket status | issue statuses plus cancelled          |
| rating        | integer 1–5; 1 very poor, 5 excellent  |

`other` maps to general. Urgency is separate from rating/sentiment. Shared vocabulary is in shared/contracts.json.

## Availability and locations

- GET /health: database readiness and AI configured/not_connected state. This is not a live provider connectivity test.
- GET /api/meta: enums, rating scale, feature flags and mail mode. Flags reflect configuration, not proof of external service validation.
- GET /api/locations: `{items:[{id,name,building}]}` for active locations.
- GET /api/locations/:id/qr: SVG pointing to PUBLIC_APP_URL with `#/report?location=<id>`.
- GET /api/similar?locationId=...&text=...: at most five curated public open issues, with id/title/category/status/urgency/reportCount. Current matching is keyword-based, not AI semantic search. Private reports are not exposed.

## Accounts

| Method and route        | Input / result                                            |
| ----------------------- | --------------------------------------------------------- |
| POST /api/auth/register | email, password (12–128), displayName (1–80); 201 session |
| POST /api/auth/login    | email, password; 200 session                              |
| GET /api/auth/me        | session required; `{user}`                                |
| POST /api/auth/logout   | revoke current session; 204                               |

User: `{id,email,displayName,role,department}`. Password/session hashes are never returned. Local registration does not verify mailbox ownership; SMTP sending remains restricted to an explicit operator-controlled allowlist.

Optional OIDC routes: GET /api/auth/oidc/start, GET /api/auth/oidc/callback, POST /api/auth/oidc/exchange with `{code}`. Start is unavailable until configured. The browser-bound callback validates state/PKCE/nonce/signature, then redirects to a fixed app URL with a short-lived one-use exchange code. Exchange returns a local app session; provider tokens are not sent to the frontend. Existing local accounts are never silently linked by matching email. See docs/EXTERNAL_CONNECTIONS.md for verified-email and optional Microsoft tenant/UPN policy.

## Reports and private tracking

POST /api/reports:

```json
{
  "locationId": "GWP320",
  "category": "facilities",
  "rating": 2,
  "description": "The classroom heater is not working.",
  "anonymous": true,
  "emailUpdates": false
}
```

Required: locationId/category/rating/description (5–4000 characters). anonymous defaults true without login, false with login. emailUpdates defaults false and requires login. Optional issueId joins a curated public open issue at the same location/category; otherwise a new issue is created.

201 response: `{report,issue,trackingToken}`. Save the private capability before uploading photos. The server only retains its hash; it is not reissued later.

Report fields: id, issueId, locationId, category, rating, description, anonymous, emailUpdates, triageStatus, triage, createdAt. triage is null or the six classification fields plus source (staff/ai).

GET /api/reports/:id returns `{report,issue,updates,timeline,automation}` to the owner account or tracking capability. It excludes other people's report bodies, staff audit and private account data. automation may be null or contain status, attempts, errorCode and updatedAt. A disabled/failed AI job does not delete the report.

GET /api/my/reports requires login and supports pagination. Items include status, urgency and locationName.

anonymous hides identity from staff; signed-in submissions retain their private account association. Anonymous recovery keys are saved on the originating browser where storage is available; users should retain the recovery code themselves.

## Photos

- GET /api/reports/:id/photos: authorized `{items:[{id,bytes,createdAt}]}`.
- POST /api/reports/:id/photos: multipart with exactly one field named photo, no extra fields; returns `{id,bytes}`.
- GET /api/photos/:id: authorized WebP bytes.

Owner/capability and scoped staff access are checked before upload/read. Limits: 5 MB input, 20 megapixels, JPEG/PNG/WebP only, non-animated, maximum three per report. Content is decoded and re-encoded with metadata stripped. Upload paths/original filenames are never public API inputs or static URLs.

## Staff inbox and issue management

All /api/staff routes require staff/admin.

GET /api/staff/issues supports status/category/urgency/reviewStatus/locationId/q/limit/offset. q searches titles. Merged source issues are excluded. Sorting: urgent, normal, low; oldest first within priority.

Issue fields: id, title, category, department, urgency, status, reviewStatus, triageReason, assigneeId, publicVisible, mergedInto, manualOverride, location `{id,name,building}`, reportCount, averageRating, createdAt, updatedAt.

GET /api/staff/issues/:id adds reports, tickets, history and updates. Report reporter is null when anonymous, otherwise `{displayName}`; student email/account ID is not exposed through report content or anonymous creation audit.

GET /api/staff/users returns assignable `{id,displayName,role,department}`.

PATCH /api/staff/issues/:id accepts any nonempty subset of title/category/urgency/triageReason/assigneeId/publicVisible. assigneeId=null clears assignment. Cross-department transfer requires admin and clears an incompatible owner. A public title must be checked for identifying/private information by staff. Staff edits set a manual override that automatic AI cannot replace.

POST /api/staff/issues/:id/merge accepts `{targetIssueId}`. Both issues must be in the actor's scope, same location/department, with an open target. Reports, updates and audit move to the target; duplicate effective tickets become cancelled audit records; one effective ticket remains. Tracking continues through the target. The source is retained as merged, not physically deleted.

## Review, tools and state

POST /api/staff/reports/:id/triage requires:

```json
{
  "category": "facilities",
  "subcategory": "heating",
  "sentiment": "negative",
  "urgency": "urgent",
  "reason": "Heating failure in an occupied classroom.",
  "needsReview": false
}
```

sentiment is negative/neutral/positive; reason max 500, subcategory max 80. Public input cannot set source; manual endpoint records staff. Staff reviews are protected from automatic overwrite.

POST /api/staff/reports/:id/ai runs the configured AI workflow, returns `{job,decision,ticket}`. Without configuration returns 503 and retains manual review. The server binds tool execution to this report and validates policy. AI may create an internal maintenance ticket only for facilities + urgent + needsReview=false. Concurrent staff edits invalidate the attempt. If a model fails after actual execution, the ticket is retained and the job records an acknowledgement warning.

| Method and route                   | Input / behavior                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| POST /api/staff/issues/:id/tickets | `{reason}`; facilities only; 201 on creation, 200 returning an existing effective ticket |
| POST /api/staff/tickets/:id/cancel | `{reason}`; keeps audit; resolved tickets cannot be cancelled                            |
| POST /api/staff/issues/:id/status  | `{status,message?}`; updates effective ticket state and optional public reply            |
| POST /api/staff/issues/:id/updates | `{message}` (1–2000); 201 public reply                                                   |

Allowed state changes: open→acknowledged; acknowledged→resolved/open; resolved→open. Setting the current state is idempotent and does not send another reply. Use updates for a new message without a state change.

Ticket: id, issueId, status, urgency, source, reason, createdAt, updatedAt. Client cannot choose AI provenance.

## Statistics and summaries

GET /api/staff/stats supports start/end/category. Dates are YYYY-MM-DD or UTC ISO timestamps. Range is `[start,end)`, default last seven days, maximum 366 days. Staff are scoped to their category. Reports are selected by submission time and grouped by current issue classification/status.

Returns start/end/category, reportCount, issueCount, averageRating (null if empty), byCategory, daily, byStatus and topIssues with actual IDs. Daily includes dates with data; the UI can fill empty dates. Top issue ranking uses urgency, number of reports, then average rating.

- POST /api/staff/summaries: `{content,start?,end?,category?}`; creates a staff draft and freezes actual statistics.
- POST /api/staff/summaries/generate: `{start?,end?,category?}`; configured AI must use the scoped stats tool; creates an AI draft with validated evidence, never auto-publishes.
- GET /api/staff/summaries: scoped pagination.
- POST /api/staff/summaries/:id/publish: publish an authorized draft; repeated calls preserve first published time.

Summary fields: id/start/end/category/content/stats/source/status/createdAt/publishedAt/evidence. AI evidence includes headline and points with source issue IDs. Exact figures are displayed from stats; narrative is structurally checked and still requires human review. Published summaries are visible in the staff workspace, not a public student feed.

## Notifications

Only signed-in reporters who requested email updates create outbox entries. Site updates remain visible regardless of email delivery.

- GET /api/staff/notifications: `{mode,items}`; no recipient email is returned in this staff view.
- POST /api/staff/notifications/process: process at most 20 pending/failed entries; return sent/preview/failed/blocked counts.
- POST /api/staff/notifications/:id/retry: requeue an unsent item in scope.

Default mode local_preview writes private RFC822 .eml files and marks preview, not sent. SMTP mode requires configured credentials and an explicit recipient allowlist. Failures have bounded automatic retries; already-sent entries are not retried. A transport success still needs real inbox-delivery verification.
