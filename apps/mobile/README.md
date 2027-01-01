# Still mobile client

Use Node 22.13+ and pnpm from the repository root. Copy `apps/mobile/.env.example` to `apps/mobile/.env`, configure the API and Supabase public credentials, then run `pnpm dev:mobile`.

The Supabase account must already exist. Public sign-up must be disabled and the backend must allowlist its subject. No sign-up route or demo login bypass is shipped. The API accepts HTTPS; localhost HTTP is only for development. A physical iPhone needs the deployed HTTPS API, not your computer's localhost.

The native app stores auth sessions in iOS Keychain / Android Keystore using Expo SecureStore, split into bounded chunks. The optional web preview holds tokens in memory only, so a browser reload signs out. Query data is never persisted to disk. Logout clears the query cache.

## First use

1. Sign in to the private account. Choose whether to share minimized financial context with OpenAI. You can change that choice in Settings on this device.
2. Choose up to ten [statements](../../packages/statement-parser/README.md) or start without them. Check the proposed account and balance for each file. Confirm every transaction before sending it. Debts use negative balances.
3. In Manager describe a goal, amount, date and monthly contribution. Review the suggested fields and edit any guesses before confirming. Attach statements or log activity manually. Check that the starting dates cover complete history before confirming this permanent starting point.
4. Confirm pay, buffer, upcoming bills and current balances in the conversation. Include essential expenses and debt minimums. Check the proposal and its assumptions before approval. No money moves.
5. Home shows the approved budget and recorded progress. Plan lets you adjust obligations. Money offers account updates, entry search and recent imports. Update cleared balances and reserves as payments happen. Settings contains privacy, deletion and sign-out controls.

`pnpm --filter @fin/mobile build` exports the iOS JS bundle. It does not produce a signed iOS binary. From this folder use `pnpm dlx eas-cli login`, `pnpm dlx eas-cli build:configure`, and `pnpm dlx eas-cli build --platform ios --profile preview` for an internal preview after configuring an Expo project, Apple credentials and the environment. Use profile `simulator` for a simulator binary. These external steps require your accounts.

An optional browser preview runs with `pnpm --filter @fin/mobile web`; `build:web` exports it. Production deployment targets iOS. Browser preview is not a replacement for native-device verification.

The app uses system TLS and platform SecureStore. Confirm Apple’s export-compliance answers during your signing/release process; no export declaration is hardcoded in app configuration.
