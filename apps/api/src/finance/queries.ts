import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod/v3';
import * as C from '@fin/api-contracts';
import type { State } from '@fin/database';
import { historySignals, detectRecurring, generatePaydays, summarize, netWorth as accountNetWorth } from '@fin/financial-engine';
export function dayNow() { return new Date().toLocaleDateString('en-CA', {timeZone: process.env.APP_TIMEZONE ?? 'America/Toronto'}); }
export function currencyOf(state: State) { return state.accounts[0]?.currency ?? state.income?.currency ?? state.goals[0]?.currency ?? state.obligations[0]?.currency ?? state.baseline?.currency ?? null; }
export function sameCurrency(state: State, currency: string) {
  const existing = currencyOf(state);
  if (existing && existing !== currency) throw new BadRequestException('Use one currency for this financial profile. Currency conversion is not supported.');
}
export function netWorth(state: State) { return accountNetWorth(state.accounts); }
export function overview(state: State, includeHistory = false): C.OverviewType {
  const today = dayNow(); const end = new Date(today + 'T00:00:00Z'); end.setUTCDate(end.getUTCDate() + 45);
  const nextPayday = state.income ? generatePaydays(state.income, today, end.toISOString().slice(0,10))[0] ?? null : null;
  return C.Overview.parse({accounts: state.accounts, goals: state.goals,
    obligations: state.obligations, income: state.income, facts: state.facts, baseline: state.baseline,
    plans: state.plans.slice(-20).reverse(), recentTransactions: state.transactions.slice(-20).reverse(),
    recurring: detectRecurring(state.transactions), currency: currencyOf(state),
    nextPayday, ...(includeHistory && {history:historySignals(state.transactions,
      state.imports.map(record => record.statement),state.obligations,nextPayday,state.baseline ?? undefined)}),
  });
}
export function createBaseline(state: State, input: z.infer<typeof C.BaselineInput>) {
  if (state.baseline) throw new BadRequestException('The verified baseline is immutable.');
  if (!state.accounts.length || !state.transactions.length) throw new BadRequestException('Add accounts and reviewed history before verifying a baseline.');
  const transactions = state.transactions.filter(t => t.date >= input.from && t.date <= input.to);
  if (!transactions.length) throw new BadRequestException('No transactions in this period.');
  const currency = currencyOf(state)!;
  state.baseline = C.Baseline.parse({id: randomUUID(), from:input.from, to:input.to, currency,
    ...summarize(transactions), netWorth: netWorth(state), createdAt: new Date().toISOString()});
  return state.baseline;
}
