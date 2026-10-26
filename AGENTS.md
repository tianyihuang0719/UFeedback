# UFeedback repository instructions

- Read README.md, CONTRIBUTING.md and docs/TEAM.md before implementation.
- This is a three-person course project. Frontend lives in frontend/; backend and database in backend/; role C's AI workspace is backend/src/ai/, backend/test/ai/ and backend/fixtures/ai/.
- Coordinate changes to backend routing, domain services, SQL schema and shared/contracts.json with the relevant owners. Never silently change response fields or enum meanings.
- Preserve persistent data. Schema changes require a versioned migration, not deleting local databases.
- Keep provider credentials and runtime databases out of Git. VITE_* values are public browser configuration.
- The zero-cost production target is Vercel Hobby + Supabase Free. AI is explicitly disabled in the Vercel entry. OIDC/SMTP/scheduler fixtures live only in backend/test/legacy; do not reconnect them or claim live provider/deployment success without verification.
- Account school membership is self-declared and fixed; every privileged read/write must enforce school plus department scope. Preserve all existing migration/security regression coverage.
- Run npm run check for relevant implementation changes; live paid model evaluation stays opt-in.
- Branch per task and use pull requests into main. Do not force-push main or shared branches.
