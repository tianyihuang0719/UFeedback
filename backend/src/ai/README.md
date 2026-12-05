# Legacy AI adapter

This directory contains the earlier combined-backend AI adapter and evaluation code. It is not the Phase III Groq service used by the local multi-service deployment; that implementation is in `backend/ai-service/`.

The current Vercel entry point uses the combined backend and forces AI off. Phase III Groq triage, tool execution, and grounded summary generation are documented in the [root README](../../../README.md). The multi-service implementation validates model output and tool arguments, enforces staff scope and an AI task budget, protects staff overrides, and requires staff review before publishing a generated summary.

Offline tests verify integration boundaries, not model accuracy. Live-model evaluation is opt-in and must be reported separately from those tests; a small synthetic sample is not a representative campus-safety benchmark.
