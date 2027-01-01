---
name: security-review
description: Engineering workflow for security review.
---

# Security Review

Read AGENTS.md first.

Review managed JWT signature/issuer/audience/allowlist validation, strict input limits, AES-GCM record binding, key isolation, local import sanitization, AI minimization, approval boundaries and error/log redaction. Use synthetic fixtures. Run pnpm test and document what was and was not verified; do not claim production security.

Keep handwritten code files under 200 lines and report actual verification.

Trace statement bytes from picker through cleanup. Require closed merchant values, strict nested requests, single-account reconciliation, encrypted summaries and redacted model tools. Test source preservation and failure paths with synthetic data.
