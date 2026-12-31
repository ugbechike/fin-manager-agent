import { useState } from 'react';
import { FormSpec, formPayload } from './forms';
import { safeError } from './format';
import { useAction } from './api';
export function useEntryForm(spec: FormSpec, onClose: () => void) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(spec.fields.map(f => [f.key, f.initial ?? ''])));
  const [error, setError] = useState('');
  const action = useAction();
  const change = (key: string, value: string) => setValues(previous => ({ ...previous, [key]: value }));
  async function save() {
    setError('');
    try { await action.mutateAsync({ url: spec.path, method: spec.method, data: formPayload(spec, values) }); onClose(); }
    catch (e) { setError(e instanceof Error && e.name !== 'ZodError' && e.message.startsWith('Enter an amount') ? e.message : safeError(e)); }
  }
  return { values, error, change, save, busy: action.isPending };
}
