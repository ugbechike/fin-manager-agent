# Keys, deletion, backup and recovery

Record encryption uses Node's AES-256-GCM implementation, a fresh cryptographically random 96-bit nonce per write, a 128-bit authentication tag and associated data binding the envelope to its owner, record kind and record identity. This is standard library integration; tests verify functional round trips and record binding.

Generate a key using `openssl rand -base64 32`. Store `DATA_KEYS_JSON` as a JSON object mapping key versions to base64 keys in the API secret environment, separate from PostgreSQL and backups. Set `ACTIVE_DATA_KEY` to a version present in that object. Never expose either variable in an `EXPO_PUBLIC_` environment variable.

For rotation:

1. Take a recoverable encrypted database backup and verify access to the old key in a separate secret vault.
2. Add a new independently generated key version to `DATA_KEYS_JSON`, retaining old versions. Set `ACTIVE_DATA_KEY` to the new version.
3. Run `pnpm exec tsx packages/database/src/rotate.ts` from the root with the API environment loaded. All records are re-encrypted in one transaction; concurrent updates serialize on the same user lock.
4. Verify application reads and restore a test backup into an isolated database. Keep old keys for the entire lifetime of backups encrypted with them. Remove obsolete keys only after those backups expire.

Use encrypted provider snapshots and encrypted off-platform backups where required. Backups contain encrypted record payloads but can reveal metadata. Keep backup access restricted and key backups separate. Restore PostgreSQL to a private isolated environment, provision the matching keyring from the secret vault, run migrations, verify reads with synthetic recovery checks, then reconnect the API. Never restore production financial data into developer machines or test suites.

The confirmed data-deletion endpoint removes current application records and audit history for the authorized user. Database backups may retain old encrypted copies until provider retention expires. Document the deployed provider's exact retention schedule before release, and remove retained backups/keys according to that policy. Deleting the database row is not an immediate erasure claim for provider backups or separately retained model data.

`store:false` is set on model responses. This disables response storage for the application workflow; it does not itself guarantee zero provider retention. Review the API account's abuse-monitoring and data-retention settings before sharing context. The model receives only minimized financial categories, goals and verified results, never original statements or raw chat text.
