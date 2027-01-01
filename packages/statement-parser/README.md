# Optional on-device statement import

Manual entries can supply the entire history. Choose up to ten statements from welcome, the Manager attachment button or Money. The app suggests a type from account_type and a currency from currency when available. Confirm a new account or choose an existing one. Keep original documents out of chat. There is no remote fallback.

## Text PDFs on iOS

PDFKit extracts text locally, up to 8 MB, 40 pages and one million characters. Use an unencrypted text document with an opening balance, closing balance and a Date Description Amount or Date Merchant Amount table. Each row needs an ISO date and a signed decimal amount with two fractional digits. Balances must reconcile. Scans, locked files, unrecognized layouts and unsupported platforms require a local CSV export.

```text
Account type Chequing
Currency CAD
Opening balance 100.00
Closing balance 90.00
Date Description Amount
2026-11-25 Netflix -10.00
```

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
