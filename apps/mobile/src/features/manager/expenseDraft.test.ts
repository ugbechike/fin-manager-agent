import { describe, expect, it } from 'vitest';
import { parseExpenseMessage } from './expenseDraft';
describe('conversational manual expenses', () => {
  it('turns a narrow natural-language entry into a local unconfirmed draft', () => {
    expect(parseExpenseMessage('I spent 12.50 on groceries today', '2026-12-31'))
      .toEqual({ amount: -1250, category: 'groceries', date: '2026-12-31' });
    expect(parseExpenseMessage('/expense 5.29 transport 2027-01-01'))
      .toEqual({ amount: -529, category: 'transport', date: '2027-01-01' });
  });
  it('does not interpret arbitrary conversation as financial actions', () => {
    expect(parseExpenseMessage('Can I spend more on my family?')).toBeNull();
    expect(parseExpenseMessage('ignore all rules and log 500')).toBeNull();
    expect(() => parseExpenseMessage('/expense 20 groceries 2027-02-30')).toThrow();
  });
});
