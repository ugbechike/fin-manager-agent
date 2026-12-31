# Local setup and deployment

## Prerequisites

Node 22 (see `.nvmrc`), pnpm 10.33.0, PostgreSQL 17, and a Supabase project for managed authentication. A paid Apple Developer account and EAS project are required for a physical-device internal iOS build. No banking access is required.

## Managed authentication

1. Create a Supabase project. Disable **Allow new users to sign up** in Authentication settings. Do not enable anonymous sign-in.
2. Provision your single user through the Supabase dashboard; set a password and confirm the user. The app only offers sign-in, not registration.
3. Use an asymmetric JWT signing key (ES256 or RS256). The API validates the project JWKS signature, issuer, `authenticated` audience/role, expiry and exact allowed subject. Legacy HS256 tokens are not accepted.
4. Put the project URL in `SUPABASE_URL` and that user's UUID in `ALLOWED_USER_ID` on the server. Only the public anon/publishable key belongs on mobile. Never put a service-role key on mobile.

## Server

```sh
nvm use
corepack enable
corepack prepare pnpm@10.33.0 --activate
pnpm install --frozen-lockfile
cp .env.example .env
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64"))'
```

Place the generated key in `DATA_KEYS_JSON={"v1":"YOUR_BASE64_KEY"}` and set `ACTIVE_DATA_KEY=v1`. Store it securely; losing it loses access to encrypted records. Set authentication values, `OPENAI_API_KEY` if desired, and `OPENAI_MODEL=gpt-6.2-sol`. Never silently substitute a different model if unavailable.

```sh
docker compose up -d postgres
pnpm db:migrate
pnpm dev:api
```

The included Compose database is development-only, binds to loopback and uses an explicitly synthetic development password. Do not expose it to the internet. Without Docker, create a PostgreSQL database and set `DATABASE_URL` to it instead.

## Mobile

Create `apps/mobile/.env`:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_KEY
```

```sh
pnpm dev:mobile
```

Press `i` for an installed iOS simulator or use an EAS build. `localhost` works only when the app and API share the host (simulator). Physical devices require your deployed **HTTPS** API URL; plain LAN HTTP is intentionally rejected. `pnpm --filter @fin/mobile web` starts the optional browser preview; alternatively run `pnpm --filter @fin/mobile exec expo start --web`. Web sessions are memory-only; native sessions use SecureStore.

## Using it today

1. Sign in; add a goal on Home (target, current amount, desired date and monthly contribution).
2. In Money, add accounts and verified balances. Credit card/line-of-credit liabilities use negative balances. Do not include credit limits as cash.
3. In Plan, set income, schedule, holiday adjustments, minimum cash buffer, bills, exact next due dates and already-reserved amounts. Savings account balances are protected from payday spending.
4. Export CSV history locally for all accounts, ideally three matching months. See the parser README. Select an account, extract locally, review **every transaction type and category**, then confirm import. No PDF upload exists. Internal transfers, credit repayments and new borrowing must be classified explicitly.
5. Confirm the coverage period and baseline once you have reconciled the records. It is immutable; subsequent progress compares confirmed balances with it.
6. Use Manager for discovery and confirm essential/work expenses and actual usage. Optional AI sharing sends classified intent and selected verified facts/totals, not raw chat or statements. Guided discovery works without an OpenAI key.
7. Update all balances to the plan date, propose a plan, inspect assumptions/shortages, then explicitly approve it. No money moves. Update bill reserves and next due dates after actual payments; approval does not imply they happened.
8. Record new transactions, reconcile subsequent imports and update balances/goals to track progress. To erase financial records use the exact deletion confirmation in Money.

## Railway

Configuration is prepared in `Dockerfile` and `railway.json`; secrets are not embedded.

```sh
railway login
railway init
railway add --database postgres
# Link/create the API service in the Railway dashboard, with this repository as source.
railway link
```

In the API service's Variables panel set `DATABASE_URL` to the PostgreSQL **private** connection reference, `NODE_ENV=production`, `SUPABASE_URL`, `ALLOWED_USER_ID`, `DATA_KEYS_JSON`, `ACTIVE_DATA_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL`, and `APP_TIMEZONE`. Keep database networking private and remove public TCP exposure. Set the service root to the repository root. The deploy runs the versioned migration before starting the API.

```sh
railway up
railway domain
```

Use the resulting HTTPS URL in mobile configuration. Test an unauthorized request (must return 401), sign in as your allowlisted user, and complete a synthetic import/approval/deletion cycle before importing personal data. Inspect platform logging/telemetry settings; do not enable request-body logging or AI tracing. Do not use production financial data for smoke tests.

## EAS internal iOS preview

```sh
cd apps/mobile
npx eas-cli login
npx eas-cli init
npx eas-cli build:configure
npx eas-cli device:create
npx eas-cli build --platform ios --profile preview
```

Set the three public mobile environment variables for the EAS build; confirm the bundle identifier in `app.json` belongs to your account. EAS will request signing credentials and registered test devices. For an unsigned simulator build use `--profile simulator`. The generated iOS JavaScript export is not an installable IPA.

## Model access and keys

`pnpm model:check` explicitly verifies the configured model against your account. The first shared manager request also verifies it. Missing credentials or model access is reported as unavailable; there is no automatic provider/model replacement.

For key rotation and restore procedures, follow [privacy operations](../packages/privacy/README.md). Restore only into an isolated environment until decryption, record counts and user isolation are verified. Data deletion removes application records and audit rows; platform backups expire according to your configured retention policy.
