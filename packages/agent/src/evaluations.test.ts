import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { discovery } from './discovery';
import { classifyIntent, selectSkills } from './skills';
import { overviewFixture } from './fixtures.test-helper';
import { assessGoal } from '@fin/financial-engine';
import scenarios from '../../../evals/scenarios.json';
const verifiedOverview = () => {
  const overview = overviewFixture();
  overview.baseline = {id: randomUUID(), from: '2026-10-01', to: '2026-12-31', currency: 'CAD', income: 1800000,
    spending: 900000, savings: 300000, investments: 0, debtPrincipal: 0, interest: 0, netWorth: 500000, createdAt: '2026-12-31'};
  return overview;
};
describe('financial manager acceptance scenarios', () => {
  it('keeps the nine required scenarios versioned', () => expect(scenarios).toHaveLength(9));
  it('uses the engine to recognize a goal reachable sooner', () => {
    const overview = verifiedOverview();
    expect(assessGoal(overview.goals[0], '2026-12-31', 300000).sooner).toBe(true);
  });
  it('does not manufacture an unrealistic deadline', () => {
    const goal = {...overviewFixture().goals[0], targetDate: '2027-01-31'};
    expect(assessGoal(goal, '2026-12-31', 10000).feasible).toBe(false);
  });
  it('protects essential family subscriptions and asks usage', () => {
    const overview = verifiedOverview();
    overview.facts = [{id: randomUUID(), category: 'subscription', decision: 'essential', usage: 'unknown', confirmed: true}];
    const response = discovery('Review subscription expenses', overview);
    expect(response.questions.join(' ')).toMatch(/often.*use/);
    expect(response.questions.join(' ')).toContain('protected');
  });
  it('reviews unused recurring categories without executing cancellation', () => {
    const overview = verifiedOverview();
    overview.recurring = [{category: 'subscription', amount: 1000, count: 3, needsReview: true}];
    const response = discovery('Cancel unused subscriptions', overview);
    expect(response.questions.join(' ')).toContain('actually use');
    expect(response.message).not.toMatch(/cancelled|canceled/);
  });
  it('selects financial memory for overseas family obligations', () => {
    expect(classifyIntent('I send money overseas for family construction')).toBe('financial-memory');
  });
  it('asks for debt terms when revolving credit is involved', () => {
    expect(discovery('I depend on a credit line', verifiedOverview()).questions.join(' ')).toContain('minimum payment');
  });
  it('selects cash flow optimization for uneven bill allocations', () => {
    expect(selectSkills('Rent takes all my payday cash', verifiedOverview())).toContain('cash-flow-optimization');
  });
  it('requests evidence when information is missing', () => {
    const result = discovery('Make a plan', overviewFixture());
    expect(result.suggestedAction).toBe('import');
    expect(result.evidence).toContain('No verified baseline yet.');
  });
  it('prioritizes required bills when verified allocations show a shortage', () => {
    const overview = verifiedOverview();
    overview.plans = [{id: randomUUID(), version: 1, status: 'approved', createdAt: '2026-12-31', approvedAt: '2026-12-31',
      result: {currency: 'CAD', date: '2026-12-31', nextPayday: '2027-01-15', available: 10000, reserveTotal: 20000,
        minimumCash: 0, spendable: 0, shortage: 10000, allocations: [], goalAllocations: [], savingsTotal: 0, assumptions: [], warnings: []}}];
    expect(discovery('Can I save more?', overview).message).toContain('cash shortage');
  });
});
