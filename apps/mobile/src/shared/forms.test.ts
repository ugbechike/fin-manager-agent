import { describe, expect, it } from 'vitest';
import { accountForm, baselineForm, formPayload, incomeForm, reviewForm, transactionForm } from './forms';
import { minorUnits } from './format';
const accountId = '10000000-0000-4000-8000-000000000001';
describe('mobile input boundaries', () => {
  it('converts decimal money without binary rounding or silent truncation', () => {
    expect(minorUnits('0.29')).toBe(29);
    expect(minorUnits('-125.01')).toBe(-12501);
    expect(() => minorUnits('12.345')).toThrow();
    expect(() => minorUnits('1e4')).toThrow();
  });
  it('only constructs allowlisted transaction fields, without imported identifiers', () => {
    const result = formPayload(transactionForm(accountId, 'CAD'), {
      date: '2026-12-31', amount: '-10.00', kind: 'expense', category: 'groceries', occurrence: '1',
      merchant: 'PRIVATE MERCHANT', accountNumber: 'PRIVATE ACCOUNT',
    });
    expect(result).toEqual({ accountId, currency: 'CAD', date: '2026-12-31', amount: -1000,
      kind: 'expense', category: 'groceries', occurrence: 1 });
  });
  it('requires correct transaction signs and valid dates', () => {
    expect(() => formPayload(transactionForm(accountId, 'CAD'), {
      date: '2026-12-31', amount: '10', kind: 'expense', category: 'other', occurrence: '1',
    })).toThrow();
    expect(() => formPayload(accountForm, { label: 'Chequing', balance: '100', currency: 'CAD', asOf: '2026-02-30' })).toThrow();
  });
  it('preserves explicit confirmation and does not accept pasted free text as memory', () => {
    expect(formPayload(reviewForm, { category: 'family', decision: 'essential', usage: 'daily', secret: 'discard' }))
      .toEqual({ category: 'family', decision: 'essential', usage: 'daily', confirmed: true });
    expect(formPayload(baselineForm, { from: '2026-10-01', to: '2026-12-31' })).toEqual({ from: '2026-10-01', to: '2026-12-31', confirmed: true });
  });
  it('validates employer holidays and does not invent an existing reserve', () => {
    const values = { amountPerPayday: '1000', schedule: 'semi-monthly', anchorDate: '2026-12-31',
      adjustment: 'previous-business-day', holidays: '2027-01-01, 2027-12-25', minimumCash: '100', currency: 'CAD' };
    expect(formPayload(incomeForm, values).holidays).toEqual(['2027-01-01', '2027-12-25']);
    expect(() => formPayload(incomeForm, { ...values, holidays: 'tomorrow' })).toThrow();
  });
});
