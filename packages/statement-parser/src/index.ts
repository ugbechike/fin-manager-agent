import Decimal from 'decimal.js';
import { z } from 'zod/v3';
import { Currency, Id, TransactionInput, Category, TransactionKind } from '@fin/api-contracts';
import { readCsv } from './csv';
export type NormalizedTransaction = z.infer<typeof TransactionInput>;
export interface TransactionSource { parse(content: string, accountId: string, currency: z.infer<typeof Currency>): NormalizedTransaction[] }
export function decimalToMinor(value: string): number {
  const text = value.trim();
  if (!/^[+-]?\d{1,10}(\.\d{1,2})?$/.test(text)) throw new Error('Amounts must be plain decimals with at most two decimal places');
  return new Decimal(text).times(100).toNumber();
}
export function parseStatement(csv: string, accountId: string, currency: z.infer<typeof Currency>): NormalizedTransaction[] {
  Id.parse(accountId); Currency.parse(currency);
  if (csv.startsWith('%PDF')) throw new Error('Only CSV is supported. PDFs never leave the device.');
  const rows = readCsv(csv.replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('CSV must contain a header and at least one transaction');
  const headers = rows[0].map(value => value.trim().toLowerCase());
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate CSV headers');
  if (!headers.includes('date') || !headers.includes('amount')) throw new Error('Required columns: date, amount');
  const occurrence = new Map<string, number>();
  return rows.slice(1).map((row, index) => {
    if (row.length !== headers.length) throw new Error(`Row ${index + 2}: column count differs from header`);
    const get = (key: string) => row[headers.indexOf(key)]?.trim();
    try {
      const rowCurrency = get('currency') || currency;
      if (rowCurrency !== currency) throw new Error('Currency does not match selected account');
      const amount = decimalToMinor(get('amount') ?? '');
      // Unknown or hostile descriptions are discarded, never sent for model classification.
      const category = Category.safeParse(get('category'));
      const kind = TransactionKind.safeParse(get('kind'));
      if (get('kind') && !kind.success) throw new Error('Unsupported transaction kind');
      const values = {accountId, date: get('date'), amount, currency,
        category: category.success ? category.data : 'other' as const,
        kind: kind.success ? kind.data : amount >= 0 ? 'income' as const : 'expense' as const};
      const key = [values.date, amount, values.kind].join('|');
      const count = (occurrence.get(key) ?? 0) + 1; occurrence.set(key, count);
      return TransactionInput.parse({...values, occurrence: count});
    } catch { throw new Error(`Row ${index + 2}: invalid date, amount, currency or transaction kind. Check the local file.`); }
  });
}
export const csvSource: TransactionSource = {parse: parseStatement};
