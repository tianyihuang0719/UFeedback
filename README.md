# UFeedback

📣 **UFeedback — Campus Feedback That Gets Acted On**<br>
**Group 09 · TCSS 460 · Autumn 2026**<br>
Members: Nicholas Jordan, Celestin Ryf, and Tianyi Huang
Demo video submission path: `docs/UFeedback.mp4`

## 1. Overview

Students often have no quick way to report campus problems or find out what happened afterward. UFeedback lets students and campus visitors submit location-based feedback, follow its status, and lets staff route issues, create maintenance tickets, and share updates. Target users are students/visitors, facilities/dining/events staff, and school administrators. School membership is self-declared; registration does not verify enrollment.

| Final feature | Status | Notes |
| --- | --- | --- |
| Location-based feedback, anonymous tracking, accounts, and school/department access | Implemented | Three UW campuses; logged-in students can also view their reports. |
| Staff triage, issue grouping/merging, status updates, tickets, statistics, and summaries | Implemented | Staff-written summaries and the manual review workflow are available. |
| Private photo attachments | Implemented | Upload and authorized retrieval are implemented |
| Phase III AI triage, conditional ticket tool, and grounded summary draft | Implemented | Implemented in the local multi-service stack; not deployed to production. AI output requires staff review. |
| Production AI, email notifications, and UW NetID/OIDC | Deferred | The live Vercel deployment keeps AI disabled; email and OIDC are out of scope. |

### Phase II feedback response

| Phase II feedback | Response | Status |
| --- | --- | --- |
| Plan Phase III service boundaries early; splitting the current app into microservices is a large change. | Defined separate API Gateway, Feedback, Workflow, and AI Agent services with explicit ports and service-to-service API boundaries. Their local implementation and request flows are documented below. | Implemented in the local Phase III stack; deployment of these services to production remains future work. |
| Give each member visible ownership and commits for the remaining work. | Organized the work into A (frontend), B (Gateway/Feedback/Workflow), and C (AI and validation) areas, with service ownership shown in the architecture table. | Role-level ownership is documented;

## 2. Architecture

The Phase III stack is four independently started Express processes behind one public gateway. The services currently use **one shared PostgreSQL database** with logical table ownership, not a separate database instance per service. Production is different: Vercel currently runs the combined API entry point with Supabase PostgreSQL/private Storage; the Phase III gateway and three services are not deployed there.

| Service | Port | Responsibility | Data owned / used | Services or APIs called | Owner |
| --- | ---: | --- | --- | --- | --- |
| React + Vite frontend | 5173 | Student and staff UI | None | Public API through Gateway | A — frontend |
| API Gateway | 4000 | Public routes, forwarding, health, OpenAPI/Swagger | None | Feedback, Workflow, and AI services | B — backend |
| Feedback Service | 4001 | Accounts, campuses, locations, reports, photos, scoped statistics | Users, schools, locations, reports, photo metadata | Shared PostgreSQL; local photo store (or Supabase Storage in production) | B — backend |
| Workflow Service | 4002 | Staff inbox, issue lifecycle, tickets, updates, summaries, AI job persistence | Issues, tickets, status history, updates, summaries, AI job/usage records | Shared PostgreSQL | B — backend |
| AI Agent Service | 4003 | Staff-triggered triage and weekly-summary orchestration | No separate database; requests persistence through Workflow | Groq API; Feedback stats API; Workflow internal AI operations | C — AI |

The role labels A/B/C follow the team plan; Internal services validate gateway/service credentials and user authorization; browsers call only the Gateway.

### Microservices architecture

[Microservices architecture diagram](docs/images/microservices-architecture.txt).

The local processes use the same PostgreSQL instance; the labels on the database arrows show logical ownership. The production box is shown separately because the Phase III microservices are not part of the current Vercel deployment. Supabase is the production database/storage API;

### AI agent sequence

[AI agent sequence diagram](docs/images/ai-agent-sequence.txt).

## 3. Data

All service processes connect to the shared PostgreSQL schema. The local Phase III launcher uses persistent embedded PostgreSQL on port 55432; the production combined backend uses Supabase PostgreSQL over TLS. PostgreSQL fits the relational report → issue → ticket/history model and supports transactions for authorization-sensitive updates. Photos are binary, so the app stores object metadata in PostgreSQL and the image in a private local directory during local development or a private Supabase Storage bucket in production. Shared frontend/API enums live in `shared/contracts.json`, not in a database table.

| Logical owner / entities | Representative fields |
| --- | --- |
| Feedback — `users`, `schools`, `locations` | User: `id`, `username`, `school_id`, `role`, `department`; location: `id`, `name`, `building`, `school_id`, `active`. |
| Feedback — `reports` and photo metadata | Report: `id`, `issue_id`, `location_id`, `category`, `rating`, `description`, `anonymous`, `tracking_hash`, `triage_json`, `created_at`; photo record: report link, private storage key, content metadata. |
| Workflow — `issues`, `tickets`, history, updates | Issue: `id`, `location_id`, `category`, `urgency`, `status`, `assignee_id`; ticket: `issue_id`, `status`, `source`, `reason`; history/update rows keep actor, message, and timestamp. |
| Workflow — `weekly_summaries`, AI job/usage records | Summary: date range, category, content, statistics snapshot, source, draft/published status; AI job: report, status, attempts, error code, result. |

The following are **illustrative, synthetic examples**, not rows loaded by default. AI report examples use the repository's fixture scenarios.

| Entity | Sample records |
| --- | --- |
| Location | `UWT-GWP` — Garretson Woodruff & Pratt, Tacoma; `UWT-UWY` — University YMCA Student Center, Tacoma. |
| User | `local.facilities` — `uw-tacoma`, staff, facilities; `local.dining` — `uw-tacoma`, staff, dining. |
| Report | `heating` — facilities, rating 2, “The heater has stopped working and the classroom is occupied and very cold.”; `wifi` — facilities, rating 2, “Wi-Fi keeps disconnecting during class, but there is no safety issue.” |
| Issue | `issue-heating-demo` — `UWT-GWP`, facilities, urgent, open; `issue-wifi-demo` — `UWT-GWP`, facilities, normal, open. |
| Ticket | `ticket-heating-demo` — `issue-heating-demo`, open, AI-requested; `ticket-inspection-demo` — another facilities issue, open, staff-created. |
| Weekly summary | `summary-week-demo` — facilities, AI source, draft with saved statistics/evidence; `summary-month-demo` — facilities, staff source, published. |

## 4. API

The Gateway is the only public API surface. This table summarizes the public routes; request/response schemas, auth requirements, validation, and error formats are documented in the [Gateway Swagger UI](http://127.0.0.1:4000/docs/) and [API contract](backend/docs/API.md). Individual microservices do not expose separate Swagger UIs.

| Method | Path | Service | Purpose |
| --- | --- | --- | --- |
| GET | `/health`, `/openapi.json`, `/openapi.yaml` | Gateway | Service health and API documentation. |
| GET | `/api/meta`, `/api/schools`, `/api/locations`, `/api/locations/:id`, `/api/locations/:id/qr`, `/api/similar` | Feedback | Features, campus/location catalog, QR, and public similar-issue suggestions. |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/recover`, `/api/auth/recovery-code` | Feedback | Register/login, revoke session, recover account, rotate recovery code. |
| GET | `/api/auth/me` | Feedback | Get current signed-in account. |
| POST | `/api/reports` | Feedback | Submit feedback and receive private tracking capability. |
| GET | `/api/my/reports`, `/api/reports/:reportId` | Feedback | List a student's reports or track a report. |
| PATCH, DELETE | `/api/reports/:reportId` | Feedback | Edit or archive an authorized report. |
| GET, POST | `/api/reports/:id/photos` | Feedback | List or upload private report photos. |
| GET | `/api/photos/:id` | Feedback | Read an authorized private photo. |
| POST | `/api/admin/roles` | Feedback | Change a same-school account's student/staff role. |
| GET | `/api/staff/stats`, `/api/staff/users`, `/api/staff/issues` | Feedback; Workflow for users/issues | Read scoped statistics, assignable staff, and the staff inbox. |
| GET, PATCH | `/api/staff/issues/:id` | Workflow | Read issue details or update issue routing/assignment. |
| POST | `/api/staff/issues/:id/status`, `/api/staff/issues/:id/updates`, `/api/staff/issues/:id/merge` | Workflow | Change status, post reporter-visible update, merge issues. |
| POST | `/api/staff/reports/:id/triage` | Workflow | Save staff triage decision. |
| POST | `/api/staff/issues/:id/tickets`, `/api/staff/tickets/:id/cancel` | Workflow | Create/retrieve or cancel a maintenance ticket. |
| GET, POST | `/api/staff/summaries` | Workflow | List summaries or save a staff-written draft. |
| POST | `/api/staff/summaries/:id/publish` | Workflow | Publish an authorized summary draft. |
| POST | `/api/staff/reports/:id/ai` | AI | Run staff-triggered report triage; may request an eligible ticket. |
| POST | `/api/staff/summaries/generate` | AI | Generate an evidence-grounded weekly draft. |

The Gateway forwards browser requests to the responsible service. For AI summaries, the AI service obtains an authorized scope through Workflow, fetches actual scoped statistics from Feedback, then asks Workflow to validate and save the draft. For triage, it validates Groq's structured decision and sends any conditional ticket request to Workflow, which rechecks authorization, current issue state, and ticket policy before writing.

Run `npm run lint:api` to check shared API enums and AI fixture records against the contracts, then verify the checked-in Gateway OpenAPI document matches the public route registry.

## 5. AI Agent

**User task:** a staff member asks the agent to triage one report or draft a weekly summary for their authorized school/department and date range. The agent is an orchestration service, not an autonomous background worker: a staff action initiates each task.

| Tool | Purpose and arguments | Service called |
| --- | --- | --- |
| `getFeedbackStats` | Read the server-selected authorized statistics snapshot; arguments are `{}` so the model cannot widen the scope. | Feedback Service (`GET /api/staff/stats`), via AI Agent Service. |
| `createMaintenanceTicket` | Request one ticket with `{ "reason": "..." }`; available only for a validated facilities + urgent + `needsReview: false` decision. The server supplies the report, issue, location, and actor context. | Workflow Service internal AI operation. |

**Output schema.** Triage returns `{ job, decision, ticket }`. `decision` contains `category`, `subcategory`, `sentiment`, `urgency`, `reason`, and `needsReview`; `ticket` is `null` or the server-created/retrieved ticket. Summary generation returns `{ id, status: "draft", source: "ai", content, stats, evidence }`; evidence contains a headline and points citing validated issue IDs. Staff must review and explicitly publish a draft.

Example `toolsUsed` trace below is an **illustrative trace format**, not a field in the public API response:

```json
{
  "toolsUsed": [
    {
      "name": "createMaintenanceTicket",
      "arguments": { "reason": "Inspect and repair the reported leak." },
      "service": "workflow",
      "result": { "created": true, "status": "open" }
    }
  ]
}
```

**Guardrails:** model arguments use strict schemas and reject unexpected fields; report text is treated as untrusted input; server scope and authorization are not model-controlled; ticket eligibility and issue freshness are checked in Workflow transactions; manual staff decisions cannot be overwritten; retries do not create duplicate active tickets; summary citations must refer to returned issue IDs; summaries are drafts pending staff review; a daily AI task limit applies. If AI is unavailable, manual report submission and staff processing remain available.

**Limitations and ethics:** classification quality has not been evaluated on a representative campus dataset, and local synthetic checks do not establish real-world accuracy. Feedback may contain personal or sensitive details and is sent to Groq when live AI is explicitly enabled, so avoid unnecessary personal data and keep provider credentials server-side. Bias in language, ratings, or reporting patterns may affect categorization; staff must verify consequential decisions. Do not treat model output as fact, a completed repair, or a substitute for emergency reporting or professional judgment. Production AI remains disabled.

## 6. Setup and Run

**Prerequisites:** Node.js 24 (the current package engine is `>=24.14.0 <25`), npm, and a database only if supplying your own local PostgreSQL connection. The default local Phase III setup starts its own persistent PostgreSQL instance; no cloud account or Groq key is required for mock mode.

From the repository root:

```sh
npm run install-all
npm start
```

`install-all` installs root/backend/frontend dependencies, creates local service secrets under ignored `backend/data/phase3/`, and copies the AI service's example environment file if needed. On first start, database migrations create the schema and seed the active campus/location catalog. It does not create demo users or reports. Do not run `npm run setup` for the Phase III stack; that command sets up the separate combined-backend development mode.

| Environment example | What it configures |
| --- | --- |
| `frontend/.env.example` | Browser API base URL and Vite proxy target for `npm run dev`; `npm start` configures the Phase III proxy itself. |
| `backend/.env.example` | The separate combined-backend development mode (port 3001), local storage, and optional PostgreSQL/Supabase settings. |
| `backend/ai-service/.env.example` | Groq settings. Defaults to `AI_ENABLED=0`; set `AI_ENABLED=1` and provide `GROQ_API_KEY` to use live Groq calls locally. |

For a no-credential AI walkthrough using the fixture-backed model, run:

```sh
AI_MODE=mock npm start
```

The mock still exercises the same gateway and service-to-service tool paths. For the live local Groq option, set its values in `backend/ai-service/.env` and restart. Never put provider/service secrets in browser `VITE_*` variables.

| URL / port | Service |
| --- | --- |
| `http://127.0.0.1:5173` | React app |
| `http://127.0.0.1:4000` | Public API Gateway |
| `http://127.0.0.1:4000/docs/` | Swagger UI |
| `http://127.0.0.1:4000/openapi.yaml` | OpenAPI document |
| `http://127.0.0.1:4000/health` | Gateway and service health |
| `127.0.0.1:4001`, `:4002`, `:4003` | Feedback, Workflow, and AI services (internal; do not call from browser) |
| `127.0.0.1:55432` | Local PostgreSQL |

**How to test the main features**

1. Open the app and submit a guest report; save its private tracking code and verify the status page.
2. Register a student account to see signed-in report history. For staff testing, create a local staff user in another terminal with `npm run create-user -- --username facilities.staff --name "Facilities Staff" --school uw-tacoma --role staff --department facilities` (the CLI prompts for a password).
3. Sign in as staff, inspect the issue inbox, update status, add a reporter-visible update, and create/retrieve a maintenance ticket.
4. Restart with `AI_MODE=mock npm start`, run AI triage on an eligible synthetic facilities report, and generate a weekly draft from a date range with reports. Review the draft before publishing.

## 7. Testing

The root `npm test` command runs the backend suite. The current run passed **51 tests, 0 failed**. Phase III multi-process integration passed **7 tests, 0 failed**, including gateway/OpenAPI parity, private tracking/photos, scoped AI summary generation, ticket idempotency, stale-context rejection, and AI-outage behavior.

| Command | Result |
| --- | --- |
| `npm test` | **PASS** — 51 passed, 0 failed. |
| `npm run test:phase3` | **PASS** — 7 passed, 0 failed. |
| `npm run lint:api` | Checks shared enums/AI fixtures and Gateway/OpenAPI route parity. |

The API parity test is `backend/test/gateway-openapi.test.js`; run the complete backend tests with `npm test`.

## 8. Team

| Member | Contribution / ownership recorded in the project plan |
| --- | --- |
| Celestin Ryf | Group member; individual B assignment. |
| Nicholas Jordan | Group member; individual A assignment. |
| Tianyi Huang | Group member; individual C assignment. |
| A — frontend | React student/staff interfaces and browser integration + Docs |
| B — backend | API Gateway, Feedback/Workflow services, database, authorization, and deployment. |
| C — AI | AI Agent Service, model/tool integration, evaluation, and demo verification. |

### AI Assistance

AI assistance was used to help implement some features, check exhaustive testing, and help debug APIs.
Tools like Claude and Copilot were used. All AI generated output was checked and verified via 
hand written requirements, tests, and manually verified workflows. Other features, documentation,
routes, and workflows were implemented ourselves and checked with AI to verify the correctness

### Final Sprint Review

### Challenges and Future Work
