> English version of [docs/EXTERNAL_CONNECTIONS.md](../EXTERNAL_CONNECTIONS.md). If the two differ, the original is the source of truth.

# External Resources

The current production deployment only needs GitHub, Vercel Hobby, and Supabase Free. The public repository `tianyihuang0719/UFeedback`, the Vercel project `ufeedback`, and the dedicated Supabase project `ufeedback` have been set up and verified online. The production address is [UFeedback](https://ufeedback-tianyi.vercel.app/), deployed from `main`. Detailed configuration and free-tier limits are collected in [DEPLOYMENT.md](DEPLOYMENT.md); the actual acceptance scope is in the [acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md).

NetID/OIDC, school APIs, email/SMTP, paid domains, long-running servers, and model keys are not needed by the current production site.

The Phase III Groq tool integration is implemented in the local multi-service environment; real model calls are opt-in for local testing. The Vercel entry point force-disables AI requests. Before enabling production AI, deploy the gateway and three services, configure server-side model credentials and a budget, and verify end-to-end authorization and classification/summary quality; see the [deployment guide](DEPLOYMENT.md).

The old NetID, email, and long-running scheduler code lives only in backend/test/legacy/, kept to preserve migration regression coverage. It is not loaded into the app, not installed as a production dependency, and not a currently live feature.
