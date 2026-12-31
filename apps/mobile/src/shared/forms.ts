import { z } from 'zod/v3';
import { AccountInput, GoalInput, IncomeInput, ObligationInput, TransactionInput, BaselineInput, FactInput, TransactionKind, Category } from '@fin/api-contracts';
import { minorUnits, today } from './format';
export type FieldSpec = { key: string; label: string; kind?: 'money' | 'date' | 'number'; values?: readonly string[]; initial?: string };
export type FormSpec = { title: string; description: string; path: string; method?: string; schema: z.ZodTypeAny; fields: FieldSpec[]; fixed?: Record<string, unknown>; submit?: string };
const currency = { key: 'currency', label: 'Currency', values: ['CAD', 'USD'], initial: 'CAD' };
const amount = (key: string, label: string): FieldSpec => ({ key, label, kind: 'money' });
const date = (key: string, label: string): FieldSpec => ({ key, label, kind: 'date', initial: today() });
export const accountForm: FormSpec = {
  title: 'Add an account', description: 'Use a generic label, never an account number. Enter debt balances as negative amounts. Balances must include cleared activity as of this date. Savings account balances stay protected; payday plans allocate only chequing cash.',
  path: '/accounts', schema: AccountInput, fields: [
    { key: 'label', label: 'Account type', values: AccountInput.shape.label.options, initial: 'Chequing' },
    amount('balance', 'Current balance'), currency, date('asOf', 'Balance verified on (YYYY-MM-DD)'),
  ],
};
export const goalForm: FormSpec = {
  title: 'What are you working towards?', description: 'Your target is a starting point. The manager will help assess a realistic path.',
  path: '/goals', schema: GoalInput, fields: [
    { key: 'purpose', label: 'Purpose', values: GoalInput.shape.purpose.options, initial: 'emergency' },
    amount('target', 'Target amount'), amount('current', 'Progress already made (saved or debt reduced)'), amount('monthlyContribution', 'Planned monthly contribution'),
    date('targetDate', 'Desired date (YYYY-MM-DD)'), currency,
  ],
};
export const incomeForm: FormSpec = {
  title: 'Your pay rhythm', description: 'Semi-monthly means the 15th and the last day: 24 paydays a year. Expected pay is never treated as money already received.',
  path: '/income', method: 'PUT', schema: IncomeInput, fields: [
    amount('amountPerPayday', 'Take-home amount per payday'),
    { key: 'schedule', label: 'Schedule', values: IncomeInput.shape.schedule.options, initial: 'semi-monthly' },
    date('anchorDate', 'Anchor date for monthly / biweekly (YYYY-MM-DD)'),
    { key: 'adjustment', label: 'Weekend / holiday adjustment', values: IncomeInput.shape.adjustment.options, initial: 'none' },
    { key: 'holidays', label: 'Employer holidays (comma-separated YYYY-MM-DD)', initial: '' },
    amount('minimumCash', 'Minimum cash buffer'), currency,
  ],
};
export const obligationForm: FormSpec = {
  title: 'Set aside for a bill', description: 'Enter the next unpaid due date and only a reserve you have verified. Reserves must already be held in chequing. Savings balances remain protected; do not count the same reserve in both accounts.',
  path: '/obligations', schema: ObligationInput, fields: [
    { key: 'label', label: 'Bill', values: ObligationInput.shape.label.options, initial: 'Rent' },
    amount('amount', 'Amount due'), amount('reserved', 'Already reserved'), date('dueDate', 'Next due date (YYYY-MM-DD)'),
    { key: 'cadence', label: 'Repeats', values: ObligationInput.shape.cadence.options, initial: 'monthly' },
    { key: 'protected', label: 'Essential / protected expense?', values: ['yes', 'no'], initial: 'yes' }, currency,
  ],
};
export const baselineForm: FormSpec = {
  title: 'Confirm your starting point', description: 'Import and review your history first. Confirm that this period is complete. Your baseline is immutable.',
  path: '/baseline', schema: BaselineInput, fields: [date('from', 'Period starts (YYYY-MM-DD)'), date('to', 'Period ends (YYYY-MM-DD)')],
  fixed: { confirmed: true }, submit: 'Confirm complete history & save baseline',
};
export const reviewForm: FormSpec = {
  title: 'Make room for real life', description: 'Payments do not tell us whether a service is useful. Confirm how you use this category and what should happen next.',
  path: '/facts', schema: FactInput, fields: [
    { key: 'category', label: 'Category', values: FactInput.shape.category.options, initial: 'subscription' },
    { key: 'decision', label: 'Your decision', values: FactInput.shape.decision.options, initial: 'review' },
    { key: 'usage', label: 'How often do you use it?', values: FactInput.shape.usage.options, initial: 'unknown' },
  ], fixed: { confirmed: true }, submit: 'Confirm & remember my choice',
};
export function transactionForm(accountId: string, currencyCode: string): FormSpec {
  return { title: 'Log a transaction', description: 'Enter a signed amount: money leaving the account is negative. Choose the economic purpose so repayments and transfers are not counted twice.',
    path: '/transactions', schema: TransactionInput, fixed: { accountId, currency: currencyCode }, fields: [
      date('date', 'Date (YYYY-MM-DD)'), amount('amount', 'Signed amount'),
      { key: 'kind', label: 'Purpose', values: TransactionKind.options, initial: 'expense' },
      { key: 'category', label: 'Category', values: Category.options, initial: 'other' },
      { key: 'occurrence', label: 'Occurrence (same account/date/amount)', kind: 'number', initial: '1' },
    ] };
}
export function formPayload(spec: FormSpec, values: Record<string, string>) {
  const result: Record<string, unknown> = { ...spec.fixed };
  for (const field of spec.fields) {
    const value = values[field.key] ?? '';
    result[field.key] = field.kind === 'money' ? minorUnits(value) : field.kind === 'number' ? Number(value) :
      field.key === 'holidays' ? value.split(',').map(v => v.trim()).filter(Boolean) :
        field.key === 'protected' ? value === 'yes' : value;
  }
  return spec.schema.parse(result);
}
