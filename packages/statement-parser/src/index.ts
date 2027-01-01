import { validateStatement } from '@fin/financial-engine';
export { validateStatement } from '@fin/financial-engine';
import Decimal from 'decimal.js';
import { z } from 'zod/v3';
import { type StatementType, Currency, Id, TransactionInput, Category, TransactionKind } from '@fin/api-contracts';
import { merchantName } from './merchant';
import { extractMetadata } from './metadata';
import { pdfRows } from './pdf';
import { readCsv } from './csv';
export type NormalizedTransaction = z.infer<typeof TransactionInput>;
type ProfileCurrency = z.infer<typeof Currency>;
export type StatementDraft = {transactions: NormalizedTransaction[]; statement: StatementType};
export interface TransactionSource {
  extract(content: string, accountId: string, currency: ProfileCurrency): StatementDraft;
}
export function decimalToMinor(value: string): number {
  const text = value.trim();
  if (!/^[+-]?\d{1,10}(\.\d{1,2})?$/.test(text)) throw new Error('Amounts must be plain decimals with at most two decimal places');
  return new Decimal(text).times(100).toNumber();
}
function extractCsv(csv: string, accountId: string, currency: ProfileCurrency) {
  Id.parse(accountId); Currency.parse(currency);
  if (csv.length > 1_000_000) throw new Error('CSV exceeds the local parsing limit');
  if (/[\0\uFFFD]/.test(csv)) throw new Error('Unsupported encoding');
  if (csv.trimStart().startsWith('%PDF')) throw new Error('Only CSV is supported. PDFs never leave the device.');
  const rows = readCsv(csv.replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('CSV must contain a header and at least one transaction');
  const headers = rows[0].map(value => value.trim().toLowerCase().replace(/[ -]+/g,'_'));
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate CSV headers');
  if (!headers.includes('date') || !headers.includes('amount')) throw new Error('Required columns: date, amount');
  const transactions = rows.slice(1).map((row, index) => {
    if (row.length !== headers.length) throw new Error(`Row ${index + 2}: column count differs from header`);
    const get = (key: string) => row[headers.indexOf(key)]?.trim();
    try {
      const rowCurrency = get('currency') || currency;
      if (rowCurrency !== currency) throw new Error('Currency does not match selected account');
      const amount = decimalToMinor(get('amount') ?? '');
      const direction = get('direction')?.toLowerCase();
      if (!amount || (direction && direction !== (amount < 0 ? 'debit' : 'credit'))) throw new Error('Invalid direction');
      const merchant = merchantName(get('merchant') || get('merchant_name') || get('description'));
      const category = Category.safeParse(get('category'));
      const kind = TransactionKind.safeParse(get('kind'));
      if (get('kind') && !kind.success) throw new Error('Unsupported transaction kind');
      const values = {accountId, ...(merchant && {merchant}), date: get('date'), amount, currency,
        category: category.success ? category.data : 'other' as const,
        kind: kind.success ? kind.data : amount >= 0 ? 'income' as const : 'expense' as const};
      return TransactionInput.parse(values);
    } catch { throw new Error(`Row ${index + 2}: invalid date, amount, currency or transaction kind. Check the local file.`); }
  });
  const statement = extractMetadata(rows.slice(1), headers, transactions.map(t => t.date), decimalToMinor);
  return {transactions: numberOccurrences(transactions), statement};
}

export function numberOccurrences(rows: NormalizedTransaction[]) {
  const counts = new Map<string, number>();
  return rows.map(row => {
    const key = [row.accountId,row.date,row.amount,row.kind,row.merchant].join('|');
    const occurrence = (counts.get(key) ?? 0) + 1;
    counts.set(key, occurrence);
    return TransactionInput.parse({...row, occurrence});
  });
}
export const csvSource = {extract: extractCsv, parse: parseStatement};
const sources: Record<'csv'|'pdf', TransactionSource | null> = {csv: csvSource, pdf:{extract:(text,id,currency)=>{
  try {return extractCsv(pdfRows(text),id,currency);} catch {throw new Error('Unsupported PDF layout');}
}}};
export function extractStatement(format: 'csv'|'pdf', content: string, accountId: string, currency: ProfileCurrency) {
  const source = sources[format];
  if (!source) throw new Error('PDF extraction unavailable on this device');
  return source.extract(content, accountId, currency);
}
export function previewStatement(format:'pdf'|'csv',text:string,fallback:ProfileCurrency='CAD',period?:{from:string;to:string}){
  const input=format==='pdf'?pdfRows(text,period):text;
  const [header,...rows]=readCsv(input.replace(/^\uFEFF/,''));
  const keys=header.map(h=>h.trim().toLowerCase().replace(/[ -]+/g,'_'));
  function distinct(column:string){
    const values=new Set(rows.map(row=>row[keys.indexOf(column)]?.trim()).filter(Boolean));
    if(values.size>1)throw new Error('Split accounts or currencies into separate files');
    return [...values][0];
  }
  const type=distinct('account_type')?.toLowerCase();
  const label=type==='checking'?'Chequing' as const:
    (['Chequing','Savings','Credit card','Line of credit'] as const).find(t=>t.toLowerCase()===type);
  const currency=Currency.parse(distinct('currency')||fallback);
  const draft=extractCsv(input,'00000000-0000-4000-8000-000000000000',currency);
  validateStatement(draft.transactions,draft.statement);
  return {draft,label,currency,explicitCurrency:!!distinct('currency')};
}
export function parseStatement(csv: string, accountId: string, currency: ProfileCurrency) {
  return csvSource.extract(csv, accountId, currency).transactions;
}
