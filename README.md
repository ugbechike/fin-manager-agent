# Private Financial Manager

A single-user Expo iOS app and NestJS API for reviewed CSV and text PDF imports, financial discovery, goals and approved payday allocations. The financial engine is deterministic; AI cannot write financial facts, approve plans or move money.

## Run locally

Use Node 22 and pnpm 10.33.0. See [complete setup](docs/setup.md) for managed authentication, encrypted storage and device access.

```sh
nvm use
pnpm install --frozen-lockfile
cp .env.example .env
# Configure the server values in .env and public mobile values in apps/mobile/.env.
docker compose up -d postgres
pnpm db:migrate
pnpm dev:api
# In a second terminal:
pnpm dev:mobile
```

No financial data or credentials are seeded. Sign in with your pre-provisioned Supabase user; public signup must be disabled. API authentication is always enforced, including local development.

## What works

- Manager-led onboarding with Home, Plan, Money and Settings; managed sign-in with native SecureStore session storage.
- Goals, accounts, income calendars, essential bills, verified reserves and an immutable baseline.
- [AI-assisted statement review on iOS](docs/document-analysis.md) with local redaction and separate analysis and save approvals.
- Optional local CSV extraction, reviewed merchant labels, signed balance checks, encrypted statement summaries and manual logging. iOS PDFKit handles supported text tables.
- Semimonthly, monthly and biweekly pay calendars; business-day adjustments; due-date-aware bill reserves, shortage detection and goal allocations.
- Private guided discovery; optional minimized OpenAI Responses workflow with strict structured output and read-only tools.
- Confirmed financial context, versioned proposals and separate plan approval; balance-based progress reporting and deletion.
- Authenticated REST, generated OpenAPI/TanStack Query client, encrypted PostgreSQL records and synthetic integration/evaluation tests.

## Verify

```sh
pnpm security:check
pnpm lint
pnpm typecheck
pnpm test
pnpm api:generate
pnpm api:check
pnpm build
```

Set `TEST_DATABASE_URL` to an isolated PostgreSQL database to include the real persistence test; CI does this automatically. `pnpm build` typechecks packages, compiles the API and exports the iOS JavaScript bundle; it does not produce an Apple-signed installable app.

## Architecture and status

- [Architecture and boundaries](docs/architecture.md)
- [Setup, Railway and EAS preview](docs/setup.md)
- [Security verification and limitations](docs/security.md)
- [CSV format and reconciliation limits](packages/statement-parser/README.md)
- [Engineering instructions](AGENTS.md)

This is an initial vertical slice, not a verified production-secure release. Live model access, managed sign-in and native device behavior require your credentials and deployment checks. PDF support is limited to [recognized text layouts](packages/statement-parser/README.md). Bank connections and payment execution are absent.
