> English version of [docs/TEAM.md](../TEAM.md). If the two differ, the original is the source of truth.

# Three-Person Division of Work and Interface Boundaries

Names from the proposal are not bound yet. The three people choose A, B, and C based on their actual abilities; CODEOWNERS and issue assignees will be updated once GitHub usernames are known.

| Role | Work | Main directories | Completion criteria |
| --- | --- | --- | --- |
| A Frontend | Student side, staff side, mobile adaptation, API connection | frontend/ | Real submission, tracking, login, processing, and statistics pages are usable |
| B Backend | Database, permissions, business APIs, tickets, AI execution boundary, data deployment | backend/src/, excluding ai/ | Data and permissions are correct, integrated with frontend/AI, data retained after deployment |
| C AI and verification | Models, prompts, tool requests, weekly reports, evaluation, overall demo verification | backend/src/ai/, backend/test/ai/, backend/fixtures/ai/ | Real AI completes user tasks, tools actually execute, numbers have sources |

These are primary areas of responsibility, not a ban on collaboration. Coordinate with the owner before cross-directory changes, and avoid independent simultaneous edits to the same schema, route, or shared contract.

## Fixed collaboration boundaries

- The frontend calls the API according to `backend/docs/API.md` and does not guess fields on its own.
- Categories, statuses, and urgency levels use `shared/contracts.json`. `npm run check:contracts` checks consistency with the backend enums.
- AI first delivers modules with clear inputs/outputs; B + C integrate them into the workflow together. C does not modify the database directly to bypass backend permissions and auditing.
- The model provides classification, reasoning, and tool requests; whether execution is allowed is verified server-side. Report association, location, and execution permissions come from trusted server context.
- The backend currently has real manual processing APIs and no live AI. The frontend must show the current real feature status.
- A and C can work on their modules in parallel; B maintains the existing APIs and arranges small-step integration.

## Shared file coordination

| File | Coordination |
| --- | --- |
| backend/src/schema.sql, migration files | B maintains them and explains upgrade steps |
| backend/src/app.js, domain.js, stats.js | B maintains, C collaborates through integration PRs |
| shared/contracts.json, backend/docs/API.md | Confirmed jointly by the roles involved |
| Root package.json, scripts/, .github/ | Coordinated by the repository maintainer; defaults to the current repository owner |
| frontend/package-lock.json | A updates when changing dependencies |
| backend/package-lock.json | B/C coordinate before adding dependencies to avoid simultaneous conflicts |

## Current maintenance order

The core student/staff interfaces and manual business flows are implemented; the next step should not restart development from zero. A owns browser/mobile acceptance and experience fixes; B owns the Supabase/Vercel launch, school permissions, and backup and restore; C owns the later real AI integration, offline and real sample evaluation, and demo acceptance. The current zero-cost online version force-disables AI and cannot be claimed to meet the final AI requirement.

Update main first every day, then create or continue your own task branch. Push at the end of the day, and merge complete small features through PRs. Code and migration scripts are shared; databases, photos, account passwords, and .env are not synced through Git.
