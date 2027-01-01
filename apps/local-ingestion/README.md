# Still on an offline Mac

## Preview an export

Double-click `Preview.command`, choose a Still JSON file and enter the export password. To preview before saving, type `JSON` at the final privacy prompt in `Still.command`. Closing this preview returns to the privacy prompt. Only SAVE or completing the detailed review authorizes export.

The read-only viewer shows the formatted payload in a private terminal screen. Amounts are in cents. Press Return to page forward, type B to go back, / followed by a merchant name to search, N for another match or Q to close. Press Return after each command. The viewer runs offline and writes no decrypted file. Avoid recording or sharing your screen. Terminal capture and OS memory management are outside Still’s control.

The command-line equivalent is `pnpm ingest:preview "$HOME/Documents/StillDocs/Still-0001.json"`.

## Choose a folder

1. Double-click `Still.command` in the project folder. Select a local folder containing 1–15 statement PDFs. If Documents syncs with iCloud, choose an unsynced folder to keep the originals on your Mac.
2. Choose and confirm one password of 16–256 characters. After processing, check the statement count and the list of business names and descriptions. Type SAVE to export, EDIT for detailed corrections or CANCEL to discard. This shortcut keeps drafts in memory only.
3. Find `Still-0001.json` beside the PDFs. Subsequent exports use the next available number after the highest existing one. Existing files stay untouched. AirDrop the encrypted JSON to your iPhone for financial review and approval. Match repeated statements to the same Still account.

From the project root, `pnpm ingest` uses `~/Documents/StillDocs`. Use `pnpm ingest "/path/to/any folder"` to choose another folder. Only PDFs directly in that folder are processed.

## Optional workflow for pausing and resuming

Run from the repository root in a private terminal. The installed Mac already has the runtime and dependencies. Keep source files in a local, unsynced folder outside the repository. Avoid shell recording and use a folder name without personal details.

```sh
nvm use 22
pnpm ingest:doctor
pnpm ingest:local --dir "$HOME/StillInput"
pnpm ingest:review
pnpm ingest:export
open "$HOME/Library/Application Support/StillReview"
```

The doctor command runs a synthetic two-page benchmark. Stop if it fails. Use `pnpm ingest:local --file "$HOME/StillInput/example.pdf"` for one file. To avoid invoking the package manager, use `node apps/local-ingestion/launch.cjs local --dir "$HOME/StillInput"` and substitute doctor, review, export or cancel as appropriate. Always use the launcher.

1. Choose a private draft passphrase of at least 16 characters. Only one encrypted batch can be open. Processing follows filename order, skips failed documents and identical extractions, and checkpoints completed statements. Compare the reported count with your folder.
2. Enter the draft passphrase in review. Compare every row with your own source, including signs, missing entries and personal details. Use NEXT and PREV. Use `1.merchant BUSINESS`, `1.description -`, `1.date 2026-02-01`, `1.amount -12.34`, `add 1` for a new row on page one, or `remove 1`. Figures use decimal dollars. Debt balances are negative. Enter printed totals with `totalCredits 20.00` or `totalDebits 10.00`.
3. Each statement starts in a separate group. Use `account @1` on later statements for the same account as statement one, or `account new` for a separate account. Keep currency and type consistent within each group. DROP excludes a statement after confirmation. PAUSE saves edits. Type CHECKED after inspecting all rows and removing personal details. Financial uncertainties may remain for mobile review.
4. Export with a new strong, unique password of 16–256 characters. Avoid leading or trailing spaces. There is no recovery. This writes one encrypted Still-*.json and clears the draft. To discard just the draft without exporting, use `pnpm ingest:cancel` and type DELETE.
5. AirDrop only the encrypted JSON to Files on your iPhone. Open Still → Add statements → Open encrypted Still export. Enter the export password. Review each group, select the corresponding account, confirm entries and approve each statement. Only approved records are saved. Delete your own encrypted exports from both devices when finished.

## Installation on a replacement Mac

Use Apple Silicon with at least 16 GiB, macOS with sandbox-exec, Xcode in /Applications, Node 22 and pnpm 10.33.0. Provision dependencies with the frozen lockfile before going offline. No backend setup is needed.

Under `~/Library/Application Support/StillLocal` with permissions 0700, install the two GGUF files named in src/runtime.ts from [Qwen's pinned revision](https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct-GGUF/tree/1cd86afb9a95c410a6038ab3b40d8b578c892266). Use the [llama.cpp b13893 macOS arm64 archive](https://github.com/ggml-org/llama.cpp/releases/tag/b13893), SHA-256 `10fef4bcdaf382bfd86f69e14ec9810476ba879b6136bbf32799f251d40035b1`. Place its CLI and libraries in llama-b13893. Review current advisories and verify checksums before use.

```sh
umask 077
cat apps/mobile/modules/still-pdf/ios/StatementPrivacy.swift apps/local-ingestion/render.swift | swiftc - -o "$HOME/Library/Application Support/StillLocal/render"
```

The launcher checks pinned runtime components during doctor, extraction and review. Local compiler or OS changes may require a reviewed rebuild and digest update. Never bypass a mismatch. See the [handoff and limitations](../../docs/document-analysis.md).
