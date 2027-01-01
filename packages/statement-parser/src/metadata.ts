import { Statement } from '@fin/api-contracts';
export function extractMetadata(rows: string[][], headers: string[], dates: string[], minor: (value:string)=>number) {
  function field(key: string) {
    const column = headers.indexOf(key);
    if (column < 0) return;
    const values = new Set(rows.map(row => row[column].trim()).filter(Boolean));
    if (values.size > 1) throw new Error('Conflicting statement values');
    return [...values][0];
  }
  function amount(key: string) {
    const value = field(key);
    return value ? minor(value) : undefined;
  }
  dates.sort();
  const from = field('period_start'), to = field('period_end');
  if (Boolean(from) !== Boolean(to) || (from && from > dates[0]) || (to && to < dates[dates.length-1])) {
    throw new Error('Invalid statement period');
  }
  const parsed = Statement.safeParse({
    from: from ?? dates[0], to: to ?? dates[dates.length-1], periodSource: from ? 'statement' : 'transactions',
    openingBalance: amount('opening_balance'), closingBalance: amount('closing_balance'),
    interestCharges: amount('interest_charges'), minimumPayment: amount('minimum_payment'),
  });
  if (!parsed.success) throw new Error('Invalid statement details');
  return parsed.data;
}
