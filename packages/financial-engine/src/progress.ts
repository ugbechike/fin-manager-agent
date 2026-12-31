import { Baseline, type AccountType } from '@fin/api-contracts';
import { z } from 'zod/v3';
import { netWorth, oneCurrency, sum } from './money';
export function measureProgress(accounts: AccountType[], input: z.infer<typeof Baseline> | null) {
  const baseline = input ? Baseline.parse(input) : null;
  if (baseline) oneCurrency([...accounts, baseline]);
  const currentNetWorth = netWorth(accounts);
  return {currentNetWorth, change: baseline ? sum([currentNetWorth, -baseline.netWorth]) : null};
}
