---
name: integration-testing
description: Engineering workflow for integration testing.
---

# Integration Testing

Read AGENTS.md first.

Test real module boundaries with synthetic data. Mock only external model/auth services where necessary, test database separately against PostgreSQL, and verify failures cannot mutate durable state. Run pnpm test. Include authorization, idempotency, approvals and validation rejection cases.

Keep handwritten code files under 200 lines and report actual verification.

Test cancellation, parse errors, disposal errors and source preservation. Verify mismatched balances roll back the entire import and repeated submissions preserve identity. Exercise encrypted imports against isolated PostgreSQL.
