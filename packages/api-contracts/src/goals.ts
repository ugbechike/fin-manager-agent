import { z } from 'zod/v3';
import { Day, Id, Money } from './domain';
export const GoalScenario = z.object({remaining:Money,months:z.number().int().nullable(),projectedDate:Day.nullable(),
  requiredMonthly:Money,feasible:z.boolean(),sooner:z.boolean(),assumptions:z.array(z.string())}).strict();
export const GoalAssessment = z.object({goalId:Id,verifiedMonthlySurplus:Money.nullable(),allocatedMonthlyContribution:Money.nullable(),
  current:GoalScenario.nullable(),alternative:GoalScenario.nullable(),assumptions:z.array(z.string())}).strict();
export const GoalAssessments = z.array(GoalAssessment);
