# Shared contract

`contracts.json` defines the first agreed vocabulary for frontend, backend and AI.
The complete HTTP contract is [backend/docs/API.md](../backend/docs/API.md).

Before renaming fields, changing enum values, adding authentication requirements or changing response shapes:

1. Open an issue tagged `area:contract` and explain affected callers.
2. Agree with the affected module owners.
3. Update the contract, API documentation and callers in the same PR, or introduce a compatible new field first.
4. Run `npm run check`.

This file does not implement AI or generate runtime types. `check:contracts` verifies agreement with backend enum constants and validates the starter AI evaluation dataset.
