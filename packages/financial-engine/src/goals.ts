import Decimal from 'decimal.js';
import { Goal, IncomeInput, PositiveMoney, type GoalType, type IncomeType } from '@fin/api-contracts';
import { oneCurrency, sum } from './money';
export function allocateGoals(input: GoalType[], incomeInput: IncomeType, headroom: number) {
  const goals = input.map(goal => Goal.parse(goal));
  const income = IncomeInput.parse(incomeInput); PositiveMoney.parse(headroom);
  oneCurrency([...goals, income]);
  if (new Set(goals.map(goal => goal.id)).size !== goals.length) throw new Error('Duplicate goals cannot receive multiple allocations');
  const annualPaydays = income.schedule === 'semi-monthly' ? 24 : income.schedule === 'monthly' ? 12 : 26;
  let remainingCash = headroom;
  const warnings: string[] = [];
  const goalAllocations = goals.map(goal => {
    const remainingGoal = Math.max(0, goal.target - goal.current);
    const requested = Math.min(remainingGoal, new Decimal(goal.monthlyContribution).times(12).div(annualPaydays).ceil().toNumber());
    const amount = Math.min(requested, remainingCash);
    remainingCash -= amount;
    if (amount < requested) warnings.push(`The requested ${goal.purpose} contribution is not fully funded. Review the amount or timeline; bills and cash safety come first.`);
    return {goalId: goal.id, purpose: goal.purpose, amount};
  });
  return {goalAllocations, savingsTotal: sum(goalAllocations.map(goal => goal.amount)), warnings,
    assumptions: goals.length ? [
      `Requested monthly contributions are divided across ${annualPaydays} annual paydays and rounded up to cents; biweekly uses an approximate 26-payday year.`,
      'Goals are funded in their recorded order, capped by their remaining target and verified cash after bills and the buffer.',
      'This is one payday allocation proposal, not an extra contribution for every plan revision. No money is transferred.',
      'Funding a contribution today does not verify that a goal deadline is sustainable. Update goal progress after actual contributions.',
    ] : []};
}
