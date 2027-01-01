import { addDays, addMonths } from './dates';
import { HistorySignals, type TransactionType, type ObligationType, type StatementType } from '@fin/api-contracts';
import {insights} from './insights';
import { summarize } from './transactions';
import { oneCurrency } from './money';

export function historySignals(rows: TransactionType[], statements: StatementType[], bills: ObligationType[], payday: string|null,
  coverage?:{from:string;to:string}) {
  oneCurrency([...rows,...bills]);
  const months = new Map<string,TransactionType[]>();
  for (const row of rows) {
    const key = row.date.slice(0,7);
    if (!months.has(key)) months.set(key,[]);
    months.get(key)!.push(row);
  }
  const monthly = [...months.keys()].sort().slice(-6).map(month => ({
    month, spending:summarize(months.get(month)!).spending,
  }));
  // Only compare adjacent full months inside the user's confirmed coverage.
  const complete = monthly.filter(({month}) => coverage && coverage.from <= month+'-01' &&
    coverage.to >= addDays(addMonths(month+'-01',1),-1));
  const [current,previous] = complete.reverse();
  const adjacent = previous && addMonths(previous.month+'-01',1) === current.month+'-01';
  const spendingTrend = !adjacent ? undefined : current.spending > previous.spending ? 'higher' :
    current.spending < previous.spending ? 'lower' : 'unchanged';
  const latest = [...statements].sort((a,b) => b.to.localeCompare(a.to))[0];
  return HistorySignals.parse({
    monthly, spendingTrend,detail:insights(rows,statements),
    unclassified: rows.some(row => row.category === 'other' && row.kind === 'expense'),
    billsBeforePayday: payday ? bills.filter(b => b.dueDate <= payday && b.amount > b.reserved).length : 0,
    latestInterest: latest?.interestCharges, latestMinimum: latest?.minimumPayment,
  });
}
