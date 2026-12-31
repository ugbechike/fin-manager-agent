# Still mobile client

Use Node 22.13+ and pnpm from the repository root. Copy `apps/mobile/.env.example` to `apps/mobile/.env`, configure the API and Supabase public credentials, then run `pnpm dev:mobile`.

The Supabase account must already exist. Public sign-up must be disabled and the backend must allowlist its subject. No sign-up route or demo login bypass is shipped. The API accepts HTTPS; localhost HTTP is only for development. A physical iPhone needs the deployed HTTPS API, not your computer's localhost.

The native app stores auth sessions in iOS Keychain / Android Keystore using Expo SecureStore, split into bounded chunks. The optional web preview holds tokens in memory only, so a browser reload signs out. Query data is never persisted to disk. Logout clears the query cache.

## First use

1. Sign in with the pre-created private account.
2. Add a goal on Home; add generic account labels and verified balances in Money. Debt balances are negative.
3. Select an account and import CSV. The required columns are `date,amount,kind,category,currency`. CSV amounts use bank signs. Select and review every economic purpose, including transfers and repayments. No raw source text is transmitted.
4. Confirm the complete history period in Money to create your immutable baseline.
5. Set income, cash buffer, bills, next due dates and existing reserves in Plan. Never assume a reserve is present.
6. Discuss priorities in Manager. Guided discovery does not call the model. AI is opt-in per message; no financial action is executed by chat.
7. Update all balances to the plan date, propose a plan, read its assumptions and warnings, and approve it explicitly.
8. Manually update commitments after bills are paid; do not leave a past due date or old reserve in place.

`pnpm --filter @fin/mobile build` exports the iOS JS bundle. It does not produce a signed iOS binary. From this folder use `pnpm dlx eas-cli login`, `pnpm dlx eas-cli build:configure`, and `pnpm dlx eas-cli build --platform ios --profile preview` for an internal preview after configuring an Expo project, Apple credentials and the environment. Use profile `simulator` for a simulator binary. These external steps require your accounts.

An optional browser preview runs with `pnpm --filter @fin/mobile web`; `build:web` exports it. Production deployment targets iOS. Browser preview is not a replacement for native-device verification.

The app uses system TLS and platform SecureStore. Confirm Apple’s export-compliance answers during your signing/release process; no export declaration is hardcoded in app configuration.
