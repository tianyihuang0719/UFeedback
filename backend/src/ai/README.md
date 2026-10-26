# AI owner workspace

This module is reserved for role C. No live model integration is implemented yet.

Work here without editing the backend owner's routing, authentication, SQL schema or domain services unless you coordinate first.

## Planned boundary

- Export an async triage function consuming a server-provided report context.
- Return category, subcategory, sentiment, urgency, one-line reason and needsReview, using `shared/contracts.json` vocabulary.
- Treat report text as untrusted content. Execution permissions, report identity, location and allowed side effects come from the server, not model-supplied authority.
- For the agentic requirement, let the model request a narrowly scoped maintenance tool. The backend owner validates and executes it, checks for duplicate tickets and records the actual result.
- Do not silently replace failed model calls with successful AI labels. Persist feedback and send failures to review.
- Weekly summaries consume backend statistics and link to source issue IDs; keep drafts until staff publish them.
- Provider secrets are server-side only, kept in local ignored environment files or deployment secrets.

Coordinate an integration PR with role B. Merely returning a string such as "ticket created" is not a real tool execution.

Starter cases: `backend/fixtures/ai/reports.json`. Add AI evaluation tests under `backend/test/ai/` so the existing backend test command discovers them. Current case expectations are provisional team judgments, not a validated campus safety policy.
