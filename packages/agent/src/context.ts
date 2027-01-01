import type { OverviewType } from '@fin/api-contracts';
import { Overview } from '@fin/api-contracts';
export function minimizedContext(input: OverviewType) {
  const overview = Overview.parse(input);
  const plan = overview.plans.find(p => p.status === 'approved')?.result;
  return {
    currency: overview.currency,
    hasAccounts: overview.accounts.length > 0,
    hasIncome: overview.income !== null,
    baseline: overview.baseline ? {from: overview.baseline.from, to: overview.baseline.to,
      income: overview.baseline.income, spending: overview.baseline.spending, savings: overview.baseline.savings,
      investments: overview.baseline.investments, debtPrincipal: overview.baseline.debtPrincipal,
      interest: overview.baseline.interest} : null,
    goals: overview.goals.map(({purpose, target, current, targetDate, monthlyContribution}) => ({purpose, target, current, targetDate, monthlyContribution})),
    facts: overview.facts.map(({category, decision, usage}) => ({category, decision, usage})),
    recurring: overview.recurring.slice(0,24).map(({category,amount,count,previousAmount,possibleOverlap,merchant},index) =>
      ({category,amount,count,previousAmount,possibleOverlap,merchantMatched:Boolean(merchant),candidate:index+1})),
    nextPayday: overview.nextPayday,
    approvedPlan: plan ? {...plan, allocations: plan.allocations.map(({label, dueDate, amount}) => ({label, dueDate, amount})),
      goalAllocations: plan.goalAllocations.map(({purpose, amount}) => ({purpose, amount}))} : null,
  };
}
