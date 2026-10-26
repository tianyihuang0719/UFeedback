# AI evaluation tests

Role C owns this directory. Add `*.test.js` files here; `npm --prefix backend test` discovers them automatically.

Separate offline boundary tests from live-provider evaluation. Live calls must be explicitly enabled with credentials and a budget; CI must not depend on paid model calls.

Evaluate category, urgency, needs-review behavior, tool invocation, duplicate prevention, and summary grounding. Report false positives and missed urgent cases separately. No evaluation suite is implemented in this directory yet.
