import { useState } from 'react';

import { AccountType, ImportInput, ImportResult, TransactionInput } from '@fin/api-contracts';
import { StatementDraft, numberOccurrences, validateStatement } from '@fin/statement-parser';
import { useAction } from '../../shared/api';

export function useImport(account:AccountType,initial:StatementDraft,done:(summary:string)=>void) {
  const action = useAction();

  const [draft,setDraft]=useState(()=>({...initial,transactions:initial.transactions.map(row=>({...row,accountId:account.id,currency:account.currency}))}));
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const rows=draft.transactions;
  function change(index: number, key: 'kind' | 'category' | 'merchant', value?: string) {
    setReviewed(false);
    const checked = TransactionInput.safeParse({ ...rows[index], [key]: value });
    if (!draft || !checked.success) { setError('This purpose does not match the signed amount.'); return; }
    try {
      const transactions = numberOccurrences(rows.map((row,i) => i === index ? checked.data : row));
      setDraft({...draft,transactions}); setError('');
    } catch { setError('Too many identical transactions. Check the file.'); }
  }
  async function submit() {
    if (!draft || !reviewed || action.isPending) return;
    setError('');
    try { validateStatement(rows,draft.statement); }
    catch { setError('The statement does not reconcile. Check the dates, signed amounts and opening and closing balances. Nothing was sent.'); return; }
    try {
      const data = ImportInput.parse({reviewed,...draft});
      const response = await action.mutateAsync({url:'/imports',data,response:ImportResult});
      done(`${response.added} added · ${response.duplicates} duplicates skipped · ${response.reconciled} manual entries reconciled.`);
    } catch { setError('Import could not be saved. Check your account and any previous statement for this period.'); }
  }
  return {rows, statement:draft.statement, reviewed, setReviewed, error,
    busy: action.isPending, change, submit };
}
