import { useState } from 'react';

import { AccountType, ImportInput, ImportResult, TransactionInput } from '@fin/api-contracts';
import { StatementDraft, numberOccurrences, validateStatement } from '@fin/statement-parser';
import {uuid} from 'expo';
import {businessIndex,approvedBook} from './merchantBook';
import type {useMerchantBook} from './useMerchantBook';
import { useAction } from '../../shared/api';

export function useImport(account:AccountType,initial:StatementDraft,done:(summary:string)=>void,names:ReturnType<typeof useMerchantBook>,hints:string[][]) {
  const action = useAction();

  const [index]=useState(()=>businessIndex(names.book,()=>uuid.v4()));
  const identify=(words:string[])=>names.enabled?index.identify(words):undefined;
  const [saving,setSaving]=useState(false);
  const [draft,setDraft]=useState(()=>({...initial,transactions:numberOccurrences(initial.transactions.map((row,i)=>
    ({...row,merchant:identify(hints[i]??[]),accountId:account.id,currency:account.currency})))}));
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const rows=draft.transactions;
  function change(index: number, key: 'kind' | 'category' | 'merchant', value?: string) {
    setReviewed(false);
    const checked = TransactionInput.safeParse({ ...rows[index], [key]: value });
    if (!draft || !checked.success) { setError('This purpose does not match the signed amount.'); return; }
    try {
      const transactions = numberOccurrences(rows.map((row,i) => i === index ? checked.data : row));
      setDraft({...draft,transactions}); setError('');return true;
    } catch { setError('Too many identical transactions. Check the file.'); }
  }
  async function submit() {
    if (!draft || !reviewed || saving || action.isPending) return;
    setError('');
    try { validateStatement(rows,draft.statement); }
    catch { setError('The statement does not reconcile. Check the dates, signed amounts and opening and closing balances. Nothing was sent.'); return; }
    try {
      const data = ImportInput.parse({reviewed,...draft});
      setSaving(true);
      const next=approvedBook(names.book,index.pending,rows);
      if(Object.keys(next).length>Object.keys(names.book).length){
        try{await names.save(next);}
        catch{setError('Could not secure the business names on this device. Nothing was sent.');return;}
      }
      const response = await action.mutateAsync({url:'/imports',data,response:ImportResult});
      done(`${response.added} added · ${response.duplicates} duplicates skipped · ${response.reconciled} manual entries reconciled.`);
    } catch { setError('Import could not be saved. Check your account and any previous statement for this period.'); }
    finally{setSaving(false);}
  }
  return {identify,rows, statement:draft.statement, reviewed, setReviewed, error,
    busy: saving||action.isPending, change, submit };
}
