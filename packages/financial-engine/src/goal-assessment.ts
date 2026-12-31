import Decimal from 'decimal.js';
import { Day, Money, Overview, type OverviewType } from '@fin/api-contracts';
import { dateOf } from './dates';
import { oneCurrency } from './money';
import { assessGoal } from './projections';
export type GoalScenario = ReturnType<typeof assessGoal>;
export interface GoalAssessment {
  goalId: string;
  verifiedMonthlySurplus: number | null;
  allocatedMonthlyContribution: number | null;
  current: GoalScenario | null;
  alternative: GoalScenario | null;
  assumptions: string[];
}
export function assessGoals(input: OverviewType, dateInput?: string): GoalAssessment[] {
  const overview = Overview.parse(input);
  const date = dateInput ?? overview.accounts.map(a => a.asOf).sort().at(-1) ?? overview.baseline?.to;
  if (date) Day.parse(date);
  const baseline = overview.baseline, income = overview.income;
  const missing = !baseline || !income || !date;
  if (missing) return overview.goals.map(goal => ({goalId:goal.id, verifiedMonthlySurplus:null,
    allocatedMonthlyContribution:null, current:null, alternative:null,
    assumptions:['Confirm a dated financial baseline and income schedule before assessing goal timelines.']}));
  oneCurrency([baseline, income, ...overview.goals, ...overview.obligations]);
  if (baseline.to < baseline.from || baseline.to > date) throw new Error('Baseline period must finish on or before the assessment date');
  const days = (dateOf(baseline.to).getTime() - dateOf(baseline.from).getTime()) / 86400000 + 1;
  const monthly = (amount: number, rounding: Decimal.Rounding) => new Decimal(Math.max(0, amount))
    .times(365.25).div(12).div(days).toDecimalPlaces(0, rounding);
  const historicalIncome = monthly(baseline.income, Decimal.ROUND_FLOOR);
  const historicalCosts = monthly(Math.max(0, baseline.spending) + Math.max(0, baseline.debtPrincipal), Decimal.ROUND_CEIL);
  const paydays = income.schedule === 'semi-monthly' ? 24 : income.schedule === 'monthly' ? 12 : 26;
  const expectedIncome = new Decimal(income.amountPerPayday).times(paydays).div(12).floor();
  const recurringFloor = overview.obligations.reduce((total, bill) => {
    if (bill.cadence === 'once') return total;
    return total.plus(bill.cadence === 'annual' ? new Decimal(bill.amount).div(12) : bill.amount);
  }, new Decimal(0)).ceil();
  // Bills can already be present in historical consumption. Use the larger total, not their sum.
  const costs = Decimal.max(historicalCosts, recurringFloor);
  const surplus = Money.parse(Decimal.max(0, Decimal.min(historicalIncome, expectedIncome).minus(costs)).floor().toNumber());
  let unallocated = surplus;
  const assumptions = [
    'Conditional estimate from the confirmed baseline, not guaranteed future affordability or investment performance.',
    'Income is the lower of observed monthly income and the configured pay schedule; biweekly assumes 26 annual payments.',
    'Costs use the larger of observed spending plus debt principal or recorded recurring bill totals; annual bills are spread over 12 months.',
    'Recurring bills may overlap historical spending. Confirm new bills and missing household costs before accepting this estimate.',
    'One-time costs and cash timing are checked by the separate payday plan. A monthly surplus does not rule out an immediate cash shortage.',
    'Current scenarios share one monthly surplus in recorded goal order. Alternative scenarios are mutually exclusive: each assumes the entire surplus devoted to that goal.',
    'Historical totals are normalized using actual covered days and a 365.25-day year; the baseline remains an estimate of future months.',
  ];
  if (days < 60) assumptions.push('This baseline covers fewer than 60 days. Import more history before relying on recurring affordability.');
  if ((dateOf(date).getTime() - dateOf(baseline.to).getTime()) / 86400000 > 90) assumptions.push('The baseline is over 90 days old. Recheck current spending before relying on its projections.');
  return overview.goals.map(goal => {
    const remainingGoal = Math.max(0, goal.target - goal.current);
    const allocatedMonthlyContribution = Math.min(goal.monthlyContribution, unallocated, remainingGoal);
    unallocated -= allocatedMonthlyContribution;
    return {goalId:goal.id, verifiedMonthlySurplus:surplus, allocatedMonthlyContribution,
      current:assessGoal(goal,date,allocatedMonthlyContribution),
      alternative:assessGoal(goal,date,Math.min(surplus,remainingGoal)), assumptions:[...assumptions]};
  });
}
