import { describe, expect, it } from 'vitest';
import type { OverviewType } from '@fin/api-contracts';
import { assessGoals } from './index';
import { account, income, goal, rent } from './fixtures';
const overview: OverviewType = {accounts:[account], income, goals:[goal], obligations:[], facts:[], plans:[], recentTransactions:[], recurring:[], nextPayday:null, currency:'CAD',
  baseline:{id:'66666666-6666-4666-8666-666666666666',from:'2026-10-01',to:'2026-12-31',currency:'CAD',income:3600000,spending:600000,
    savings:0,investments:0,debtPrincipal:0,interest:0,netWorth:400000,createdAt:'2026-12-31T00:00:00Z'}};
describe('baseline-driven adaptive goal timelines', () => {
  it('offers an earlier conditional alternative from verified surplus rather than requested contribution', () => {
    const result = assessGoals(overview,'2026-12-31')[0];
    expect(result.allocatedMonthlyContribution).toBe(100000);
    expect(result.current?.months).toBe(6); expect(result.alternative?.months).toBe(1);
    expect(result.alternative?.sooner).toBe(true);
    expect(result.assumptions.join(' ')).toContain('mutually exclusive');
  });
  it('does not spend one surplus twice across competing goals', () => {
    const goals = [{...goal,monthlyContribution:1000000}, {...goal,id:'55555555-5555-4555-8555-555555555555',monthlyContribution:1000000}];
    const results = assessGoals({...overview,goals},'2026-12-31');
    expect(results[0].allocatedMonthlyContribution).toBe(600000);
    const allocated = results.reduce((n, result) => n + result.allocatedMonthlyContribution!,0);
    expect(allocated).toBeLessThanOrEqual(results[0].verifiedMonthlySurplus!);
    expect(results[1].current?.months).toBeGreaterThan(1);
    expect(results[1].alternative?.months).toBe(1);
  });
  it('limits capacity by lower current income and recurring costs and rejects impossible deadlines', () => {
    const result = assessGoals({...overview,income:{...income,amountPerPayday:150000},obligations:[rent]},'2026-12-31')[0];
    expect(result.verifiedMonthlySurplus).toBe(25000);
    expect(result.current?.feasible).toBe(false); expect(result.alternative?.feasible).toBe(false);
  });
  it('returns unknown rather than invented feasibility without verified evidence', () => {
    expect(assessGoals({...overview,baseline:null},'2026-12-31')[0].current).toBeNull();
    expect(assessGoals({...overview,income:null},'2026-12-31')[0].verifiedMonthlySurplus).toBeNull();
  });
  it('accounts for debt principal and never treats borrowing as baseline income', () => {
    const result = assessGoals({...overview,baseline:{...overview.baseline!,income:0,debtPrincipal:100000}},'2026-12-31')[0];
    expect(result.verifiedMonthlySurplus).toBe(0); expect(result.alternative?.projectedDate).toBeNull();
  });
  it('validates currencies and dates and documents short historical samples', () => {
    expect(() => assessGoals({...overview,goals:[{...goal,currency:'USD'}]},'2026-12-31')).toThrow('currencies');
    expect(() => assessGoals(overview,'2026-12-01')).toThrow('Baseline');
    const result = assessGoals({...overview,baseline:{...overview.baseline!,from:'2026-12-01'}},'2026-12-31')[0];
    expect(result.assumptions.join(' ')).toContain('fewer than 60');
  });
});
