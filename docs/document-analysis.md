# Private Mac extraction and iPhone approval

See the [operator guide](../apps/local-ingestion/README.md). The default server configuration disables the former hosted document interpreter. The mobile application retains manual history and direct local CSV and supported text PDF import. The optional manager still uses separate bounded tools. A native iOS release is required for encrypted import.

## Offline processing

The launcher strips inherited credentials and applies macOS sandbox-exec network denial to the worker and subprocesses. The preflight checks TCP connect and bind denial, memory pressure and pinned runtime files. The model reads rendered page images through an unlinked file descriptor. The CLI has no listener, backend client, tool calls or upload fallback. The installed runtime includes networking components, so keep the sandbox active. Repository and checksum checks do not establish that software is vulnerability-free. Review [upstream advisories](https://github.com/ggml-org/llama.cpp/security/advisories) before upgrading.

Only unlocked, copy-permitted PDFs with a text layer are supported. Limits are 15 files, 12 MB and 40 pages per file, and 200 rows per statement. PDFKit renders one page at a time. The text layer is used locally to check evidence. This checks page membership and printed magnitudes. It cannot establish row association, signs or completeness. The model can miss rows or misclassify refunds and card payments. A balanced statement can still have offsetting mistakes. Printed debit and credit totals require manual entry.

The Still.command folder shortcut collects a single privacy confirmation for distinct sanitized labels. It keeps the draft in memory. After the sandboxed worker exits, the launcher copies only its encrypted output beside the PDFs using exclusive creation, then deletes the staging file. Failed publication retains the encrypted file for recovery. The optional multi-command workflow supports pausing and resuming.

Only strict normalized drafts survive extraction. Native name, address and phone detection plus identifier rules can miss private text or suppress legitimate business names. Inspect every label before marking a statement checked. The encrypted review checkpoint uses scrypt and AES-GCM. Plaintext documents, source text, paths, model responses and page images are excluded from the checkpoint and export. The program removes temporary entries on ordinary exits. A crash may leave an encrypted checkpoint or partial export. OS caches, swap, terminal recording and guaranteed memory erasure remain outside this boundary.

## File contract

Version 1 is UTF-8 JSON with version, salt, nonce, ciphertext and tag. Binary fields use base64. A random 16-byte salt and NFC UTF-8 password derive 32 bytes via PBKDF2-HMAC-SHA256 with 600,000 iterations. AES-256-GCM uses a random 12-byte nonce, a 16-byte tag and associated data `still.export.v1`. No plaintext export option exists. A weak password permits offline guessing.

The encrypted StillExport contract carries version 1, sequential account aliases, account types, currencies, per-statement facts, extraction flags, row-level reasons and reconciliation results. Values are signed integer minor units. Difference is opening plus net activity less closing. Null denotes unavailable evidence. No backend account UUIDs travel with the file. A statement UUID derived from the initial normalized extraction remains stable across corrections and repeat imports. Identical normalized extractions can collide across genuinely different accounts. Changed extraction results can produce new IDs, so select the same Still account for overlapping periods.

The iOS picker opens in place and releases access before review. Native decryption authenticates the envelope before JS parses the strict payload. Mobile recomputes balances, requires explicit row confirmation, revalidates edits and saves each approved statement separately through the generated authenticated verified import client. The API rejects conflicting overlaps and skips repeated source IDs. Already saved statements survive cancellation or failed later saves. No migration is needed.

## Synthetic verification

Apple M3 Pro, 18 GiB, Metal, macOS 27.2.1. Qwen3-VL-4B-Instruct Q4_K_M with Q8_0 projector used about 2.95 GB on disk and roughly 4.3 GB peak resident memory. Two synthetic pages took about 45 seconds. All four dates, signed amounts, business names and descriptions matched. Opening and closing balances reconciled. One repeat stopped before page two completed. The isolated rerun passed in 43 seconds. The cause was undetermined and the CLI now reports the failed stage without content. This small benchmark does not measure accuracy on TD statements. No real statements were tested. Swift interop tests run on macOS with a synthetic password. The iOS picker and release build still require physical device verification.
