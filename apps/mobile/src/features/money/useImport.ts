import { useState } from 'react';
import { readLocalCsv } from './readCsv';
import { z } from 'zod/v3';
import { AccountType, ImportInput, ImportResult, TransactionInput } from '@fin/api-contracts';
import { parseStatement } from '@fin/statement-parser';
import { useAction } from '../../shared/api';
export function useImport(account: AccountType) {
  const action = useAction();
  const [raw, setRaw] = useState('');
  const [rows, setRows] = useState<z.infer<typeof TransactionInput>[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  function parse(text: string) {
    setError(''); setResult(''); setReviewed(false);
    try { setRows(parseStatement(text, account.id, account.currency)); setRaw(''); }
    catch { setRows([]); setError('The CSV could not be read. Use the required headers, valid dates, signed decimal amounts, and supported categories. No data was sent.'); }
  }
  async function pickFile() {
    setLoading(true); setError('');
    try {
      const text = await readLocalCsv();
      if (text !== null) parse(text);
    } catch { setError('Choose a CSV file under 2 MB. PDF import is not supported. No file was uploaded.'); }
    finally { setLoading(false); }
  }
  function change(index: number, key: 'kind' | 'category', value: string) {
    const checked = TransactionInput.safeParse({ ...rows[index], [key]: value });
    if (!checked.success) { setError('This purpose does not match the signed amount. Correct the source CSV before importing.'); return; }
    setRows(previous => previous.map((row, i) => i === index ? checked.data : row));
    setError(''); setReviewed(false);
  }
  async function submit() {
    setError('');
    try {
      const response = await action.mutateAsync({ url: '/imports', data: ImportInput.parse({ reviewed, transactions: rows }), response: ImportResult });
      setResult(`${response.added} added · ${response.duplicates} duplicates skipped · ${response.reconciled} manual entries reconciled.`);
      setRows([]); setRaw(''); setReviewed(false);
    } catch { setError('Import could not be saved. Confirm your review, check your account and try again.'); }
  }
  function clear() { setRows([]); setRaw(''); setReviewed(false); setError(''); }
  return { raw, setRaw, rows, reviewed, setReviewed, error, result, loading, busy: action.isPending, parse, pickFile, change, submit, clear };
}
