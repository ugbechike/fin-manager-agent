import { Category, Day } from './domain';
import { z } from 'zod/v3';
export const NextCard = z.enum(['goal','cash','history','income','bill','review','plan','none']);
// Only typed observations cross the model boundary. No copied names or free text.
export function understand(text: string) {
  const message = text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g,'$1');
  const purpose = /emergency|rainy day|safety net/.test(message) ? 'emergency' : /home|house|down payment/.test(message) ? 'home'
    : /debt|loan|credit card/.test(message) ? 'debt' : /family|children/.test(message) ? 'family' : undefined;
  const category = Category.options.find(c=>message.includes(c));
  function figure(pattern:RegExp) {
    const value = message.match(pattern)?.[1];
    return value && /^\d{1,7}(\.\d{1,2})?$/.test(value) ? value : undefined;
  }
  const target = figure(/(?:save|target|goal|reach|pay off|want|need)\D{0,18}(\d+(?:\.\d+)?)(?![\d.-])/)
    ?? figure(/^\s*\$?(\d+(?:\.\d+)?)\s*$/);
  const current = figure(/(?:saved|already have|so far)\D{0,10}(\d+(?:\.\d+)?)/);
  const monthlyContribution = figure(/(\d+(?:\.\d+)?)\s*(?:per month|monthly|a month|\/month)/);
  const date = Day.safeParse(message.match(/\d{4}-\d{2}-\d{2}/)?.[0]);
  const decision = /essential|must keep|need this/.test(message) ? 'essential' : /for work/.test(message) ? 'work'
    : /optional|rarely use|reduce/.test(message) ? 'review' : undefined;
  const usage = ['daily','weekly','monthly','rarely'].find(word=>message.includes(word));
  const answer = /^(yes|sure|please do)\b/.test(message) ? 'yes' : /^(no|skip)\b/.test(message) ? 'no' : undefined;
  const schedule=/biweekly|bi-weekly|every (two|2) weeks/.test(message)?'biweekly':
    /twice a month|semi-monthly|semimonthly/.test(message)?'semi-monthly':
    /paid monthly|every month|monthly pay/.test(message)?'monthly':undefined;
  const amountPerPayday=figure(/(?:take home|take-home|paid|earn|paycheque)\D{0,12}(\d+(?:\.\d+)?)(?![\d.-])/);
  const minimumCash=figure(/(?:buffer|keep|cushion)\D{0,12}(\d+(?:\.\d+)?)(?![\d.-])/);
  const balance=figure(/(?:chequing|checking|cash balance)\D{0,12}(\d+(?:\.\d+)?)(?![\d.-])/)
    ??figure(/(\d+(?:\.\d+)?) in (?:my )?(?:chequing|checking)/);
  const bill=/\brent\b/.test(message)?'Rent':/utilities/.test(message)?'Utilities':/insurance/.test(message)?'Insurance':
    /minimum payment/.test(message)?'Debt minimum':undefined;
  const due=bill?figure(/(?:rent|utilities|insurance|minimum payment)\D{0,10}(\d+(?:\.\d+)?)(?![\d.-])/):undefined;
  return {schedule,amountPerPayday,minimumCash,balance,bill,due,dueDate:bill&&date.success?date.data:undefined,
    anchorDate:amountPerPayday&&date.success?date.data:undefined,purpose,category,target:target !== monthlyContribution && target !== current ? target : undefined,
    current,monthlyContribution,targetDate:date.success&&!bill&&!amountPerPayday ? date.data : undefined,decision,usage,answer,
    wantsFeasibility:/realistic|afford|achievable|on track|feasible|too (much|high)/.test(message),
    wantsSavings:/cut back|save more|lower|reduce|cheaper/.test(message),
    wantsComparison:/compare|difference|more than|less than|changed|increase/.test(message),
    wantsPlan:/plan|allocat|payday/.test(message),wantsExplanation:/why|explain|how/.test(message)};
}
