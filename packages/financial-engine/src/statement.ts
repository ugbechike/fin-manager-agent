import type { StatementType, TransactionType } from '@fin/api-contracts';
import { sum } from './money';

type Row = Omit<TransactionType, 'id'|'source'|'reconciled'>;
export function validateStatement(rows: Row[], statement?: StatementType) {
  if (!rows.length) throw new Error('Missing transactions');
  const occurrences = new Map<string, Set<number>>();
  for (const row of rows) {
    if (!row.amount || row.accountId !== rows[0].accountId || row.currency !== rows[0].currency) {
      throw new Error('Invalid statement account or amount');
    }
    const key = [row.date,row.kind,row.amount,row.merchant].join('|');
    const seen = occurrences.get(key) ?? new Set<number>();
    if (seen.has(row.occurrence)) throw new Error('Repeated transaction identity');
    seen.add(row.occurrence);
    occurrences.set(key,seen);
  }
  for (const seen of occurrences.values()) {
    if (Math.max(...seen) !== seen.size) throw new Error('Missing occurrence');
  }
  if (!statement) return;
  const {from,to,openingBalance,closingBalance,periodSource} = statement;
  const {totalDebits,totalCredits,outstandingDebt,sourceImportId}=statement;
  if(sourceImportId && rows.some(row=>row.evidence?.sourceImportId!==sourceImportId))throw Error('Source mismatch');
  if(totalDebits!==undefined&&totalDebits!==-sum(rows.filter(r=>r.amount<0).map(r=>r.amount)))throw Error('Debit total differs');
  if(totalCredits!==undefined&&totalCredits!==sum(rows.filter(r=>r.amount>0).map(r=>r.amount)))throw Error('Credit total differs');
  if(outstandingDebt!==undefined&&closingBalance!==undefined&&outstandingDebt!==Math.max(0,-closingBalance))throw Error('Debt differs');
  const dates = rows.map(r => r.date).sort();
  const first = dates[0], last = dates[dates.length-1];
  if (first < from || last > to || (periodSource === 'transactions' && (from !== first || to !== last))) {
    throw new Error('Transactions outside statement period');
  }
  if (openingBalance !== undefined && closingBalance !== undefined &&
    sum([openingBalance,...rows.map(r => r.amount)]) !== closingBalance) {
    throw new Error('Opening balance plus signed activity must equal closing balance');
  }
}
