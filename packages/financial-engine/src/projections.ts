import Decimal from 'decimal.js';
import { z } from 'zod/v3';
import { Day, Money, PositiveMoney, Goal, type GoalType } from '@fin/api-contracts';
import { addMonths, dateOf } from './dates';
import { sum } from './money';
const DebtInput = z.object({balance: PositiveMoney, annualRate: z.number().min(0).max(100),
  minimumPayment: PositiveMoney, monthlyPayment: PositiveMoney, availableMonthlyCash: PositiveMoney,
  firstPaymentDate: Day, maxMonths: z.number().int().min(1).max(600).default(360)}).strict();
export function simulateDebt(input: z.input<typeof DebtInput>) {
  const debt = DebtInput.parse(input), schedule: { date: string; interest: number; payment: number; balance: number }[] = [];
  let balance = debt.balance;
  const payment = Math.min(debt.monthlyPayment, debt.availableMonthlyCash);
  const warnings: string[] = [];
  if (payment < debt.minimumPayment) warnings.push('Available payment does not meet the required minimum.');
  for (let month = 0; balance > 0 && month < debt.maxMonths; month++) {
    const interest = Money.parse(new Decimal(balance).times(debt.annualRate).div(1200).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber());
    const owed = sum([balance, interest]);
    const actualPayment = Math.min(owed, payment);
    balance = sum([owed, -actualPayment]);
    schedule.push({date: addMonths(debt.firstPaymentDate, month), interest, payment: actualPayment, balance});
    if (actualPayment <= interest) { warnings.push('Payments do not reduce principal.'); break; }
  }
  if (balance > 0 && schedule.length === debt.maxMonths) warnings.push('Debt remains at the simulation horizon.');
  return { schedule, remaining: balance, totalInterest: sum(schedule.map(row => row.interest)),
    payoffDate: balance === 0 ? schedule.at(-1)?.date ?? debt.firstPaymentDate : null, warnings,
    assumptions: ['Fixed APR and monthly interest rounded to cents; first payment follows one full interest period.',
      'No new borrowing, fees, changing minimums or rate changes. Verify lender-specific daily accrual before acting.'] };
}
export function assessGoal(input: GoalType, date: string, sustainableMonthlyContribution: number) {
  const goal = Goal.parse(input); Day.parse(date); PositiveMoney.parse(sustainableMonthlyContribution);
  const remaining = Math.max(0, goal.target - goal.current);
  const months = remaining === 0 ? 0 : sustainableMonthlyContribution > 0 ? Math.ceil(remaining / sustainableMonthlyContribution) : null;
  const projectedDate = months === null ? null : addMonths(date, months);
  const horizonMonths = Math.max(0, (dateOf(goal.targetDate).getTime() - dateOf(date).getTime()) / (86400000 * 365.25 / 12));
  const requiredMonthly = remaining === 0 ? 0 : horizonMonths === 0 ? remaining : new Decimal(remaining).div(horizonMonths).ceil().toNumber();
  return {remaining, months, projectedDate, requiredMonthly,
    feasible: remaining === 0 || (projectedDate !== null && projectedDate <= goal.targetDate),
    sooner: projectedDate !== null && projectedDate < goal.targetDate,
    assumptions: ['No investment return assumed. Contribution must come from verified sustainable surplus, not new borrowing.']};
}
export function projectCashFlow(initial: number, events: {date: string; amount: number}[], minimumCash = 0) {
  Money.parse(initial); PositiveMoney.parse(minimumCash);
  let balance = initial;
  // Expenses before income on the same day: no assumption about bank settlement order.
  const rows = [...events].map(e => ({date: Day.parse(e.date), amount: Money.parse(e.amount)}))
    .sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount)
    .map(event => { balance = sum([balance, event.amount]); return {...event, balance, shortage: Math.max(0, minimumCash - balance)}; });
  return {rows, endingBalance: balance, firstShortage: initial < minimumCash ? 'opening-balance' : rows.find(r => r.shortage > 0)?.date ?? null};
}
export function projectSavings(current: number, monthly: number, months: number) {
  PositiveMoney.parse(current); PositiveMoney.parse(monthly); z.number().int().min(0).max(1200).parse(months);
  return {total: Money.parse(new Decimal(monthly).times(months).plus(current).toNumber()), assumedReturn: 0};
}
