---
name: api-contract
description: Engineering workflow for api contract.
---

# Api Contract

Read AGENTS.md first.

Edit packages/api-contracts as the single source. Add @Contract on Nest endpoints. Run pnpm api:generate, pnpm typecheck and pnpm api:check after committing generated changes. Never hand-edit generated clients. Review unknown-key rejection and response validation.

Keep handwritten code files under 200 lines and report actual verification.

Keep merchant values in the shared business catalog. Reject unknown statement fields, file references and arbitrary merchant strings. Preserve existing signed minor units and legacy transactions. Regenerate the API client whenever schemas change.
