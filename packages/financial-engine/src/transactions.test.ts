import { describe, expect, it } from 'vitest';
import { detectRecurring, reconcile, summarize } from './index';
import { transaction } from './fixtures';
const input = {accountId:transaction.accountId,date:transaction.date,amount:transaction.amount,currency:transaction.currency,category:transaction.category,kind:transaction.kind,occurrence:1};
const id = () => '55555555-5555-4555-8555-555555555555';
describe('reconciliation', () => {
  it('makes identical imports idempotent', () => {
    const first = reconcile([], [input], 'csv', id); const second = reconcile(first.transactions,[input],'csv',id);
    expect(first.added).toBe(1); expect(second.added).toBe(0); expect(second.duplicates).toBe(1);
  });
  it('matches manual records once, preserving identity', () => {
    const manual = {...transaction,source:'manual' as const}; const result = reconcile([manual],[input],'csv',id);
    expect(result.reconciled).toBe(1); expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0]).toMatchObject({id:manual.id,source:'csv',reconciled:true});
  });
  it('preserves repeated legitimate same-day transactions by occurrence', () => {
    const result = reconcile([transaction],[{...input,occurrence:2}],'csv',id);
    expect(result.added).toBe(1); expect(result.transactions).toHaveLength(2);
  });
  it('does not merge different accounts', () => {
    expect(reconcile([transaction],[{...input,accountId:id()}],'csv',id).added).toBe(1);
  });
});
describe('financial classifications', () => {
  it('excludes transfers, borrowing and repayments, handles refunds separately', () => {
    const types = ['expense','transfer','repayment','borrowing','income','saving','investment','debt-principal','interest','refund'] as const;
    const totals = summarize(types.map(kind => ({...transaction,kind,amount:kind === 'refund' ? 1000 : kind === 'income' || kind === 'borrowing' ? 10000 : -10000})));
    expect(totals).toEqual({income:10000,spending:19000,savings:10000,investments:10000,debtPrincipal:10000,interest:10000});
  });
  it('subtracts withdrawals from net saving and investment contributions', () => {
    expect(summarize([{...transaction,kind:'saving',amount:-20000},{...transaction,kind:'saving',amount:5000}]).savings).toBe(15000);
    expect(() => reconcile([], [{...input,kind:'income',amount:-1}], 'csv', id)).toThrow();
  });
  it('never sums two currencies', () => {
    expect(() => summarize([transaction,{...transaction,currency:'USD'}])).toThrow('currencies');
  });
  it('flags repeat categories for review without claiming usage or merchant certainty', () => {
    const result = detectRecurring([transaction,{...transaction,date:'2027-01-20'}]);
    expect(result).toEqual([{category:'groceries',amount:10000,count:2,needsReview:true}]);
    expect(detectRecurring([transaction,{...transaction,date:'2026-12-21'}])).toEqual([]);
  });
});
