import { z } from 'zod/v3';
import { Transaction, TransactionInput, type TransactionType } from '@fin/api-contracts';
import { dateOf } from './dates';
import { oneCurrency, sum } from './money';
type Input = z.input<typeof TransactionInput>;
const key = (t: z.infer<typeof TransactionInput>) => [t.accountId, t.date, t.currency, t.amount, t.kind, t.occurrence].join('|');
export function reconcile(existing: TransactionType[], incoming: Input[], source: 'csv' | 'manual', createId: () => string = () => globalThis.crypto.randomUUID()) {
  const transactions = existing.map(t => Transaction.parse(t));
  let added = 0, duplicates = 0, reconciled = 0;
  for (const value of incoming) {
    const item = TransactionInput.parse(value);
    const found = transactions.find(t => key(t) === key(item));
    if (found) {
      if (source === 'csv' && found.source === 'manual') {
        found.source = 'csv'; found.reconciled = true; reconciled++;
      } else duplicates++;
    } else {
      transactions.push(Transaction.parse({ ...item, id: createId(), source, reconciled: false })); added++;
    }
  }
  return { transactions, added, duplicates, reconciled };
}
export function summarize(input: TransactionType[]) {
  const transactions = input.map(t => Transaction.parse(t)); oneCurrency(transactions);
  const total = (...kinds: string[]) => sum(transactions.filter(t => kinds.includes(t.kind)).map(t => t.amount));
  return {
    income: total('income'), spending: sum([-total('expense', 'interest'), -total('refund')]),
    savings: -total('saving'), investments: -total('investment'), debtPrincipal: -total('debt-principal'), interest: -total('interest'),
  };
}
export function detectRecurring(input: TransactionType[]) {
  const transactions = input.map(t => Transaction.parse(t)); oneCurrency(transactions);
  const groups = new Map<string, TransactionType[]>();
  for (const item of transactions.filter(t => t.kind === 'expense' || t.kind === 'interest')) {
    const k = [item.accountId, item.category, Math.abs(item.amount)].join('|');
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return [...groups.values()].filter(group => {
    const dates = [...new Set(group.map(t => t.date))].sort();
    return dates.some((date, i) => i > 0 && (() => {
      const days = (dateOf(date).getTime() - dateOf(dates[i - 1]).getTime()) / 86400000;
      return days >= 20 && days <= 40;
    })());
  }).map(group => ({category: group[0].category, amount: Math.abs(group[0].amount), count: group.length, needsReview: true}));
}
