# Architecture

The repository is a pnpm/Turborepo modular monolith. Thin Expo Router entries render feature screens; hooks handle workflow state and API mutations. Shared design primitives provide the editorial forest/off-white interface. TanStack Query keeps remote state in memory; financial data is not cached to disk.

NestJS controllers authenticate, validate and delegate to domain services. Zod contracts define requests and responses; Swagger emits OpenAPI from those contracts and Orval generates API functions/query hooks. The transport owns bearer headers and deadlines. Requests reject unknown fields and imports have explicit review flags.

`financial-engine` owns money arithmetic, schedules, summaries, reconciliation, projections and allocations. Amounts are integer minor units; Decimal.js handles fractional arithmetic. A profile uses one CAD or USD currency; there is no hidden FX conversion. Savings accounts are protected and credit limits never become income or available cash.

## Optional statement ingestion

The [offline Mac workflow](document-analysis.md) uses a pinned multimodal CLI with network access denied. A shared versioned encrypted export carries normalized statements, group aliases, reconciliation and uncertainties to iOS. Only the mobile client submits approved ReviewedDocument records. The manager uses review_history for bounded aggregates.

### Local-only alternative

Manual history remains available. The mobile picker passes bounded text to a local TransactionSource. Batch CSV and supported iOS text PDFs share a normalized review draft. The local StillPDF Expo module uses PDFKit to restore visual rows, prompt locally when locked and reject pages without readable text. Date ranges resolve abbreviated months. Split debit and credit rows require a verifiable direction. Card tables can use posting dates and signed debt balances. PDF table extraction produces a transient, sanitized local review model. Recognizable entries with unresolved dates, amounts or conflicting balances remain visible. The strict parser can prefill complete records. Incomplete drafts require local corrections and reconciliation before account selection. A placeholder account UUID never leaves the app. The user confirms an existing account or explicitly creates one before separately approving the rows. The approved import contains only strict transaction rows and a statement summary. Merchant extraction does not determine purpose or category. Signed minor units encode direction without a second mutable sign field. The app distinguishes explicit periods from observed activity dates.

The picker releases temporary resources before displaying the draft. Editing a row resets approval and recalculates occurrence numbers. On approval the financial engine checks dates, account, currency, occurrence and balance arithmetic locally. The authenticated API repeats validation before reconciling exact matches and persisting the batch atomically. The existing encrypted imports kind stores a summary per account and period. Repeated metadata must agree. Interest and minimum payment summaries never become ledger entries. See the [CSV guide](../packages/statement-parser/README.md) for edge cases.

CSV and PDF previews keep a short local merchant hint separate from the import draft. A bounded prefix comes directly from each description after stripping payment prefixes and numeric suffixes. Users can remove words or omit the merchant. Native imports assign the same random ID to identical approved labels on the same device. Only this ID participates in new import reconciliation and recurring analysis. Historic labels remain readable. Other devices cannot resolve private IDs and older labels or changed spellings can form separate groups.

Monthly recurrence groups use account, kind, category and normalized merchant. Unknown merchants fall back to equal amounts. The latest uninterrupted run of charges 20–40 days apart is a candidate. Overlapping user-classified subscriptions and changed prices prompt questions. The manager uses at most 24 candidates and six observed months. Spending comparisons require consecutive full months in confirmed baseline coverage. A pattern cannot confirm usage, purpose or a new memory.

## Guided interaction

Onboarding stores a user-scoped AI choice locally in SecureStore. Missing consent defaults to guided discovery. Each manager request uses the current choice. The model receives a typed summary of the current request and up to five recent AI-enabled turns, plus selected financial state. Suggested card types are closed enums. The app independently constructs editable drafts and gates writes behind explicit buttons and shared schemas. Validated complete replies are displayed after the tool loop. No raw token stream is displayed.

GET /dashboard returns the last 50 statement summaries, activity bounds and the current approved spending window. The engine subtracts logged net spending after the confirmed closing date through today. It stops reporting a remaining budget at the next payday. Older allocations remain dated snapshots. Goal bars show reported progress only.

## Storage and discovery

PostgreSQL stores an authorized-user table, encrypted typed records and non-sensitive audit events with foreign keys and cascade deletion. Sensitive record payloads use versioned authenticated encryption bound to their user/kind/id. Transaction-scoped advisory locks serialize single-user state updates; immutable baselines and approved plan contents are checked before writes. See the database README for why this initial small-data implementation rewrites the encrypted state and the limits of that design.

The manager selects versioned runtime skills and exposes only bounded, validated read tools. Model requests contain enum intent and minimized verified context, not free-form user chat. User conversations are stored encrypted by the API. Durable facts, actual financial entries and plan approval use separate explicit application actions. Guided discovery is available with AI sharing off; external AI is optional.

`skills/` contains runtime instructions; `.agents/skills/` contains coding workflows. Root checks enforce file size, key dependency boundaries, logging rules and local import cycles. Tests cover domain behavior and actual module boundaries; CI includes PostgreSQL persistence and generated-contract drift.
