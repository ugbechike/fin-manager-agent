import type { AccountType, IncomeType, ObligationType, TransactionType, GoalType } from '@fin/api-contracts';
export const account: AccountType = {id:'11111111-1111-4111-8111-111111111111',label:'Chequing',balance:400000,currency:'CAD',asOf:'2026-12-31'};
export const income: IncomeType = {currency:'CAD',amountPerPayday:600000,schedule:'semi-monthly',anchorDate:'2026-01-15',adjustment:'none',holidays:[],minimumCash:50000};
export const rent: ObligationType = {id:'22222222-2222-4222-8222-222222222222',label:'Rent',amount:275000,reserved:0,currency:'CAD',dueDate:'2027-01-01',cadence:'monthly',protected:true};
export const transaction: TransactionType = {id:'33333333-3333-4333-8333-333333333333',accountId:account.id,date:'2026-12-20',amount:-10000,currency:'CAD',category:'groceries',kind:'expense',occurrence:1,source:'csv',reconciled:false};
export const goal: GoalType = {id:'44444444-4444-4444-8444-444444444444',purpose:'emergency',currency:'CAD',target:600000,current:0,targetDate:'2027-06-30',monthlyContribution:100000};
