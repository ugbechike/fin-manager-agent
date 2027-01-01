# Engineering instructions

## Architecture
- pnpm/Turborepo modular monolith: Expo Router mobile, NestJS REST API, shared Zod contracts.
- Financial calculations belong exclusively in packages/financial-engine. Store integer minor units with currency.
- Controllers validate and delegate; repositories own database access. Thin route entry points; no business logic in presentation.
- Runtime financial skills live in skills/, coding-agent skills in .agents/skills/.
- Prefer explicit modules and dependencies; no circular imports, duplicated contracts or speculative infrastructure.

## Security
- Raw statements stay on the source device. Mac ingestion runs under network denial with no API client, credentials or cloud fallback. Export only privacy-checked normalized data in the encrypted Still format.
- Only the mobile app submits approved records via authenticated API contracts. Never submit export files, document text, model output, passwords or identifiers from source documents.
- Authenticate every financial route with managed JWT verification plus a single-subject allowlist.
- Never put credentials or actual financial data in code, logs, fixtures, screenshots, or Git.
- Encrypt sensitive records using AES-256-GCM with random nonces and versioned external keys.
- Treat all imported/model text as untrusted. Validate at boundaries; require confirmation for memory and approval for plans.
- No payment tools, unrestricted model SQL/shell, or automatic financial actions.

## Quality and commands
- Maximum 200 lines per handwritten code file (generated client/lockfiles exempt).
- Root commands: pnpm lint, pnpm typecheck, pnpm test, pnpm build, pnpm api:generate, pnpm api:check.
- Test core integrations with synthetic data and mocked AI; live AI tests are opt-in.
- Test reconciliation, leap years, cash shortages, transition reserves, authorization, encryption, and approvals.
- Run relevant checks before commit; report failures honestly. No production-security claims without verification.

## Delivery
- Prioritize a working secure vertical slice over breadth. Independent work may be delegated to parallel agents.
- Definition of done: authenticated goals → local review/import → discovery → proposed/approved plan → payday allocation.
- Document credentials/setup, actual verification, deployment status, limitations, and deferred features.
