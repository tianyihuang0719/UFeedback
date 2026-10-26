# Offline AI tests

The default backend test command discovers automation.test.js. These tests use injected fake transports/providers and make no paid calls. They cover configuration gating, strict output shapes, allowed tools, actual ticket side effects, idempotence, staff overrides, concurrency, failure handling, budget limits, grounded summary evidence and evaluation error accounting.

To measure real model outputs later, follow docs/EXTERNAL_CONNECTIONS.md. Record per-case outcomes and denominator coverage; do not treat errors as correct classifications or claim population accuracy from the small synthetic dataset.
