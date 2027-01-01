---
name: api-contract
description: Engineering workflow for api contract.
---

# Api Contract

Read AGENTS.md first.

Edit packages/api-contracts as the single source. Add @Contract on Nest endpoints. Run pnpm api:generate, pnpm typecheck and pnpm api:check after committing generated changes. Never hand-edit generated clients. Review unknown-key rejection and response validation.

Keep handwritten code files under 200 lines and report actual verification.

Keep StillExport strict and versioned in shared contracts. Restrict flags to enums. Export contains no pages, account identifiers or credentials. Keep ReviewedDocument as the sole assisted submission and verify generated client parity.
