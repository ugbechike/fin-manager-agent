import { z } from 'zod/v3';
import { NextCard } from './discovery';
import { StoredStatement,VerifiedEvidence } from './domain';
import { isSafeConversation } from './conversation';
import { Merchant, Category, Money, Currency, Day, Id, Account, Goal, Obligation, IncomeInput, Fact, Baseline, Transaction } from './domain';
export const Allocation = z.object({obligationId: Id, label: z.string(), dueDate: Day, amount: Money}).strict();
export const GoalAllocation = z.object({goalId: Id, purpose: z.string(), amount: Money}).strict();
export const PlanResult = z.object({currency: Currency, date: Day, nextPayday: Day.nullable(),
  available: Money, reserveTotal: Money, minimumCash: Money, spendable: Money, shortage: Money,
  allocations: z.array(Allocation), goalAllocations: z.array(GoalAllocation).default([]), savingsTotal: Money.default(0), assumptions: z.array(z.string()), warnings: z.array(z.string())}).strict();
export const Plan = z.object({id: Id, version: z.number().int(), status: z.enum(['proposed','approved','superseded']),
  createdAt: z.string(), approvedAt: z.string().nullable(), result: PlanResult}).strict();
export const ProposalInput = z.object({date: Day, confirmedBalances: z.literal(true)}).strict();
export const ApprovalInput = z.object({approved: z.literal(true)}).strict();
export const ConversationInput = z.object({message: z.string().trim().min(1).max(2000).refine(isSafeConversation, 'Use Money to import statements; remove account numbers and personal identifiers.'),
  shareWithModel: z.boolean().default(false)}).strict();
export const ManagerReply = z.object({card:NextCard.optional(),message: z.string().max(4000), questions: z.array(z.string().max(300)).max(5),
  suggestedAction: z.enum(['goals','import','review','propose-plan','none']),
  evidence: z.array(z.string().max(500)).max(10), modelUsed: z.boolean()}).strict();
export const Conversation = z.object({id: Id, createdAt: z.string(), message: z.string(), reply: ManagerReply}).strict();
export const HistorySignals = z.object({
  monthly: z.array(z.object({month:z.string().regex(/^\d{4}-\d{2}$/), spending:Money}).strict()).max(6),
  spendingTrend: z.enum(['higher','lower','unchanged']).optional(),
  unclassified: z.boolean(), billsBeforePayday: z.number().int().nonnegative(),
  detail:z.object({
    byMerchant:z.array(z.object({business:z.number().int(),net:Money,count:z.number().int()}).strict()).max(15),
    byCategory:z.array(z.object({category:Category,net:Money}).strict()).max(10),
    incomeMonths:z.array(z.object({month:z.string().regex(/^\d{4}-\d{2}$/),total:Money}).strict()).max(6),
    unpairedMovements:z.number().int().nonnegative(),unclassifiedCount:z.number().int().nonnegative(),
    coverage:z.array(z.object({from:Day,to:Day,reconciled:z.boolean()}).strict()).max(12),
    debt:z.array(z.object({asOf:Day,due:Day.optional(),minimum:Money.optional(),owed:Money.optional(),interest:Money.optional()}).strict()).max(6),
  }).strict().optional(),
  latestInterest: Money.optional(), latestMinimum: Money.optional(),
}).strict();
export const Recurring = z.object({merchantName:VerifiedEvidence.shape.merchantName,category: Category, merchant: Merchant.optional(),
  previousAmount: Money.optional(), possibleOverlap: z.boolean().optional(), amount: Money, count: z.number().int(), needsReview: z.boolean()}).strict();
export const Overview = z.object({accounts: z.array(Account), goals: z.array(Goal), obligations: z.array(Obligation),
  income: IncomeInput.nullable(), facts: z.array(Fact), baseline: Baseline.nullable(),
  history: HistorySignals.optional(), plans: z.array(Plan), recentTransactions: z.array(Transaction), recurring: z.array(Recurring),
  nextPayday: Day.nullable(), currency: Currency.nullable()}).strict();
export const Dashboard = z.object({
  imports:z.array(StoredStatement).max(50),
  window:z.object({from:Day,to:Day,spent:Money,remaining:Money}).strict().nullable(),
  first:Day.nullable(),last:Day.nullable(),
}).strict();
export const Progress = z.object({baseline: Baseline.nullable(), currentNetWorth: Money, change: Money.nullable(),
  message: z.string()}).strict();
export const TransactionPage = z.object({items: z.array(Transaction), total: z.number().int(), offset: z.number().int()}).strict();
export const ImportResult = z.object({added: z.number().int(), duplicates: z.number().int(), reconciled: z.number().int()}).strict();
export const DeleteInput = z.object({confirm: z.literal('DELETE ALL MY DATA')}).strict();
export const Success = z.object({ok: z.literal(true)}).strict();
export type PlanResultType = z.infer<typeof PlanResult>;
export type PlanType = z.infer<typeof Plan>;
export type OverviewType = z.infer<typeof Overview>;
export type ReplyType = z.infer<typeof ManagerReply>;
