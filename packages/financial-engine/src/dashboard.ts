import {type PlanType,type TransactionType} from '@fin/api-contracts';
import {sum} from './money';
import {summarize} from './transactions';
export function spendingWindow(plan:PlanType|undefined,rows:TransactionType[],today:string) {
  if (!plan || plan.status!=='approved') return null;
  const {date,nextPayday,spendable} = plan.result;
  if (!nextPayday || today<date || today>=nextPayday) return null;
  // The confirmed closing balance already includes activity through the plan date.
  const activity = rows.filter(row=>row.date>date && row.date<=today);
  const spent = summarize(activity).spending;
  return {from:date,to:nextPayday,spent,remaining:sum([spendable,-spent])};
}
