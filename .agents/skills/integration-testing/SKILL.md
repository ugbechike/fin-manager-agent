---
name: integration-testing
description: Engineering workflow for integration testing.
---

# Integration Testing

Read AGENTS.md first.

Test real module boundaries with synthetic data. Mock only external model/auth services where necessary, test database separately against PostgreSQL, and verify failures cannot mutate durable state. Run pnpm test. Include authorization, idempotency, approvals and validation rejection cases.

Keep handwritten code files under 200 lines and report actual verification.

Exercise the two separate consent boundaries with synthetic pages and mocked Responses. Check retry isolation, idempotency, incomplete evidence, transfer pairs and encrypted rollback. Run e2e/ios/pdf/privacy.sh on macOS.
