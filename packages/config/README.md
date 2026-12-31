# Shared configuration

The root `tsconfig.json`, `turbo.json`, `vitest.config.mts` and `scripts/check-boundaries.mjs` are the canonical workspace configuration. Package-specific files extend the root TypeScript config. The mobile compiler extends Expo's SDK config and enables strict mode.

Use Node 22 from `.nvmrc` and the pinned pnpm version in the root manifest. Public mobile configuration is separate from server secrets. See `.env.example`, `apps/mobile/.env.example` and `docs/setup.md`.
