import type { OverviewType } from '@fin/api-contracts';
export const accountId = '11111111-1111-4111-8111-111111111111';
export function overviewFixture(): OverviewType {
  return {accounts: [{id: accountId, label: 'Chequing', balance: 500000, currency: 'CAD', asOf: '2026-12-31'}],
    goals: [{id: '22222222-2222-4222-8222-222222222222', purpose: 'emergency', currency: 'CAD', target: 1000000,
      current: 100000, targetDate: '2027-12-31', monthlyContribution: 100000}],
    obligations: [], income: {currency: 'CAD', amountPerPayday: 300000, schedule: 'semi-monthly', anchorDate: '2026-12-15',
      adjustment: 'none', holidays: [], minimumCash: 10000}, facts: [], baseline: null, plans: [], recentTransactions: [],
    recurring: [], nextPayday: '2027-01-15', currency: 'CAD'};
}
