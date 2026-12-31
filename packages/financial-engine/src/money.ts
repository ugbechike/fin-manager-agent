import Decimal from 'decimal.js';
import { Money, Account, type AccountType } from '@fin/api-contracts';
export function sum(values: number[]): number {
  return Money.parse(values.reduce((n, value) => n.plus(Money.parse(value)), new Decimal(0)).toNumber());
}
export function oneCurrency(values: { currency: string }[]): string | undefined {
  const currencies = new Set(values.map(value => value.currency));
  if (currencies.size > 1) throw new Error('Mixed currencies require separate plans; conversion is not supported');
  return currencies.values().next().value;
}
export function netWorth(accounts: AccountType[]): number {
  accounts.forEach(account => Account.parse(account)); oneCurrency(accounts);
  // Balances are signed: assets positive, amounts owed negative.
  return sum(accounts.map(a => a.balance));
}
export function budgetRemaining(limit: number, spent: number): number { return sum([limit, -spent]); }
