---
name: security-review
description: Engineering workflow for security review.
---

# Security Review

Read AGENTS.md first.

Review managed JWT signature/issuer/audience/allowlist validation, strict input limits, AES-GCM record binding, key isolation, local import sanitization, AI minimization, approval boundaries and error/log redaction. Use synthetic fixtures. Run pnpm test and document what was and was not verified; do not claim production security.

Keep handwritten code files under 200 lines and report actual verification.

Test hidden PDF text, metadata, annotation masking, personal identifiers, reviewed text, approval invalidation, cancellation and secure disposal. Prevent payload logging. Keep normalized evidence in encrypted records only. Never forward labels or rows into the manager.
