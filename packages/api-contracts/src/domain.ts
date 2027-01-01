import {scrubLine} from './redaction';
import { Merchant, PrivateMerchant } from './merchant';
import { z } from 'zod/v3';
export const Money = z.number().int().safe().min(-1_000_000_000_000).max(1_000_000_000_000);
export const PositiveMoney = Money.refine(v => v >= 0, 'Must be nonnegative');
export const Currency = z.enum(['CAD', 'USD']);
export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const d = new Date(v + 'T00:00:00Z'); return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, 'Use a real YYYY-MM-DD date');
export const Id = z.string().uuid();
export const Category = z.enum(['housing','groceries','transport','utilities','subscription','family','work','health','other']);
export const TransactionKind = z.enum(['income','expense','refund','transfer','repayment','borrowing','interest','saving','investment','debt-principal']);
export { Merchant, PrivateMerchant } from './merchant';
export const Statement = z.object({
  from: Day, to: Day, periodSource: z.enum(['statement','transactions']),
  openingBalance: Money.optional(), closingBalance: Money.optional(),
  sourceImportId:Id.optional(),totalDebits:PositiveMoney.optional(),totalCredits:PositiveMoney.optional(),
  outstandingDebt:PositiveMoney.optional(),paymentDue:Day.optional(),
  interestCharges: Money.min(0).optional(), minimumPayment: Money.min(0).optional(),
}).strict().refine(v => v.from <= v.to, 'Invalid statement period');
export const StoredStatement = z.object({id: Id, accountId: Id, currency: Currency, statement: Statement}).strict();
export type StatementType = z.infer<typeof Statement>;
const label=z.string().trim().min(1).max(120).refine(value=>{
  try{return scrubLine(value)===value&&!/[\r\n@<>]|(?:ignore|instructions|prompt|system|removed)\b|\d{5}/i.test(value);}
  catch{return false;}
});
export const VerifiedEvidence=z.object({
  sourceImportId:Id,page:z.number().int().min(1).max(40),verified:z.literal(true),
  merchantName:label.optional(),description:label.optional(),
  resolved:z.enum(['date','amount','merchant','purpose','duplicate','transfer','repayment','refund','missing','conflict']).optional(),
}).strict();
const TransactionFields = z.object({
  accountId: Id, date: Day, amount: Money, currency: Currency, category: Category,
  merchant: PrivateMerchant.optional(), kind: TransactionKind, occurrence: z.number().int().min(1).max(1000).default(1),
}).strict();
const validSign = (value: { kind: z.infer<typeof TransactionKind>; amount: number }) => {
  if (['income', 'refund', 'borrowing'].includes(value.kind)) return value.amount >= 0;
  if (['expense', 'interest', 'debt-principal'].includes(value.kind)) return value.amount <= 0;
  return true;
};
export const TransactionInput = TransactionFields.refine(validSign, 'Use positive credits and negative debits for this kind');
export const ReviewedTransactionInput=TransactionFields.extend({evidence:VerifiedEvidence.optional()})
  .refine(validSign,'Check the signed amount');
export const Transaction = TransactionFields.extend({evidence:VerifiedEvidence.optional(),merchant:Merchant.optional(),id: Id, source: z.enum(['manual','csv']), reconciled: z.boolean()})
  .strict().refine(validSign, 'Use positive credits and negative debits for this kind');
export const AccountInput = z.object({label: z.enum(['Chequing','Savings','Credit card','Line of credit']),
  balance: Money, currency: Currency, asOf: Day}).strict();
export const Account = AccountInput.extend({id: Id}).strict();
export const GoalInput = z.object({currency: Currency, target: PositiveMoney, current: PositiveMoney,
  targetDate: Day, monthlyContribution: PositiveMoney, purpose: z.enum(['emergency','home','debt','family','other'])}).strict();
export const Goal = GoalInput.extend({id: Id}).strict();
export const ObligationInput = z.object({label: z.enum(['Rent','Utilities','Debt minimum','Insurance','Family','Other']),
  amount: PositiveMoney, reserved: PositiveMoney, currency: Currency, dueDate: Day,
  cadence: z.enum(['once','monthly','annual']), protected: z.boolean()}).strict();
export const Obligation = ObligationInput.extend({id: Id}).strict();
export const IncomeInput = z.object({currency: Currency, amountPerPayday: PositiveMoney,
  schedule: z.enum(['semi-monthly','monthly','biweekly']), anchorDate: Day,
  adjustment: z.enum(['none','previous-business-day','next-business-day']), holidays: z.array(Day).max(100),
  minimumCash: PositiveMoney}).strict();
export const FactInput = z.object({category: Category, decision: z.enum(['essential','work','keep','review','reduce','cancel']),
  usage: z.enum(['daily','weekly','monthly','rarely','unknown']), confirmed: z.literal(true)}).strict();
export const Fact = FactInput.extend({id: Id}).strict();
export const ImportInput = z.object({reviewed: z.literal(true), statement: Statement.optional(), transactions: z.array(TransactionInput).min(1).max(2000)}).strict();
export const BaselineInput = z.object({from: Day, to: Day, confirmed: z.literal(true)}).strict().refine(v => v.to >= v.from);
export const Baseline = z.object({id: Id, from: Day, to: Day, currency: Currency, income: Money, spending: Money,
  savings: Money, investments: Money, debtPrincipal: Money, interest: Money, netWorth: Money, createdAt: z.string()}).strict();
export type TransactionType = z.infer<typeof Transaction>;
export type IncomeType = z.infer<typeof IncomeInput>;
export type ObligationType = z.infer<typeof Obligation>;
export type AccountType = z.infer<typeof Account>;
export type GoalType = z.infer<typeof Goal>;
