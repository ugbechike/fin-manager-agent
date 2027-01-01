import {describe,expect,it} from 'vitest';
import type {PlanType} from '@fin/api-contracts';
import {calculatePlan,spendingWindow} from './index';
import {account,income,transaction} from './fixtures';
const result=calculatePlan({accounts:[account],income,obligations:[],date:'2026-12-31'});
const plan:PlanType={status:'approved',version:1,id:transaction.id,createdAt:'2026-12-31',approvedAt:'2026-12-31',result};
describe('approved dashboard window',()=>{
  it('does not present a future, old or unapproved budget as current',()=>{
    expect(spendingWindow({...plan,status:'proposed'},[],'2027-01-03')).toBeNull();
    expect(spendingWindow(plan,[],'2026-12-30')).toBeNull();
    expect(spendingWindow(plan,[],result.nextPayday!)).toBeNull();
  });
  it('excludes activity covered by the closing balance, transfers and future activity',()=>{
    const row={...transaction,date:'2027-01-01'};
    const current=spendingWindow(plan,[row,{...row,date:result.date},{...row,date:'2027-01-10'},
      {...row,kind:'transfer'},{...row,kind:'refund',amount:1000}],'2027-01-02');
    expect(current?.spent).toBe(9000);
    expect(current?.remaining).toBe(result.spendable-9000);
  });
});
