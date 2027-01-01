import type {Transfer,Reviewed} from '@fin/api-contracts';
import {sum} from './money';

export function reconcileExport(f:Reviewed['facts']):Transfer['statements'][number]['reconciliation']{
  const amounts=f.rows.map(r=>r.amount);
  if(amounts.some(a=>a===null))return {status:'incomplete',debits:null,credits:null,difference:null};
  const debits=-sum(amounts.filter((a):a is number=>a!==null&&a<0));
  const credits=sum(amounts.filter((a):a is number=>a!==null&&a>0));
  const difference=f.openingBalance===null||f.closingBalance===null?null:
    sum([f.openingBalance,credits,-debits,-f.closingBalance]);
  const mismatch=(difference!==null&&difference!==0)||(f.totalDebits!==null&&debits!==f.totalDebits)||
    (f.totalCredits!==null&&credits!==f.totalCredits);
  return {status:mismatch?'mismatch':difference===null?'incomplete':'balanced',debits,credits,difference};
}
