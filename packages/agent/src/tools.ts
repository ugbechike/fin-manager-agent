import { z } from 'zod/v3';
import { Overview, OverviewType, PlanResult, Day, Money, Id } from '@fin/api-contracts';
import { calculatePlan, assessGoals } from '@fin/financial-engine';
import { minimizedContext } from './context';
const Empty = z.object({}).strict();
const Scenario = z.object({remaining: Money, months: z.number().int().nonnegative().nullable(), projectedDate: Day.nullable(),
  requiredMonthly: z.number().int().safe().nonnegative(), feasible: z.boolean(), sooner: z.boolean(), assumptions: z.array(z.string())}).strict();
const Assessment = z.object({goalId: Id, verifiedMonthlySurplus: Money.nullable(), allocatedMonthlyContribution: Money.nullable(),
  current: Scenario.nullable(), alternative: Scenario.nullable(), assumptions: z.array(z.string())}).strict();
export const readTools = ['review_history','get_financial_context', 'review_recurring', 'calculate_payday_allocation', 'assess_goals'] as const;
export const toolDefinitions = readTools.map(name => ({type: 'function' as const, name, strict: true,
  description: name==='review_history'?'Observed net spending by indexed business and category, income by month, historical debt statements, unclassified activity, unmatched movements and statement coverage. Partial history only. Never combine historical balances.': name === 'assess_goals' ? 'Assess desired goal timelines against verified sustainable monthly surplus. Alternatives are mutually exclusive, not simultaneous promises.' : name === 'calculate_payday_allocation' ? 'Calculate a read-only allocation from verified cash and dates. Does not create or approve a plan.' :
    name === 'review_recurring' ? 'Review merchant-grouped recurring candidates, separately confirmed decisions and up to six observed months. Coverage can be partial. Only compare periods when spendingTrend is present. Latest interest and minimum refer to one statement only. Bills count includes unfunded bills due by next payday when known.' : 'Retrieve minimized confirmed financial context.',
  parameters: {type: 'object', properties: {}, required: [], additionalProperties: false}}));
export function executeReadTool(name: string, argumentsJson: string, input: OverviewType): unknown {
  Empty.parse(JSON.parse(argumentsJson));
  const overview = Overview.parse(input);
  if(name==='review_history')return overview.history??{coverage:'unknown'};
  if (name === 'assess_goals') {
    const assessments = z.array(Assessment).parse(assessGoals(overview));
    return assessments.map(({goalId, ...assessment}, goalIndex) => ({goalIndex,
      purpose: overview.goals.find(goal => goal.id === goalId)?.purpose, ...assessment}));
  }
  if (name === 'get_financial_context') return minimizedContext(overview);
  if (name === 'review_recurring') {
    const context = minimizedContext(overview);
    return {candidates:context.recurring,confirmedUsage:context.facts,history:overview.history};
  }
  if (name === 'calculate_payday_allocation') {
    if (!overview.income || !overview.accounts.length) return {missing: ['Verified balances and income schedule']};
    const dates = new Set(overview.accounts.map(a => a.asOf));
    if (dates.size !== 1) return {missing: ['Verify all account balances for the same date']};
    const plan = PlanResult.parse(calculatePlan({accounts: overview.accounts, obligations: overview.obligations,
      income: overview.income, goals: overview.goals, date: overview.accounts[0].asOf}));
    return {...plan, allocations: plan.allocations.map(({label, dueDate, amount}) => ({label, dueDate, amount})),
      goalAllocations: plan.goalAllocations.map(({purpose, amount}) => ({purpose, amount}))};
  }
  throw new Error('Unknown financial tool');
}
