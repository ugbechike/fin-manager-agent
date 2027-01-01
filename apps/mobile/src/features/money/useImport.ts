import { useState } from 'react';
import { readLocalCsv } from './readCsv';
import { AccountType, ImportInput, ImportResult, TransactionInput } from '@fin/api-contracts';
import { extractStatement, numberOccurrences, validateStatement } from '@fin/statement-parser';
import { useAction } from '../../shared/api';

type Draft = ReturnType<typeof extractStatement>;
export function useImport(account: AccountType) {
  const action = useAction();
  const [raw, setRaw] = useState('');
  const [draft, setDraft] = useState<Draft>();
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const rows = draft?.transactions ?? [];
  function clear() { setDraft(undefined); setRaw(''); setReviewed(false); setError(''); setResult(''); }
  function parse() {
    clear();
    try { setDraft(extractStatement('csv',raw,account.id,account.currency)); }
    catch { setError('Check CSV dates, signed amounts, currency and statement details. Nothing was sent.'); }
  }
  async function pickFile() {
    clear(); setLoading(true);
    try {
      const next = await readLocalCsv(account);
      if (next) setDraft(next);
    } catch { setError('Could not prepare the local review. Choose a valid CSV up to 1 MB. Nothing was sent.'); }
    finally { setLoading(false); }
  }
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
      clear();
      setResult(`${response.added} added · ${response.duplicates} duplicates skipped · ${response.reconciled} manual entries reconciled.`);
    } catch { setError('Import could not be saved. Check your account and any previous statement for this period.'); }
  }
  return { raw, setRaw, rows, statement:draft?.statement, reviewed, setReviewed, error, result, loading,
    busy: action.isPending, parse, pickFile, change, submit, clear };
}
