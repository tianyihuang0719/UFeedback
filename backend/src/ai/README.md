# AI integration

provider.js implements an explicitly enabled OpenAI Responses adapter. service.js binds decisions and tools to server-loaded records, enforces permissions/budgets and persists outcomes. evaluate.js is an opt-in live evaluation runner.

Triage first produces the six agreed fields. A separate tool-selection step may request createMaintenanceTicket; the server only allows facilities + urgent + needsReview=false, with no model-selected issue/location/authority. Tool outcomes go back to the provider; acknowledgement failure retains an already executed ticket.

Staff overrides are protected. Concurrent issue changes invalidate AI context. Grouped reports do not silently replace shared staff routing. Invalid, refused, incomplete or unavailable responses leave a reviewable report.

Summary generation requires a getFeedbackStats tool call, uses an actor-scoped immutable snapshot, validates referenced IDs and keeps narrative free of numerical digits; exact counts/averages are rendered from the snapshot. This structural grounding does not prove every semantic statement; staff review is still required before publication.

Default tests use injected offline transports. They verify boundaries, not model accuracy. Live evaluation requires explicit opt-in, configured credentials and budget. Ten synthetic cases are preliminary judgments, not a representative campus safety benchmark.
