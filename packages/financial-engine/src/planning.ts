import Decimal from 'decimal.js';
import { Account, Obligation, IncomeInput, Day, PlanResult, type AccountType, type ObligationType, type IncomeType, type PlanResultType, Goal, type GoalType } from '@fin/api-contracts';
import { addDays, generatePaydays } from './dates';
import { oneCurrency, sum } from './money';
import { projectCashFlow } from './projections';
import { allocateGoals } from './goals';
export interface PlanningInput { accounts: AccountType[]; obligations: ObligationType[]; income: IncomeType; date: string; goals?: GoalType[] }
export function calculatePlan(input: PlanningInput): PlanResultType {
  const accounts = input.accounts.map(a => Account.parse(a));
  const obligations = input.obligations.map(o => Obligation.parse(o));
  const goals = (input.goals ?? []).map(goal => Goal.parse(goal));
  const income = IncomeInput.parse(input.income), date = Day.parse(input.date);
  oneCurrency([...accounts, ...obligations, ...goals, income]);
  if (accounts.length === 0) throw new Error('Verify at least one cash account before creating a plan');
  const cash = accounts.filter(a => a.label === 'Chequing');
  if (cash.length === 0) throw new Error('Credit limits and protected savings are not spendable cash. Verify a chequing account.');
  if (cash.some(a => a.asOf !== date)) throw new Error('Update cash account balances for the plan date');
  if (obligations.some(o => o.reserved > o.amount)) throw new Error('A bill reserve cannot exceed the bill amount');
  const available = sum(cash.map(a => a.balance));
  const dates = generatePaydays(income, date, addDays(date, 3660));
  const nextPayday = dates.find(d => d > date) ?? null;
  const warnings: string[] = [];
  const allocations = obligations.map(o => {
    const remaining = Math.max(0, o.amount - o.reserved);
    // Include today's verified cash as a funding opportunity. Payday on the due date is conservatively too late.
    const slots = 1 + dates.filter(d => d > date && d < o.dueDate).length;
    const amount = new Decimal(remaining).div(slots).ceil().toNumber();
    if (o.dueDate <= date && remaining > 0) warnings.push(`${o.label} is due or overdue. Confirm payment before advancing its due date.`);
    return { obligationId: o.id, label: o.label, dueDate: o.dueDate, amount };
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const reserveTotal = sum([...obligations.map(o => o.reserved), ...allocations.map(a => a.amount)]);
  const unallocated = sum([available, -reserveTotal, -income.minimumCash]);
  const lastDue = obligations.reduce((last, o) => o.dueDate > last ? o.dueDate : last, date);
  if (lastDue > addDays(date, 3660)) throw new Error('Bill due dates must be within ten years');
  const flow = projectCashFlow(available, [
    ...obligations.map(o => ({date: o.dueDate < date ? date : o.dueDate, amount: -o.amount})),
    ...dates.filter(d => d > date && d <= lastDue).map(d => ({date: d, amount: income.amountPerPayday})),
  ], income.minimumCash);
  const forecastShortage = Math.max(0, ...flow.rows.map(row => row.shortage));
  const forecastHeadroom = Math.min(available - income.minimumCash, ...flow.rows.map(row => row.balance - income.minimumCash));
  const shortage = Math.max(0, -unallocated, forecastShortage);
  if (forecastShortage > 0) warnings.push('Projected cash falls below your buffer before a known bill settles. Future pay is not guaranteed; review due dates and essential expenses.');
  if (unallocated < 0) warnings.push('Current cash cannot cover these bill reserves and your minimum cash buffer. Pause optional spending and savings.');
  if (obligations.length === 0) warnings.push('No bills are recorded. Add essential expenses before treating the remainder as spendable.');
  const headroom = shortage > 0 ? 0 : Math.max(0, Math.min(unallocated, forecastHeadroom));
  const savings = allocateGoals(goals, income, headroom);
  warnings.push(...savings.warnings);
  return PlanResult.parse({ currency: income.currency, date, nextPayday, available, reserveTotal,
    minimumCash: income.minimumCash, spendable: headroom - savings.savingsTotal, shortage, allocations, warnings,
    goalAllocations: savings.goalAllocations, savingsTotal: savings.savingsTotal,
    assumptions: ['Only verified chequing cash funds this plan. Savings account balances remain protected.',
      ...savings.assumptions, 'Verified cash balances already include any pay received today and all existing reserves.',
      'Future income is expected, not guaranteed. Only current verified cash is available today.',
      'Bill reserves are allocated over remaining funding opportunities before each due date.',
      'Future recurring bill dates and reserves must be updated after each payment; no payment is assumed.',
      'Record groceries, transport and other essential spending as obligations or keep them in your cash buffer.'] });
}
