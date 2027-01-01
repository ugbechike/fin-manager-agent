# Security verification

## Implemented boundaries

- Managed asymmetric JWT validation with issuer, audience, expiry, role and exact subject allowlist. Every financial route requires authentication.
- HTTPS required in production behind one trusted Railway proxy. JSON request size limit, strict schemas and an IP rate limit are applied. No sensitive request logger or AI tracing is configured.
- Local-only CSV and iOS text PDF extraction discards original descriptions and identifiers. Explicit normalized-data review precedes transmission. No raw-PDF or statement-upload endpoint exists. Locked iOS imports use PDFKit with a native secure field, up to three attempts per selection. The password stays in native memory and is never sent to JavaScript, storage, logs or the network. Unlocking creates no decrypted file. Copy restrictions are respected. Cancellation skips the file and triggers the same picker cleanup as failure.
- Conversation inputs include a conservative accidental-paste guard; this cannot detect every form of personal information. Raw chat never reaches the model: only intent enums and selected verified context do.
- AES-256-GCM encryption with random nonces, versioned keys and user/record-bound associated data. Keys live outside PostgreSQL. Authentication tags are verified by the standard Node crypto implementation.
- Immutable verified baseline and approved plan content; stale proposal checks; explicit memory confirmation and plan approval. Approval is advice, not a payment or claimed bank reserve.
- Bounded model loop, request deadline/retry limit, strict tool inputs and output schemas, `store:false`, exact model availability check, no shell/SQL/payment/write tools.
- Native session tokens in SecureStore; no financial disk cache. Web preview session storage is memory-only.

## Document analysis boundary

See [document analysis](document-analysis.md) for redaction scope, residual risks, limits and retention. The assisted path permits reviewed page text only after explicit consent. Normalized descriptions and names can be persisted after separate approval. The local-only path below continues to use private IDs.

## Local-only statement boundary

The picker disables secondary cache copies and web base64 conversion. iOS uses the installed Expo picker's import mode. Only returned app-private temporary or Inbox paths can be deleted. Android content providers are read without deletion. Web object URLs are revoked. Cancellation before selection creates no app copy. Cleanup runs before review on success and on read, format and parse failures. Only local candidate fields, including bounded date fragments, up to six leading description words and amounts, survive for editing. Word hints can contain personal text. Before approval they exist only in memory under symbol keys outside the draft, are omitted from JSON, and can be removed during review. The API receives no candidate objects. Repeated transactions remain visible until approval and server reconciliation. Cleanup errors block submission. Files outside supported locations fail closed. Device crashes, OS-managed caches, the clipboard and physical memory erasure are outside these guarantees. No intermediate text or JSON files are written.

Only the approved strict JSON request can reach the import service. No arbitrary merchant field, source path, original document, reference, name or address is accepted. Review the proposed words and remove personal details before approving. Names are inferred from the document and may be inaccurate. The native app stores approved labels in per-user device-only SecureStore before submission. A failed upload can leave approved labels on the device. Only random local business IDs are accepted for new writes. Deleting financial data clears labels on the current device. Web previews omit merchants on submission. The application stores approved transaction and statement payloads through the existing AES-256-GCM repository. Merchant labels are visible to the authenticated owner. Optional model access receives indexed recurring summaries, observed spending totals and selected statement figures through bounded tools. It receives neither merchant names nor transaction rows. Unsupported PDF layouts fail locally. Check new layouts using synthetic fixtures before enabling them. AI consent is device-specific and revocable in Settings. Requests already sent cannot be recalled. No raw text from chat or statements is forwarded to the model.

Before using private files, test picker success, cancellation and failure with synthetic files on each target OS. Unit tests simulate the native file API. Verify that the source remains, that the temporary copy is gone and that no import request occurs before approval.

## Automated evidence

Tests cover valid/invalid JWT claims, unauthorized API requests, unknown/raw fields, local sanitization, prompt isolation, invalid model output, immutable state, approval requirements, exact-match reconciliation, integer money, pay calendars, transition reserves, cash shortages and goals. Real PostgreSQL tests verify ciphertext-only payloads, concurrent updates, rollback, user isolation and deletion using synthetic data.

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
