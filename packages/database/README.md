# Encrypted persistence

The database is a minimal relational schema with an authorized-user table, typed financial records with a user foreign key and composite identity, and non-sensitive audit events. Record kinds cover accounts, imports, transactions, obligations, debt, income, goals, facts, baseline, versioned plans, budgets, recommendations and conversations. The initial workflow persists the kinds represented by `State`; dedicated debt/budget/recommendation CRUD is deferred.

All record payloads are authenticated encrypted JSON. PostgreSQL sees record type, random record identity and owner identity, but not balances or conversations. This intentionally limits server-side queries; the single-user application decrypts its state into process memory. Imported history is bounded at the API. More advanced large-history storage should add indexes over explicitly approved non-sensitive metadata, not plaintext financial fields.

Updates take a per-user PostgreSQL advisory transaction lock, validate the complete state, enforce baseline/approved-plan immutability, then persist the new state atomically. Concurrent imports cannot silently overwrite each other. Read state is independently validated after decryption. No in-memory production fallback exists. `InMemoryRepository` is a test double only.

Run migrations from the monorepo root with `pnpm db:migrate`. Export `DATABASE_URL` first. Migration version tracking is transactional and serialized; it does not drop existing tables.

Use Railway private networking for PostgreSQL, with the API and database in the same project/environment. Do not expose a public database proxy. Credentials stay in Railway environment variables. PostgreSQL connection strings must never be committed.

To run real integration checks against a disposable local PostgreSQL instance: `TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/postgres pnpm exec vitest run packages/database/src/postgres.test.ts`. The test creates and removes a unique schema and should never target production.
