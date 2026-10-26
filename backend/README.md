# UFeedback backend

Express + SQLite API. Application behavior and current configuration are exposed by GET /api/meta. Root README is the main startup guide; the full contract is [docs/API.md](docs/API.md).

## Features

Local accounts and expiring sessions; student/staff/admin permissions; reports, issues, tickets and audit; manual and optional AI review; private photos; curated similar issues and merging; real statistics and draft/published summaries; notification outbox; optional OIDC; durable AI queue and scheduled weekly drafts.

## Local setup

From the root run npm run setup, then npm run dev. For backend-only startup use npm run dev:backend. Default database is backend/data/ufeedback.sqlite; automatic numbered migrations preserve prior records.

Administrators/staff are created with the management command, never by public role selection:

```text
npm --prefix backend run create-user -- --email staff@example.test --name Staff --role staff --department facilities
```

Password entry is hidden. Staff departments are facilities, dining, events and general. No default passwords exist.

## External adapters

AI requires AI_ENABLED=1, OPENAI_API_KEY and OPENAI_MODEL. The adapter uses the Responses API and validates output locally. Each workflow has bounded calls and output tokens, a timeout and a shared daily task cap; this is not a monetary billing cap. Failures preserve feedback for staff review. Human overrides are protected.

OIDC requires issuer, application credentials, callback and public app URL. It uses PKCE, state, nonce, signature verification and a one-time exchange. It never auto-links a local account by matching email or assigns staff/admin from email domain. See the school-specific claim policy in [external connections](../docs/EXTERNAL_CONNECTIONS.md).

Without SMTP, processing an opted-in notification writes a private .eml preview. SMTP additionally requires an explicit recipient allowlist. Sending to general unverified addresses is intentionally unsupported. A successful transport response is not proof of inbox delivery; live delivery still needs testing.

Photos accept one JPEG/PNG/WebP per upload, 5 MB maximum, 20 megapixels maximum, up to three per report. Files are decoded, re-encoded to WebP and stripped of metadata. Every read checks owner/tracking capability or staff department permission. The upload folder is not public static content.

## Background tasks

The server checks durable AI jobs every 30 seconds and recovers interrupted running jobs on restart. Paid calls remain off without explicit configuration. Optional weekly summaries cover the previous complete Monday-to-Monday UTC week, stay as drafts, and are deduplicated by week/category. Weekly failures have at most three automatic attempts. A configured admin automation account is required; in-app manual generation remains available. Keep one API instance for this SQLite course deployment.

## Verification

npm test runs real HTTP and offline provider/identity tests, without contacting paid external services. Browser flows are verified separately. Operational commands and rollback-safe restore instructions are in [operations](../docs/OPERATIONS.md).

## Remaining external verification

Real model behavior/cost, SMTP sender and recipient delivery, real Google/Microsoft/UW sign-in, public HTTPS, persistent-volume restart behavior and deployed scheduling are not verified without those resources.
