import { z } from 'zod/v3';
import { Transaction, ReviewedTransactionInput, type TransactionType } from '@fin/api-contracts';
import { dateOf } from './dates';
import { oneCurrency, sum } from './money';
type Input = z.input<typeof ReviewedTransactionInput>;
const key = (t: z.infer<typeof ReviewedTransactionInput>) => [t.accountId, t.date, t.currency, t.amount, t.kind, t.occurrence].join('|');
export function reconcile(existing: TransactionType[], incoming: Input[], source: 'csv' | 'manual', createId: () => string = () => globalThis.crypto.randomUUID()) {
  const transactions = existing.map(t => Transaction.parse(t));
  let added = 0, duplicates = 0, reconciled = 0;
  const index = new Map<string,TransactionType[]>();
  for (const row of transactions) {
    if (!index.has(key(row))) index.set(key(row),[]);
    index.get(key(row))!.push(row);
  }
  // Reserve exact matches first. A named row must not consume a later unnamed row's match.
  const parsed = incoming.map(value => ReviewedTransactionInput.parse(value));
  const unnamed = new Set(parsed.filter(row => !row.merchant).map(key));
  for (const item of parsed) {
    const matches = index.get(key(item)) ?? [];
    const exact = matches.find(t => t.merchant === item.merchant);
    const legacy = matches.length === 1 && !matches[0].merchant && !unnamed.has(key(item));
    const found = exact ?? (legacy && source === 'csv' ? matches[0] : undefined);
    if (found) {
      if (source === 'csv' && found.source === 'manual') {
        Object.assign(found, item);
        found.source = 'csv'; found.reconciled = true; reconciled++;
      } else {
        if (item.merchant && !found.merchant && source === 'csv') found.merchant = item.merchant;
        if(item.evidence&&!found.evidence&&source==='csv')found.evidence=item.evidence;
        duplicates++;
      }
    } else {
      const row = Transaction.parse({ ...item, id: createId(), source, reconciled: false });
      transactions.push(row);
      matches.push(row);
      index.set(key(item),matches);
      added++;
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
    const k = [item.accountId, item.category, item.kind, item.merchant ?? Math.abs(item.amount)].join('|');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(item);
  }
  const candidates = [...groups.values()].flatMap(group => {
    group.sort((a,b) => b.date.localeCompare(a.date));
    const [latest,prior] = group;
    if (!prior) return [];
    let count = 1;
    for (let i = 1; i < group.length; i++) {
      const days = (dateOf(group[i-1].date).getTime() - dateOf(group[i].date).getTime()) / 86400000;
      if (days < 20 || days > 40) break;
      count++;
    }
    if (count < 2) return [];
    return [{category: latest.category, amount: Math.abs(latest.amount), count, needsReview:true,
      ...(latest.merchant && {merchant:latest.merchant,merchantName:latest.evidence?.merchantName,previousAmount:Math.abs(prior.amount)}),
      latest:latest.date, start:group[count-1].date}];
  }).sort((a,b) => b.latest.localeCompare(a.latest)).slice(0,24);
  return candidates.map(({start,latest,...candidate},index) => {
    const overlap = candidate.merchant && candidate.category === 'subscription' &&
      candidates.some((other,i) => i !== index && other.merchant && other.category === 'subscription' &&
        other.start <= latest && start <= other.latest);
    return overlap ? {...candidate,possibleOverlap:true} : candidate;
  });
}
