# Optional on-device statement import

For AI-assisted import see [document analysis](../../docs/document-analysis.md). The instructions below describe the local-only alternative.

Manual entries can supply the entire history. Choose up to ten statements from welcome, the Manager attachment button or Money. The app suggests a type from account_type and a currency from currency when available. Confirm a new account or choose an existing one. Keep original documents out of chat. There is no remote fallback.

When some files fail, the batch summary lists each failure by selection number and keeps readable statements available for review. Readable PDF rows appear before account selection. For unresolved fields, enter the printed period or correct individual dates and signed amounts directly in the on-device draft. Switch between statements with Review another file. Repeated entries stay visible. Nothing in this draft goes to the server. Check the proposed dates and balances before approval. The app does not borrow dates from other files.

## Text PDFs on iOS

PDFKit extracts text locally, up to 8 MB, 40 pages and one million characters. Select the original digital statement. If PDFKit requires a password, Still prompts in a secure native field. Enter the document password provided by your bank or skip the file. After three unsuccessful attempts, select it again. No unlocked copy is created.

Supported tables include dates with signed amounts, deposits and withdrawals with verifiable column positions or running balances, and card statements showing transaction and posting dates with previous and new amounts owed. A statement period resolves yearless month names. Use one account per statement. Uncertain dates, amounts and conflicting balances can be inspected before validation. Only reconciled, confirmed records are eligible for saving. Check the direction and purpose of every entry, especially repayments and refunds. Image-only scans, extraction restrictions and unrecognized layouts need a CSV export.

```text
December 15, 2026 to January 14, 2027
Opening balance $1,235.50
Date Description Withdrawals Deposits Balance
Dec 20 Netflix 15.00 1,220.50
Jan 02 Pay 200.00 1,420.50
Closing balance $1,420.50
```

```text
Account type Chequing
Currency CAD
Opening balance 100.00
Closing balance 90.00
Date Description Amount
2026-11-25 Netflix -10.00
```

### TD statement layouts

The parser recognizes Statement of Account tables with Description, Withdrawals, Deposits, Date and Balance, including a statement range such as `AUG 31/26 - SEP 29/26`. Two-digit years are interpreted as 20YY. For blank balance cells, PDFKit uses the positions of the withdrawal and deposit columns. Still checks accumulated activity against each printed balance and rejects ambiguous directions. Without a separate closing balance, Still requires a printed final balance plus an explicit period and either matching withdrawal and deposit totals or a final dated checkpoint on the period end for sparse tables. Page carryovers must agree. Each printed pair of totals must match the activity on its page or the cumulative activity. Branch and account numbers are excluded from the review draft.

For credit cards, the Transaction Date, Posting Date, Activity Description and Amount layout uses the posting date for the statement period. For supported two-column card pages, PDFKit separates transaction rows from the rewards panel and payment slip. The balance summary supplies the amounts owed. With previous and new balances owed, purchases increase debt and payments reduce it. Check the transaction purpose before approval. This coverage was tested using synthetic layouts, not original bank statements.

## CSV format

Choose a UTF-8 CSV up to 1 MB and 2,000 transactions. Pasted input is limited to one million characters. Quoted commas, CRLF and escaped quotes work. Include one header row and use one account and currency per file.

| Column | Meaning |
| --- | --- |
| date | Required calendar date in YYYY-MM-DD form |
| amount | Required signed, nonzero decimal with up to two fractional digits. A debit is negative and a credit positive |
| direction | Optional debit or credit, checked against the sign |
| currency | CAD or USD matching the account |
| merchant, merchant_name or description | Local business lookup in that order. Unrecognized text is dropped |
| kind, category | Review each suggested value. A sign alone cannot distinguish a refund from borrowing |
| period_start, period_end | Provide both dates or neither. Without dates, the app labels the first and last transaction as activity coverage |
| opening_balance, closing_balance | Signed decimal amounts. Use negative balances for debts |
| interest_charges, minimum_payment | Nonnegative decimal amounts for this period |

Statement fields can appear on one row or repeat consistently. Other columns are discarded. Conflicting dates or amounts stop the import. When both balances are available, opening balance plus all signed amounts must equal closing balance to the cent. With missing balances only transaction and date checks apply. Summary values never create extra transactions or update the account balance.

```csv
date,amount,description,kind,category,opening_balance,closing_balance
2026-12-01,-12.50,NETFLIX.COM REF SAMPLE,expense,subscription,100.00,107.50
2026-12-15,20.00,,refund,other,,
```

## Review

Check dates, signs, merchants, types and categories before approval. Select a listed business or omit it. Raw descriptions and custom merchant strings cannot be saved. Use transfer for internal transfers, repayment for card payments, and borrowing for new credit. Classify only the contribution side as saving or investment. The other side is a transfer.

The matching key is account, date, signed amount, currency, kind, merchant and occurrence. Occurrence distinguishes equal same-day payments. A single older unnamed entry can match a named charge when no exact unnamed row needs it. An exact manual match keeps its ID. Import full periods consistently. Partial overlapping files, changed merchant labels or changed kinds can produce ambiguous matches. Verify history before establishing a baseline.
