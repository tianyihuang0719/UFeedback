# UFeedback repository instructions

- Read README.md, CONTRIBUTING.md and docs/TEAM.md before implementation.
- This is a three-person course project. Frontend lives in frontend/; backend and database in backend/; role C's AI workspace is backend/src/ai/, backend/test/ai/ and backend/fixtures/ai/.
- Coordinate changes to backend routing, domain services, SQL schema and shared/contracts.json with the relevant owners. Never silently change response fields or enum meanings.
- Preserve persistent data. Schema changes require a versioned migration, not deleting local databases.
- Keep provider credentials and runtime databases out of Git. VITE_* values are public browser configuration.
- The AI/OIDC/SMTP adapters are implemented, but external services remain disabled without configuration and are not live-verified. Do not claim AI success, email delivery or deployment without verification.
- Run npm run check for relevant implementation changes; live paid model evaluation stays opt-in.
- Branch per task and use pull requests into main. Do not force-push main or shared branches.
