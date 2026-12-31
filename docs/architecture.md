# Architecture

The repository is a pnpm/Turborepo modular monolith. Thin Expo Router entries render feature screens; hooks handle workflow state and API mutations. Shared design primitives provide the editorial forest/off-white interface. TanStack Query keeps remote state in memory; financial data is not cached to disk.

NestJS controllers authenticate, validate and delegate to domain services. Zod contracts define requests and responses; Swagger emits OpenAPI from those contracts and Orval generates API functions/query hooks. The transport owns bearer headers and deadlines. Requests reject unknown fields and imports have explicit review flags.

`financial-engine` owns money arithmetic, schedules, summaries, reconciliation, projections and allocations. Amounts are integer minor units; Decimal.js handles fractional arithmetic. A profile uses one CAD or USD currency; there is no hidden FX conversion. Savings accounts are protected and credit limits never become income or available cash.

`statement-parser` runs on-device, accepts bounded CSV and produces only account UUID, date, amount, currency, enum classification and occurrence. Merchant descriptions, references, names, addresses and unknown columns do not survive extraction. Exact-match reconciliation is deliberately conservative; ambiguous matches require user review.

PostgreSQL stores an authorized-user table, encrypted typed records and non-sensitive audit events with foreign keys and cascade deletion. Sensitive record payloads use versioned authenticated encryption bound to their user/kind/id. Transaction-scoped advisory locks serialize single-user state updates; immutable baselines and approved plan contents are checked before writes. See the database README for why this initial small-data implementation rewrites the encrypted state and the limits of that design.

The manager selects versioned runtime skills and exposes only bounded, validated read tools. Model requests contain enum intent and minimized verified context, not free-form user chat. User conversations are stored encrypted by the API. Durable facts, actual financial entries and plan approval use separate explicit application actions. Guided discovery is available with AI sharing off; external AI is optional.

`skills/` contains runtime instructions; `.agents/skills/` contains coding workflows. Root checks enforce file size, key dependency boundaries, logging rules and local import cycles. Tests cover domain behavior and actual module boundaries; CI includes PostgreSQL persistence and generated-contract drift.
