import { expect,it } from 'vitest';
import {detectRecurring,historySignals,reconcile} from './index';
import {transaction,rent} from './fixtures';
const charge = {...transaction,merchant:'local:11111111-1111-4111-8111-111111111111',category:'subscription'} as const;
const other = {...charge,merchant:'local:22222222-2222-4222-8222-222222222222'} as const;
it('distinguishes merchants regardless of ordering and reconciles a manual entry once',()=>{
  const {id,source,reconciled,...a} = charge;
  const b = {...a,merchant:other.merchant};
  const first = reconcile([], [a,b],'csv');
  expect(first.added).toBe(2);
  expect(reconcile(first.transactions,[b,a],'csv').duplicates).toBe(2);
  const manual = reconcile([{...transaction,source:'manual'}],[a,b],'csv');
  expect(manual.reconciled).toBe(1);
  expect(manual.transactions).toHaveLength(2);
  expect(manual.transactions[0]).toMatchObject({id,merchant:'local:11111111-1111-4111-8111-111111111111',reconciled:true});
});
it('reserves a matching unnamed entry even when a different business appears first',()=>{
  const {id,source,reconciled,...a} = charge;
  const unknown = {...a,merchant:undefined};
  const result = reconcile([transaction],[a,unknown],'csv');
  expect(result.transactions).toHaveLength(2);
  expect(reconcile(result.transactions,[unknown,a],'csv').duplicates).toBe(2);
});
it('compares only adjacent months of confirmed coverage',()=>{
  const rows = [charge,{...charge,date:'2027-01-20',amount:-12000}];
  const trend = (from:string,to:string) => historySignals(rows,[],[],null,{from,to}).spendingTrend;
  expect(trend('2026-12-01','2027-01-31')).toBe('higher');
  expect(trend('2026-12-02','2027-01-31')).toBeUndefined();
  expect(trend('2026-12-01','2027-01-28')).toBeUndefined();
});
it('detects recurring price changes and possible overlapping subscriptions',()=>{
  const date = '2027-01-20';
  expect(detectRecurring([charge,{...other,date}])).toEqual([]);
  const rows = [charge,other,{...charge,date,amount:-12000},{...other,date}];
  const result = detectRecurring(rows);
  expect(result).toHaveLength(2);
  expect(result[0]).toMatchObject({merchant:'local:11111111-1111-4111-8111-111111111111',previousAmount:10000,amount:12000,possibleOverlap:true,needsReview:true});
  expect(historySignals(rows,[],[rent,rent],'2027-01-15')).toMatchObject({billsBeforePayday:2,
    monthly:[{month:'2026-12',spending:20000},{month:'2027-01',spending:22000}]});
});
