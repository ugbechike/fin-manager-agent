---
name: api-contract
description: Engineering workflow for api contract.
---

# Api Contract

Read AGENTS.md first.

Edit packages/api-contracts as the single source. Add @Contract on Nest endpoints. Run pnpm api:generate, pnpm typecheck and pnpm api:check after committing generated changes. Never hand-edit generated clients. Review unknown-key rejection and response validation.

Keep handwritten code files under 200 lines and report actual verification.

Use AnalysisInput only for reviewed, redacted page arrays. Keep final ReviewedDocument free of pages and observations. New normalized evidence belongs only on the verified import route. Maintain opaque IDs for local-only import. Regenerate the client and verify response parsing.
