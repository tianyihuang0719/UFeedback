> English version of [docs/PROJECT.md](../PROJECT.md). If the two differ, the original is the source of truth.

# Current Project Scope

The original Phase I proposal is saved in phase1-proposal.pdf. The core of the app stays the same: scan a code or pick a location to give feedback, ratings and photos, anonymous tracking, staff review, internal maintenance tickets, processing updates, statistics, and weekly reports.

Adjustments confirmed with the user:

- Vercel Hobby + Supabase Free, with a cost target of 0.
- Username/password registration and login, school chosen at registration; the school is self-reported and enrollment is not verified.
- Data is isolated by school; staff are further restricted by department. Self-registration cannot obtain staff or admin permissions.
- Account recovery codes replace email resets; in-app tracking replaces SMTP notifications.
- AI is disabled in production; adapters and offline evaluation are kept, and later integration still has to be done separately. The current manual flow must not be presented as real AI.
- PostgreSQL and private object storage replace the production local SQLite/file directory.
- Black, white, and gray interface, keeping only essential task instructions.

The manual-processing version is deployed; the 13-account acceptance record is 105 of 110 items passed and 5 not run. G10 has been fixed and production regression is complete, see the [acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md). The final course requirements still include an AI feature with real user tasks; turning AI off for now means that final requirement is not yet met. The deadline, the full grading criteria, and the accounts of the other two teammates are still to be filled in.

Duplicate suggestions use keyword matching on staff-approved public titles, not AI semantic detection. The school ticket system is implemented inside the app. The current schools are UW Tacoma, UW Bothell, and UW Seattle, with building directories from the official maps; the original demo school and old locations are only disabled, with existing records kept. The directory and sources are in [CAMPUS_LOCATIONS.md](CAMPUS_LOCATIONS.md).
