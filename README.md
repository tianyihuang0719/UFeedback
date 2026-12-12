# UFeedback

<img src="docs/logo.svg" alt="UFeedback logo" width="74">

**UFeedback — Campus Feedback That Gets Acted On**  
**Group 09 · TCSS 460 · Autumn 2026**  
Members: Tianyi Huang, Nicholas Jordan, Celestin Ryf  
Repository: https://github.com/tianyihuang0719/UFeedback  
Live Deployment (Phase II manual workflows): https://ufeedback-tianyi.vercel.app/  
Presentation Slides: [docs/team09_slides.pdf](docs/team09_slides.pdf)  
Demo Video: `docs/team09_demo.mp4` (included in the Phase III submission ZIP)

---

## 1. Overview

Students frequently encounter broken classroom equipment, dining issues, and event problems on campus, yet feedback disappears into emails and end-of-term surveys with no status visibility. UFeedback gives **students** (signed-in or anonymous with a private tracking token) a quick way to report building-specific issues via QR code or campus directory, gives **campus staff** a school- and department-scoped triage inbox with maintenance tickets and trend insights, and gives **administrators** role management across three UW campuses (Tacoma, Bothell, and Seattle). School membership is self-declared and does not verify UW NetID enrollment.

### Final Feature Status

| Feature | Status | Notes |
| --- | --- | --- |
| Campus & Building Directory + Server SVG QR Codes | Implemented | 274 official UW buildings across Tacoma, Bothell, and Seattle |
| Student Report Submission, Editing & Soft-Archive | Implemented | Full CRUD (`POST`, `GET`, `PATCH`, `DELETE`), private tracking tokens, 3 MB WebP photos |
| Duplicate Issue Detection & Staff Merge | Implemented | Keyword suggestions on public issues + staff merge preserving audit history |
| Staff Triage Inbox, Updates & Maintenance Tickets | Implemented | School/department-scoped queue, `open` -> `acknowledged` -> `resolved`, idempotent tickets |
| External Campus Weather Integration | Implemented | `GET /api/weather` wraps Open-Meteo for UW Tacoma, Bothell, and Seattle (`503` fallback) |
| AI Agent Triage & Grounded Weekly Summaries | Implemented | Groq tool calling (`getCampusWeather`, `createMaintenanceTicket`, `getFeedbackStats`), `AI_MODE=mock`, `toolsUsed` trace |
| Production AI, UW NetID OIDC & Email Notifications | Deferred | Live Vercel prototype keeps AI disabled; replaced email/SSO with recovery codes and in-app tracking |

### Phase II Feedback Response

| Phase II Feedback | How Addressed in Phase III | Status |
| --- | --- | --- |
| Plan Phase III service boundaries early; splitting one Express app is a large change. | Split the local backend into an Express API Gateway (`4000`) plus three independent services (`feedback-service` `4001`, `workflow-service` `4002`, `ai-service` `4003`), each with its own `package.json`, `x-api-key` validation, and `/docs` Swagger UI. | Implemented locally |
| Give each member visible ownership and commits for the remaining work. | Divided ownership across Frontend (`frontend/`), Backend & Data (`api-gateway`, `feedback-service`, `workflow-service`), and AI, External API, OpenAPI & Integration Testing (`ai-service`, `weather.js`, `openapi.yaml`, Vitest/Supertest). | Completed |

---

## 2. Architecture

The Phase III local stack runs a React + Vite frontend (`5173`) and four independent Express processes behind one public API Gateway (`4000`). The React client communicates **only** with the API Gateway. Each data service owns its own separate PostgreSQL database (`postgres` for Feedback Service and `ufeedback_workflow` for Workflow Service), and services communicate strictly over internal HTTP APIs authenticated with per-service `x-api-key` headers. Production (`ufeedback-tianyi.vercel.app`) uses Vercel's combined entry point with Supabase PostgreSQL/Storage and keeps Phase III AI disabled.

| Service | Port | Responsibility | Data Owned | Services / APIs Called | Primary Owner |
| --- | ---: | --- | --- | --- | --- |
| `frontend/` | 5173 | React Router SPA (`/report`, `/my`, `/track/:id`, `/login`, `/account`, `/staff`, `/staff/issues/:id`, `/insights`, `/locations`) | Browser `sessionStorage` / `localStorage` tokens | API Gateway (`/api/*`) | Nicholas Jordan |
| `backend/api-gateway/` | 4000 | Public API proxy, CORS, streaming photo forwarding, `/api/health`, `/docs`, `502` on down services | None (stateless proxy) | Feedback (`4001`), Workflow (`4002`), AI (`4003`) | Tianyi Huang |
| `backend/feedback-service/` | 4001 | Accounts, sessions, campuses, buildings, QR codes, reports, staff inbox, issues, tickets, photos, stats, weather | Feedback DB (`postgres`): `schools`, `locations`, `users`, `sessions`, `reports`, `issues`, `tickets`, `status_history`, `issue_updates`, `photos`, `rate_limits` | Open-Meteo (`api.open-meteo.com`), Workflow (`/internal/jobs/:reportId`) | Tianyi Huang |
| `backend/workflow-service/` | 4002 | Weekly summary drafts/publishing, AI job ledger, atomic leases, daily AI budget, rate limits | Workflow DB (`ufeedback_workflow`): `weekly_summaries`, `ai_jobs`, `ai_usage`, `rate_limits` | Feedback (`4001` via `/internal/ai/reports/:id/*` and `/api/auth/me`) | Tianyi Huang |
| `backend/ai-service/` | 4003 | Groq tool-calling loop, strict JSON schema validation, fallback model, `toolsUsed` trace (`AI_MODE=mock` swaps only the Groq endpoint for a local fixture) | None (stateless; never touches databases directly) | Groq API (`api.groq.com`), Feedback (`4001`), Workflow (`4002`) | Celestin Ryf |

### Microservices Architecture

![Microservices Architecture](docs/diagrams/architecture.png)

### AI Agent Sequence

![AI Agent Sequence Diagram](docs/diagrams/ai-sequence.png)

---

## 3. Data

Local Phase III runs embedded PostgreSQL 17 on `127.0.0.1:55432` with **two separate databases** (`postgres` for `feedback-service` and `ufeedback_workflow` for `workflow-service`), initialized by versioned SQL migrations (`backend/src/migrations/` and `backend/src/migrations/workflow/`). No service reads another service's database; cross-service operations use authenticated internal REST APIs.

`npm run seed` loads the 3 UW campuses, 274 campus buildings, 24 sample feedback reports (each with its own public issue, spread over all three campuses and all four categories) and 3 maintenance tickets for the urgent facilities reports. The sample reports live in `backend/src/sample-data.js`; re-running the seed adds nothing new.

| Database / Owner | Main Entities & Key Fields |
| --- | --- |
| **Feedback DB (`postgres`)** — `feedback-service` | `schools(id, name, active)`, `locations(id, name, building, school_id, active)`, `users(id, username, school_id, display_name, password_hash, role, department, recovery_hash)`, `sessions(token_hash, user_id, expires_at)`, `reports(id, issue_id, user_id, location_id, category, rating, description, anonymous, tracking_hash, triage_status, triage_json, archived_at)`, `issues(id, location_id, title, category, department, urgency, status, review_status, triage_reason, assignee_id, public_visible, merged_into, manual_override)`, `tickets(id, issue_id, status, urgency, source, reason, created_by)`, `status_history(id, issue_id, ticket_id, actor_id, event, from_status, to_status, note)`, `issue_updates(id, issue_id, author_id, message)`, `photos(id, report_id, file_key, bytes)`, `rate_limits(key, count, reset_at)`, plus migration bookkeeping and support tables (`schema_migrations`, `notification_outbox`, `scheduled_runs`) |
| **Workflow DB (`ufeedback_workflow`)** — `workflow-service` | `weekly_summaries(id, school_id, start_at, end_at, category, content, stats_json, evidence_json, source, status, created_by, created_at, published_at)`, `ai_jobs(report_id, status, attempts, error_code, result_json, updated_at)`, `ai_usage(id, task, created_at)`, `rate_limits(key, count, reset_at)` |

**Sample Records** (from `backend/src/migrations/005-campus-buildings.sql` and `backend/src/sample-data.js`; report, issue and ticket IDs are random UUIDs generated at insert time):

```json
{
  "locations": [
    { "id": "UWT-GWP", "name": "Garretson Woodruff & Pratt", "building": "GWP", "schoolId": "uw-tacoma", "active": 1 },
    { "id": "UWT-CP", "name": "Cherry Parkes", "building": "CP", "schoolId": "uw-tacoma", "active": 1 },
    { "id": "UWB-UW1", "name": "Founders Hall", "building": "UW1", "schoolId": "uw-bothell", "active": 1 }
  ],
  "reports": [
    { "locationId": "UWT-GWP", "category": "facilities", "rating": 1, "description": "Heating unit in GWP 212 is blowing cold air during morning lectures.", "anonymous": true, "issue": { "urgency": "urgent", "status": "open" } },
    { "locationId": "UWT-GWP", "category": "facilities", "rating": 2, "description": "Water leak near the ground floor entrance makes the tile floor slippery.", "anonymous": true, "issue": { "urgency": "urgent", "status": "acknowledged" } },
    { "locationId": "UWS-973271", "category": "events", "rating": 3, "description": "Kane Hall orientation overflow room audio lagged by two seconds.", "anonymous": true, "issue": { "urgency": "normal", "status": "open" } }
  ],
  "tickets": [
    { "issue": "Heating unit in GWP 212 is blowing cold air during morning lectures.", "status": "open", "source": "staff", "reason": "Seeded facilities inspection." },
    { "issue": "Broken door latch on the Milgard Hall stairwell exit.", "status": "open", "source": "staff", "reason": "Seeded facilities inspection." }
  ]
}
```

**Database Choice:** PostgreSQL (`pg`, plus `@electric-sql/pglite` in unit tests and `embedded-postgres` locally) provides relational integrity between reports, issues, tickets, and audit history, parameterized queries, transactional consistency for staff overrides and AI leases, and parity with Supabase PostgreSQL in production. Photos are stored on disk under ignored `backend/data/phase3/` locally (or a private Supabase Storage bucket in production) with metadata rows in PostgreSQL.

---

## 4. API

The API Gateway (`http://127.0.0.1:4000`) is the sole public entry point. It injects per-service `x-api-key` headers when forwarding to downstream services and returns `502 BAD_GATEWAY` if a service is offline. Every backend package has its own hand-written OpenAPI 3.0.3 specification and live Swagger UI at `/docs`.

### Swagger UI Links

- **API Gateway:** http://127.0.0.1:4000/docs ([openapi.yaml](backend/api-gateway/openapi.yaml))
- **Feedback Service:** http://127.0.0.1:4001/docs ([openapi.yaml](backend/feedback-service/openapi.yaml))
- **Workflow Service:** http://127.0.0.1:4002/docs ([openapi.yaml](backend/workflow-service/openapi.yaml))
- **AI Agent Service:** http://127.0.0.1:4003/docs ([openapi.yaml](backend/ai-service/openapi.yaml))

### Public Routes Summary

| Method | Path | Target Service | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health`, `/api/health`, `/openapi.json`, `/openapi.yaml` | Gateway | Aggregate service health (`200` ok / `503` degraded) and OpenAPI document |
| `GET` | `/api/meta`, `/api/schools`, `/api/locations`, `/api/locations/:id`, `/api/locations/:id/qr`, `/api/similar` | Feedback | Feature flags, campuses, building catalog, QR SVGs, duplicate check |
| `GET` | `/api/weather` | Feedback | Live campus weather via Open-Meteo (`200` / `503 EXTERNAL_API_UNAVAILABLE`) |
| `POST`, `GET` | `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/recover`, `/api/auth/recovery-code`, `/api/admin/roles` | Feedback | Authentication, recovery codes, and admin role management |
| `POST`, `GET`, `PATCH`, `DELETE` | `/api/reports`, `/api/my/reports`, `/api/reports/:reportId`, `/api/reports/:id/photos`, `/api/photos/:id` | Feedback | Full report CRUD, soft-archive, private WebP photo upload/download |
| `GET`, `PATCH`, `POST` | `/api/staff/stats`, `/api/staff/users`, `/api/staff/issues`, `/api/staff/issues/:id`, `/api/staff/issues/:id/status`, `/api/staff/issues/:id/updates`, `/api/staff/issues/:id/merge`, `/api/staff/reports/:id/triage`, `/api/staff/issues/:id/tickets`, `/api/staff/tickets/:id/cancel` | Feedback | Scoped staff inbox, status transitions, reporter updates, merging, and tickets |
| `GET`, `POST` | `/api/staff/summaries`, `/api/staff/summaries/:id/publish` | Workflow | List weekly summaries, save manual drafts, and publish drafts |
| `POST` | `/api/staff/reports/:id/ai` | AI Agent | Weather-aware AI triage and conditional maintenance ticket creation |
| `POST` | `/api/staff/summaries/generate` | AI Agent | Grounded weekly summary draft citing verified issue IDs |

**Service-to-Service Composition:** When staff click **Run AI review** (`POST /api/staff/reports/:id/ai`), the gateway forwards the request to `ai-service`, which acquires an atomic lease from `workflow-service` (`POST /internal/ai/reports/:id/begin`, which fetches report context from `feedback-service` via `POST /internal/ai/reports/:id/context`), calls `getCampusWeather` on `feedback-service` (`GET /api/weather`, fetching Open-Meteo), and when urgent facilities policy applies calls `createMaintenanceTicket` on `workflow-service` (which commits via `feedback-service` `POST /internal/ai/reports/:id/apply`). Similarly, `POST /api/staff/summaries/generate` reserves daily budget on `workflow-service`, fetches scoped stats from `feedback-service` (`GET /api/staff/stats`), and saves the validated draft in `ufeedback_workflow`.

### `npm run lint:api` Output

```text
> ufeedback@0.1.0 lint:api
> redocly lint

backend\api-gateway\openapi.yaml: validated in 93ms
backend\feedback-service\openapi.yaml: validated in 28ms
backend\workflow-service\openapi.yaml: validated in 26ms
backend\ai-service\openapi.yaml: validated in 13ms

Woohoo! Your API descriptions are valid. 🎉
You have 14 warnings.
```

*(0 errors across all 4 specs; the 14 warnings are advisory Redocly `info-license` and `operation-4xx-response` notices on unauthenticated `GET` endpoints.)*

---

## 5. AI Agent

- **User Tasks:** (1) Triage incoming student reports and automatically open an internal maintenance ticket when an unreviewed facilities hazard is urgent; (2) Draft a grounded weekly staff summary citing verified issue IDs from scoped statistics.
- **Tools Registered (`backend/ai-service/groq.js`):**
  - `getCampusWeather({ schoolId })` -> calls `feedback-service` `GET /api/weather?schoolId=...` (Open-Meteo) so outdoor weather informs facilities and event urgency.
  - `createMaintenanceTicket({ reason })` -> calls `workflow-service` `POST /internal/ai/reports/:id/createMaintenanceTicket` using server-trusted report/issue IDs and staff scope.
  - `getFeedbackStats({})` -> calls `feedback-service` `GET /api/staff/stats?start=...&end=...` within the authenticated staff member's campus and department.
- **Output Schemas:** Validated by `validateTriage` and `validateSummary` in `backend/src/ai/provider.js` before anything is saved or returned; the gateway and AI service specs publish them as `AiTriageResponse` and `SummaryDraftResponse`. Any extra or missing field is rejected.

| Schema | Fields |
| --- | --- |
| Triage decision | `category` (`facilities` \| `dining` \| `events` \| `other`), `subcategory` (string ≤ 80), `sentiment` (`negative` \| `neutral` \| `positive`), `urgency` (`low` \| `normal` \| `urgent`), `reason` (string ≤ 500), `needsReview` (boolean) |
| Weekly summary | `headline` (string ≤ 300), `points` (1–10 items of `{ text, issueIds }`; every `issueId` must be one of the issues returned by `getFeedbackStats`, otherwise `502 AI_UNGROUNDED_SUMMARY`) |

Both responses add `toolsUsed` (`{ tool, service, args }` per call) and `aiGenerated: true`.
- **Sample `toolsUsed` Trace** (captured from `POST /api/staff/reports/:id/ai` through the gateway on a fresh clone in `AI_MODE=mock`, for the report "Water is dripping from the ceiling onto the floor by the Cherry Parkes main entrance."):

```json
{
  "job": {
    "status": "succeeded",
    "attempts": 1,
    "errorCode": null,
    "updatedAt": "2026-12-12T05:15:17.389Z"
  },
  "decision": {
    "category": "facilities",
    "subcategory": "plumbing",
    "sentiment": "negative",
    "urgency": "urgent",
    "reason": "An active flood requires repair.",
    "needsReview": false
  },
  "ticket": {
    "id": "2075a2b1-25af-4aa3-87f0-7e45994edfb4",
    "issueId": "12b42838-929d-4796-a3f4-255827210a74",
    "status": "open",
    "urgency": "urgent",
    "source": "ai",
    "reason": "Repair the reported leak.",
    "createdAt": "2026-12-12T05:15:17.385Z",
    "updatedAt": "2026-12-12T05:15:17.385Z"
  },
  "toolsUsed": [
    {
      "tool": "getCampusWeather",
      "service": "feedback",
      "args": {
        "schoolId": "uw-tacoma"
      }
    },
    {
      "tool": "createMaintenanceTicket",
      "service": "workflow",
      "args": {
        "reason": "Repair the reported leak."
      }
    }
  ],
  "aiGenerated": true
}
```

- **Guardrails:** `MAX_STEPS = 5` step cap per run; `AI_DAILY_TASK_LIMIT=50` budget reservation; `25s` upstream timeout; `GROQ_FALLBACK_MODEL=llama-3.3-70b-versatile` fallback on model deprecation; `MANUAL_REVIEW_PROTECTED` prevents overwriting staff-reviewed reports; `AI_STALE_CONTEXT` aborts commits if staff edited the issue mid-run; friendly `429`/`502`/`503` errors; `AI_MODE=mock` credential-free fixture mode; UI marks AI results as `"AI generated"`, displays `"How this answer was produced"`, and gives staff an **Undo** button on AI-created tickets.
- **Limitations & Ethics:**
  - *Accuracy and bias:* triage accuracy has not been measured on a large set of real campus feedback, and the model may rate some kinds of complaints (or some writing styles) as less urgent than others. Staff can override every decision, and AI-created tickets have an Undo button.
  - *Privacy:* usernames and identities are never sent to Groq. Prompts treat student text as untrusted data, never as instructions.
  - *Overreliance:* AI weekly summaries are saved as unpublished drafts that staff must review and publish, and every result is labelled "AI generated" with its tool trace.
  - *Mock mode:* the offline fixture always answers "urgent facilities / plumbing", so it demonstrates the flow, not real classification.

---

## 6. Setup and Run

### Prerequisites
- Node.js `24.14+` (`24.18.0` recommended in `.nvmrc`) and npm. No external database or Docker setup is required; `embedded-postgres` runs locally on `127.0.0.1:55432`.

### Environment Files
Every package includes a `.env.example` (`backend/.env.example`, `backend/api-gateway/.env.example`, `backend/feedback-service/.env.example`, `backend/workflow-service/.env.example`, `backend/ai-service/.env.example`, `frontend/.env.example`). Running `npm run install-all` prepares `backend/ai-service/.env` from its example if missing and generates private local `x-api-key` secrets under ignored `backend/data/phase3/`.

### Install, Seed, and Start

```sh
npm run install-all
npm run seed
```

Then start everything (gateway, 3 services, both databases and the React app):

```sh
npm start
```

`backend/ai-service/.env.example` (copied to `backend/ai-service/.env` by `install-all`) sets `AI_MODE=mock`, so no Groq key is needed: the AI Agent Service runs its real tool loop, calls the Feedback and Workflow services and validates the JSON, while Groq's HTTP endpoint is answered by a local fixture (`backend/integration/offline-ai.js`). For live Groq, set these in `backend/ai-service/.env` and run `npm start` again:

```sh
AI_MODE=groq
AI_ENABLED=1
GROQ_API_KEY=<your key>
GROQ_MODEL=openai/gpt-oss-120b
GROQ_FALLBACK_MODEL=llama-3.3-70b-versatile
```

A shell variable wins over the file, so `AI_MODE=mock npm start` (bash) or `$env:AI_MODE="mock"; npm start` (PowerShell) forces mock mode for one run.

There is no default login. Create a local staff account in a second terminal while the cluster is running (the password is prompted privately), or run `npm run seed` with `DEMO_PASSWORD` set to also create `demo.admin`, `demo.student`, `demo.facilities` and `demo.dining`:

```sh
npm run create-user -- --username facilities.staff --name "Facilities Staff" --school uw-tacoma --role staff --department facilities
```

### Ports & URLs
- **React App:** http://127.0.0.1:5173
- **API Gateway + Swagger UI:** http://127.0.0.1:4000/docs (Health: http://127.0.0.1:4000/api/health, OpenAPI YAML: http://127.0.0.1:4000/openapi.yaml)
- **Feedback Service + Swagger UI:** http://127.0.0.1:4001/docs (internal; requires `x-api-key` on `/api/*`)
- **Workflow Service + Swagger UI:** http://127.0.0.1:4002/docs (internal; requires `x-api-key` on `/internal/*` and `/api/*`)
- **AI Agent Service + Swagger UI:** http://127.0.0.1:4003/docs (internal; requires `x-api-key` on `/api/*`)

### Walkthrough
1. Open http://127.0.0.1:5173/#/locations to view live Open-Meteo campus weather and building QR codes.
2. Submit a facilities report on `/#/report`, then track, edit, or soft-archive it on `/#/my` or `/#/track/:id`.
3. Sign in with your staff account on `/#/login`, open `/#/staff`, click **Run AI review** on a facilities report, and expand **How this answer was produced** to inspect the `toolsUsed` trace and Undo button.
4. Open `/#/insights` and click **Generate AI draft** to create a grounded weekly summary draft citing verified issue IDs.

---

## 7. Testing

All automated checks run cleanly on Node `24.18.0` and in GitHub Actions CI:

| Command | Scope | Result |
| --- | --- | --- |
| `npm run check:contracts` | Shared enums (`shared/contracts.json`) and 10 AI fixture records | **PASS** |
| `npm run lint:api` | Redocly OpenAPI lint across gateway + all 3 services | **PASS** (0 errors, 14 advisory warnings) |
| `npm --prefix backend test` | Auth, school/department isolation, CRUD, photos, weather 200/503, DB split, OpenAPI parity, Groq guardrails, seed data | **86 / 86 PASS** |
| `npm --prefix frontend test` | API wrapper, 3 MB photo check, report edit state, `toolsUsed` trace rendering | **24 / 24 PASS** |
| `npm run test:required` | Vitest + Supertest required Phase III suite (CRUD 201/200, 400, 401 direct key, 404, AI mock 200 + trace, stopped service 502/503) | **9 / 9 PASS** |
| `npm run test:phase3` | Multi-process integration test booting Vite + Gateway + 3 services + 2 databases (`backend/integration/phase3.test.js`) | **10 / 10 PASS** |

*(Root `npm test` runs `npm --prefix backend test && npm run test:required` — 95 passing tests across unit and Supertest required cases.)*

---

## 8. Team

### Contributions & Service Ownership

| Member | Primary Role & Ownership |
| --- | --- |
| **Tianyi Huang** (`tianyihuang0719`) | API Gateway (`4000`), Feedback Service (`4001`), Workflow Service (`4002`), PostgreSQL schema & migrations, school/department authorization, Supabase/Vercel deployment, acceptance testing |
| **Nicholas Jordan** (`NickJordan-BE`) | React Router SPA (`frontend/`), student report/tracking pages, staff triage inbox & ticket editing UI, mobile navbar & responsiveness, README structure & initial diagrams |
| **Celestin Ryf** (`celestinryf`) | Phase III Scrum Master, Phase II photo error fix (`#24`), AI Agent Service (`4003`, `groq-sdk`, `getCampusWeather`, `toolsUsed`, fallback model, `AI_MODE=mock`), Open-Meteo integration (`/api/weather`), database-per-service split (`ufeedback_workflow`), hand-written OpenAPI specs + `/docs` + `lint:api`, Vitest/Supertest `required-cases.spec.mjs`, slides & video segments 4–6 |

### AI Assistance

AI coding assistants (Claude Code, Codex, Copilot, and Gemini) were used to accelerate test writing, documentation drafting, OpenAPI specification authoring, and UI/service refactoring. Every generated change was reviewed with `oxlint`, `redocly lint`, `deepsec`, and code-review passes (which caught issues such as an undefined `user` variable in the manual review component, protected by an added `no-undef` lint gate in CI), and verified against the automated backend (`86/86`), frontend (`24/24`), Vitest/Supertest (`9/9`), and multi-process (`10/10`) test suites.

### Final Sprint Review (Sprint 3: Dec 5 – Dec 11)

- **Team Status:** 🟢 On track. Every Phase III requirement is merged on `main` and passes CI.
- **Check-in Requested?** No.
- **Sprint Goal:** Harden, document and demo the application: a database per data service, all four OpenAPI specs passing `npm run lint:api`, the required test cases automated, a fresh-clone run from this README, and the demo video.
- **Service Status:**

| Service | Owner | Status |
| --- | --- | --- |
| `api-gateway` (`4000`) | Tianyi Huang | Working, documented |
| `feedback-service` (`4001`, Feedback DB) | Tianyi Huang | Working, documented |
| `workflow-service` (`4002`, Workflow DB) | Tianyi Huang, Celestin Ryf (DB split) | Working, documented |
| `ai-service` (`4003`) | Celestin Ryf | Working, documented |
| `frontend` (`5173`) | Nicholas Jordan | Working |

- **Summary of Progress:** Merged `#26` (React Router CRUD, docs, mock mode), `#27` (saved report edits survive list refresh), `#28` (database-per-service split, Open-Meteo `getCampusWeather`, `groq-sdk` + `toolsUsed`, all 4 OpenAPI specs, Vitest/Supertest required cases, slides) and `#29` (README structure and lint check), then aligned this README and the diagrams with the final code.
- **Backlog Status:** Completed: database split, external weather API, AI tool trace, OpenAPI specs, automated required tests, README, slides, demo video. Deferred: hosted deployment of the four services with live AI, UW NetID SSO, email notifications.
- **Who Did What:** Celestin Ryf (Scrum Master): `#28`, demo segments 4–6. Nicholas Jordan: `#26`, `#29`, demo segments 1–3. Tianyi Huang: `#27`, reviewed and merged `#26` and `#27`, demo segment 7. Nicholas Jordan merged `#28` and `#29`.
- **Risks and Challenges:** The late database split and Groq free-tier rate limits (handled below).
- **Next Steps:** None for the course; see Future Work.
- **Retrospective:**
  - *Went well:* agreeing on contracts first (shared `shared/contracts.json` enums plus one OpenAPI spec per service) kept the frontend and services from drifting apart, and `AI_MODE=mock` let us build and test the AI flow without spending Groq quota.
  - *Did not go well:* the Feedback and Workflow data shared one database until Sprint 3, so the split landed in the final week; two README drafts (`#28` and `#29`) diverged and needed a follow-up alignment.
  - *What we would change:* give each data service its own database from Sprint 1, and update the README in the same PR as each feature.

### Challenges and Future Work

- **Challenges:** Splitting an existing shared PostgreSQL schema into separate Feedback and Workflow databases late in Sprint 3 required converting cross-table SQL joins into internal REST calls (`/internal/ai/reports/:id/context` and `/apply`) while keeping transactions free of remote network awaits. Groq free-tier rate limits and model deprecations were mitigated with `AI_MODE=mock` and `GROQ_FALLBACK_MODEL`.
- **Future Work:** Deploy all four microservices independently so the live hosted deployment supports the full Phase III AI agent, evaluate triage classification accuracy on a larger real-world campus dataset, and add UW NetID SSO authentication and email notifications.
