import { ManagerReply, OverviewType, ReplyType } from '@fin/api-contracts';
import { classifyIntent } from './skills';
export function discovery(message: string, overview: OverviewType): ReplyType {
  const intent = classifyIntent(message);
  const questions: string[] = [];
  let action: ReplyType['suggestedAction'] = 'review';
  let response = 'Let’s build a plan around your verified balances, obligations and priorities.';
  if (!overview.goals.length) {
    response = 'Start with what you want your money to make possible. Add a goal so we can compare your desired date with your available cash.';
    questions.push('What are you saving for, how much do you already have, and when would you like to reach it?');
    action = 'goals';
  } else if (!overview.baseline) {
    response = 'Your goal is saved. Let’s check what came in and went out. Add statements or tell me about your spending.';
    questions.push('Have you included chequing, savings, credit card and line of credit activity for the same period?');
    action = 'import';
  } else if (!overview.income || !overview.accounts.length) {
    response = 'I need verified balances and your income schedule before proposing a payday allocation.';
    questions.push('What cash is available today, when is your next pay, and what minimum cash buffer do you need?');
  } else {
    response = 'I can use your confirmed history to check what’s left after bills and flag any shortfall.';
    questions.push('Are your balances, bill due dates and existing reserves current?');
    action = 'propose-plan';
  }
  if (intent === 'expense-optimization' || overview.recurring.some(r => r.needsReview)) {
    questions.push('Which recurring expenses are essential for your household or work, and how often do you actually use each subscription?');
  }
  if (intent === 'debt-management') questions.push('What are each debt’s balance, interest rate, minimum payment and due date?');
  if (overview.facts.some(f => f.decision === 'essential' || f.decision === 'work')) {
    questions.push('Your confirmed household and work needs are protected. Are there optional expenses you would like to review?');
  }
  const history = overview.history;
  if(intent==='statement-analysis'&&history?.detail?.coverage.length){
    response='I’ve reviewed the history you saved. Let’s check what might be missing before planning.';
    if(history.detail.unpairedMovements)questions.unshift('Which transfers or repayments involve an account that is missing from this history?');
  }
  if (history?.spendingTrend && (intent === 'budget-management' || intent === 'expense-optimization')) {
    response += ` Spending was ${history.spendingTrend} across the last two comparable full months in your confirmed period.`;
    if (history.spendingTrend === 'higher') questions.push('Which increases were one-time costs, and which could you redirect toward savings?');
  }
  if (overview.facts.some(f=>['reduce','cancel'].includes(f.decision)) && intent === 'expense-optimization') {
    questions.push('Which expenses you marked for reduction could free up cash after bills and essential needs?');
  }
  if (history?.unclassified || overview.recurring.some(row => row.category === 'other')) {
    questions.push('What were the unclassified expenses for, and which were essential?');
  }
  if (overview.recurring.some(row => row.possibleOverlap)) {
    questions.push('Do the overlapping subscriptions serve different needs, or could one replace another?');
  }
  if (overview.recurring.some(row => row.previousAmount !== undefined && row.amount !== row.previousAmount)) {
    questions.push('Has a recurring price changed, or were these separate purchases?');
  }
  if (history && history.billsBeforePayday > 1 && intent === 'cash-flow-optimization') {
    questions.unshift('Several bills still need funding by payday. Could earlier pay periods cover part of those reserves?');
  }
  const plan = overview.plans.find(p => p.status === 'approved');
  if (plan?.result.shortage) response = 'Your approved allocation identifies a cash shortage. Cover required bills and minimum cash before optional spending, extra savings or accelerated debt payments.';
  return ManagerReply.parse({message: response, questions: questions.slice(0, 5), suggestedAction: action,
    evidence: overview.baseline ? ['Using your confirmed financial baseline.', ...(plan ? [`Approved plan version ${plan.version}.`] : [])] : ['No verified baseline yet.'], modelUsed: false});
}
