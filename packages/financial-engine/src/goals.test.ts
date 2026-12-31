import { describe, expect, it } from 'vitest';
import { calculatePlan, allocateGoals } from './index';
import { account, income, rent, goal } from './fixtures';
const plan = (options: Partial<Parameters<typeof calculatePlan>[0]> = {}) => calculatePlan({accounts:[account], obligations:[rent], income, date:account.asOf, goals:[goal], ...options});
describe('goal-driven payday allocations', () => {
  it('funds a monthly goal across semi-monthly pay without double counting cash', () => {
    const result = plan();
    expect(result.goalAllocations).toEqual([{goalId:goal.id,purpose:goal.purpose,amount:50000}]);
    expect(result.savingsTotal).toBe(50000); expect(result.spendable).toBe(25000);
    expect(result.reserveTotal + result.minimumCash + result.savingsTotal + result.spendable).toBe(result.available);
  });
  it('caps multiple goals to actual conservative headroom and warns about shortfalls', () => {
    const second = {...goal,id:'55555555-5555-4555-8555-555555555555'};
    const result = plan({goals:[goal,second]});
    expect(result.goalAllocations.map(g => g.amount)).toEqual([50000,25000]);
    expect(result.savingsTotal).toBe(75000); expect(result.spendable).toBe(0);
    expect(result.warnings.join(' ')).toContain('not fully funded');
  });
  it('does not recommend contributions during a shortage', () => {
    const result = plan({accounts:[{...account,balance:10000}]});
    expect(result.shortage).toBeGreaterThan(0); expect(result.savingsTotal).toBe(0);
    expect(result.goalAllocations[0].amount).toBe(0);
  });
  it('protects savings balances instead of making them available for daily spending', () => {
    const savings = {...account,id:'55555555-5555-4555-8555-555555555555',label:'Savings' as const,balance:1000000,asOf:'2026-01-01'};
    expect(plan({accounts:[account,savings]}).available).toBe(account.balance);
    expect(plan({accounts:[account,savings]}).savingsTotal).toBe(50000);
    expect(() => plan({accounts:[savings]})).toThrow('protected savings');
  });
  it('caps contributions at the remaining target and allocates nothing to completed goals', () => {
    expect(plan({goals:[{...goal,current:599900}]}).savingsTotal).toBe(100);
    expect(plan({goals:[{...goal,current:600000}]}).savingsTotal).toBe(0);
  });
  it('uses explicit monthly/biweekly schedules and rejects duplicate goals', () => {
    expect(allocateGoals([goal],{...income,schedule:'monthly'},200000).savingsTotal).toBe(100000);
    expect(allocateGoals([goal],{...income,schedule:'biweekly'},200000).savingsTotal).toBe(46154);
    expect(() => allocateGoals([goal,goal],income,200000)).toThrow('Duplicate');
  });
  it('does not use cash needed for a later bill to fund goals', () => {
    const result = plan({accounts:[{...account,balance:100000}],income:{...income,amountPerPayday:0,minimumCash:0},
      obligations:[{...rent,amount:100000,dueDate:'2027-12-31'}]});
    expect(result.savingsTotal).toBe(0); expect(result.spendable).toBe(0);
  });
});
