---
name: nestjs-module
description: Engineering workflow for nestjs module.
---

# Nestjs Module

Read AGENTS.md first.

Create a domain module with controller/service/repository boundaries. Validate requests and responses with canonical Zod contracts; add OpenAPI operation IDs. Require AuthGuard. No controller SQL or financial calculations. Integration-test invalid input and unauthorized access.

Keep handwritten code files under 200 lines and report actual verification.

Keep statement routes JSON-only and review-gated. Revalidate statement bounds and signed totals with the financial engine inside the transaction. Use the existing encrypted imports record kind. No document endpoints.
