---
name: nestjs-module
description: Engineering workflow for nestjs module.
---

# Nestjs Module

Read AGENTS.md first.

Create a domain module with controller/service/repository boundaries. Validate requests and responses with canonical Zod contracts; add OpenAPI operation IDs. Require AuthGuard. No controller SQL or financial calculations. Integration-test invalid input and unauthorized access.

Keep handwritten code files under 200 lines and report actual verification.

Separate the guarded, no-store analysis endpoint from the atomic verified save. Keep the interpreter free of database and mutation tools. Validate source, account, periods, totals, occurrence and overlaps. Reject file bodies and unreviewed projections.
