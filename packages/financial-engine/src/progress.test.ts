import { expect, it } from 'vitest';
import { measureProgress } from './progress';
import { Baseline, Account } from '@fin/api-contracts';
it('does not count matched borrowing assets and liabilities as net worth improvement',()=>{
  const baseline=Baseline.parse({id:'00000000-0000-4000-8000-000000000001',from:'2026-10-01',to:'2026-12-31',currency:'CAD',income:0,spending:0,savings:0,investments:0,debtPrincipal:0,interest:0,netWorth:100000,createdAt:'2026-12-31T00:00:00Z'});
  const cash=Account.parse({id:'00000000-0000-4000-8000-000000000002',label:'Chequing',balance:150000,currency:'CAD',asOf:'2026-12-31'});
  const debt=Account.parse({id:'00000000-0000-4000-8000-000000000003',label:'Line of credit',balance:-50000,currency:'CAD',asOf:'2026-12-31'});
  expect(measureProgress([cash,debt],baseline)).toEqual({currentNetWorth:100000,change:0});
});
