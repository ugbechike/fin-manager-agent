---
name: security-review
description: Engineering workflow for security review.
---

# Security Review

Read AGENTS.md first.

Review managed JWT signature/issuer/audience/allowlist validation, strict input limits, AES-GCM record binding, key isolation, local import sanitization, AI minimization, approval boundaries and error/log redaction. Use synthetic fixtures. Run pnpm test and document what was and was not verified; do not claim production security.

Keep handwritten code files under 200 lines and report actual verification.

Test blanket network denial, stripped credentials, pinned model integrity, privacy checks and encrypted export cleanup. Reject raw fields, prompt injection, tampering and wrong passwords. Never send a file or labels to the manager.
