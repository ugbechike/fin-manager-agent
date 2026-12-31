# Local CSV import

`parseStatement(csv, accountId, currency)` runs entirely on the device and returns only the shared strict transaction contract. It never includes original row text, descriptions, names, addresses, bank account numbers or references in its result or error messages. No network or filesystem API is used.

Required headers: `date,amount`. Dates use YYYY-MM-DD and amounts use plain decimals (for example `-12.34`). Banking sign convention: credits positive, debits negative. Optional headers: `kind,category,currency`. Extra columns are discarded. Unknown categories become `other`; invalid kinds are rejected. Quoted commas, escaped quotes, CRLF and multiline fields are supported. Maximum 1 MB and 2,000 rows per import.

Example using synthetic values:

```csv
date,amount,kind,category,currency
2026-12-01,-100.00,expense,groceries,CAD
2026-12-15,2000.00,income,work,CAD
2026-12-16,-100.00,transfer,other,CAD
```

The user must review normalized types before sending: amount signs alone cannot distinguish income from borrowing/refunds, or expenses from transfers/card repayments. Categorize both sides of internal transfers as `transfer`. Credit-card repayments are `repayment`, not new consumption. Categorize only a source contribution as `saving`/`investment`; its matching destination is a `transfer`.

The engine identifies duplicate rows by account, date, signed amount, currency, kind and occurrence. Occurrence preserves multiple identical same-day rows in a full statement. Re-import full statements rather than differently ordered partial subsets of identical transactions. Manual matching is exact; differing dates, amounts or classifications require user review. No fuzzy matching silently removes potentially genuine spending.

PDF extraction, automatic institution-specific column mapping, automatic merchant classification and remote raw-file processing are intentionally absent. Convert files locally to the documented format, review locally, then approve transmission of only normalized rows.
