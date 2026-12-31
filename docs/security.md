# Security verification

## Implemented boundaries

- Managed asymmetric JWT validation with issuer, audience, expiry, role and exact subject allowlist. Every financial route requires authentication.
- HTTPS required in production behind one trusted Railway proxy. JSON request size limit, strict schemas and an IP rate limit are applied. No sensitive request logger or AI tracing is configured.
- Local bounded CSV extraction; imported free-form text and identifiers are discarded. Explicit normalized-data review precedes transmission. No raw-PDF or statement-upload endpoint exists.
- Conversation inputs include a conservative accidental-paste guard; this cannot detect every form of personal information. Raw chat never reaches the model: only intent enums and selected verified context do.
- AES-256-GCM encryption with random nonces, versioned keys and user/record-bound associated data. Keys live outside PostgreSQL. Authentication tags are verified by the standard Node crypto implementation.
- Immutable verified baseline and approved plan content; stale proposal checks; explicit memory confirmation and plan approval. Approval is advice, not a payment or claimed bank reserve.
- Bounded model loop, request deadline/retry limit, strict tool inputs and output schemas, `store:false`, exact model availability check, no shell/SQL/payment/write tools.
- Native session tokens in SecureStore; no financial disk cache. Web preview session storage is memory-only.

## Automated evidence

Tests cover valid/invalid JWT claims, unauthorized API requests, unknown/raw fields, local sanitization, prompt isolation, invalid model output, immutable state, approval requirements, exact-match reconciliation, integer money, pay calendars, transition reserves, cash shortages and goals. Real PostgreSQL tests verify ciphertext-only payloads, concurrent updates, rollback, user isolation and deletion using synthetic data. See delivery.md for the final run results.

## Dependency gate

The December 31, 2026 production audit reported no known vulnerabilities. Server dependencies were updated to patched releases and the app to Expo SDK58/React Native 0.88. Narrow root overrides select patched transitive dependencies; the resulting iOS export and project fingerprint were checked. `pnpm security:check` repeats the production audit and runs in CI. Treat new advisories as release blockers, and recheck build compatibility when changing overrides.

## Release checks that still require credentials/devices

- Supabase project signup settings, live JWKS login and revoke/refresh behavior.
- Railway private networking, proxy/HTTPS configuration, platform logs and secret permissions.
- Apple-signed EAS installation, SecureStore/device lifecycle, local document picking and accessibility on physical iOS hardware.
- Configured OpenAI model availability and optional live evaluations.
- Encrypted backup restore, key rotation in the deployed environment, and platform backup retention/deletion policies.

`store:false` disables Responses application-state storage; it does not promise zero provider retention. Review the account's current OpenAI data controls and abuse-monitoring retention before opting in. No live provider-retention guarantees were verified here.

This implementation has targeted security tests, not an independent audit or a production-security certification. Do not import personal financial history until the deployment release checks are complete.
