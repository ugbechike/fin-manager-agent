import { describe, expect, it } from 'vitest';
import { calculatePlan, generatePaydays, netWorth, projectCashFlow, assessGoal, simulateDebt, projectSavings } from './index';
import { account, income, rent, goal } from './fixtures';
describe('income calendars', () => {
  it('generates 24 semi-monthly dates including leap February', () => {
    const dates = generatePaydays(income, '2028-01-01','2028-12-31');
    expect(dates).toHaveLength(24); expect(dates).toContain('2028-02-29');
    expect(generatePaydays(income,'2027-02-01','2027-02-28')).toEqual(['2027-02-15','2027-02-28']);
  });
  it('adjusts holidays and weekends across month and year boundaries', () => {
    const adjusted = {...income, adjustment:'previous-business-day' as const, holidays:['2027-12-31']};
    expect(generatePaydays(adjusted,'2027-12-01','2027-12-31')).toEqual(['2027-12-15','2027-12-30']);
    expect(generatePaydays({...income,adjustment:'next-business-day'},'2027-01-01','2027-02-02')).toContain('2027-02-01');
  });
  it('supports anchored biweekly and end-capped monthly dates', () => {
    expect(generatePaydays({...income,schedule:'biweekly',anchorDate:'2027-01-01'},'2027-01-01','2027-01-31')).toEqual(['2027-01-01','2027-01-15','2027-01-29']);
    expect(generatePaydays({...income,schedule:'monthly',anchorDate:'2027-01-31'},'2027-02-01','2027-02-28')).toEqual(['2027-02-28']);
  });
});
describe('verified-cash payday planning', () => {
  const plan = (date = '2026-12-31', obligation = rent, balance = 400000) => calculatePlan({accounts:[{...account,asOf:date,balance}], obligations:[obligation], income, date});
  it('reserves full outstanding January rent on December 31', () => {
    const result = plan(); expect(result.allocations[0].amount).toBe(275000);
    expect(result.available).toBe(400000); expect(result.spendable).toBe(75000);
  });
  it('reserves half on January 15 and the outstanding half on January 31', () => {
    const february = {...rent,dueDate:'2027-02-01'};
    expect(plan('2027-01-15',february).allocations[0].amount).toBe(137500);
    const second = plan('2027-01-31',{...february,reserved:137500});
    expect(second.allocations[0].amount).toBe(137500); expect(second.reserveTotal).toBe(275000);
  });
  it('respects due dates and reports a shortage without optional spending', () => {
    const result = plan('2027-01-15',{...rent,dueDate:'2027-01-20'},100000);
    expect(result.allocations[0].amount).toBe(275000); expect(result.shortage).toBe(225000); expect(result.spendable).toBe(0);
  });
  it('blocks optional spending when future income cannot cover a known later bill', () => {
    const result = calculatePlan({accounts:[{...account,balance:10000}], income:{...income,amountPerPayday:1000,minimumCash:0},
      obligations:[{...rent,amount:100000,dueDate:'2027-12-31'}], date:account.asOf});
    expect(result.spendable).toBe(0); expect(result.shortage).toBeGreaterThan(0);
    expect(result.warnings.join(' ')).toContain('Projected');
  });
  it('keeps enough current cash for future bills when future pay is zero', () => {
    const result = calculatePlan({accounts:[{...account,balance:100000}], income:{...income,amountPerPayday:0,minimumCash:0},
      obligations:[{...rent,amount:100000,dueDate:'2027-12-31'}], date:account.asOf});
    expect(result.spendable).toBe(0); expect(result.shortage).toBe(0);
  });
  it('keeps existing reserves unavailable and never assumes overdue payment', () => {
    expect(plan('2027-01-15',{...rent,reserved:100000}).allocations[0].amount).toBe(175000);
    expect(plan('2027-01-15').warnings.join(' ')).toContain('overdue');
  });
  it('rejects stale balances, currency mixing and credit-only balances', () => {
    expect(() => calculatePlan({accounts:[account],obligations:[rent],income,date:'2027-01-01'})).toThrow('balances');
    expect(() => plan('2026-12-31',{...rent,currency:'USD'})).toThrow('currencies');
    expect(() => calculatePlan({accounts:[{...account,label:'Credit card'}],obligations:[],income,date:account.asOf})).toThrow('Credit');
  });
  it('sums signed debt balances for net worth', () => {
    expect(netWorth([account,{...account,label:'Credit card',balance:-100000}])).toBe(300000);
  });
});
describe('projections', () => {
  it('detects same-day and opening cash shortages conservatively', () => {
    const result = projectCashFlow(100,[{date:'2027-01-01',amount:500},{date:'2027-01-01',amount:-200}]);
    expect(result.firstShortage).toBe('2027-01-01'); expect(result.endingBalance).toBe(400);
    expect(projectCashFlow(-1,[]).firstShortage).toBe('opening-balance');
  });
  it('distinguishes achievable, earlier and impossible goals', () => {
    expect(assessGoal(goal,'2027-01-01',200000).sooner).toBe(true);
    expect(assessGoal(goal,'2027-01-01',50000).feasible).toBe(false);
    expect(assessGoal(goal,'2027-01-01',0).projectedDate).toBeNull();
    expect(projectSavings(100,200,3).total).toBe(700);
  });
  it('respects APR, cash cap, minimums and payment dates', () => {
    const input = {balance:100000,annualRate:12,minimumPayment:5000,monthlyPayment:20000,availableMonthlyCash:3000,firstPaymentDate:'2027-01-31',maxMonths:12};
    const result = simulateDebt(input); expect(result.schedule[0]).toEqual({date:'2027-01-31',interest:1000,payment:3000,balance:98000});
    expect(result.schedule[1].date).toBe('2027-02-28'); expect(result.warnings.join(' ')).toContain('minimum');
    expect(simulateDebt({...input,availableMonthlyCash:20000}).payoffDate).not.toBeNull();
    expect(simulateDebt({...input,availableMonthlyCash:500}).warnings.join(' ')).toContain('principal');
  });
});
