import { useState } from 'react';
import { Plan, ProposalInput } from '@fin/api-contracts';
import { useAction } from '../../shared/api';
import { safeError } from '../../shared/format';
export function usePlanActions() {
  const action = useAction();
  const [error, setError] = useState('');
  async function propose(date: string) {
    setError('');
    try { await action.mutateAsync({ url: '/plans', data: ProposalInput.parse({ date, confirmedBalances: true }), response: Plan }); return true; }
    catch (e) { setError(safeError(e)); }
  }
  async function approve(id: string) {
    setError('');
    try { await action.mutateAsync({ url: `/plans/${id}/approval`, data: { approved: true }, response: Plan }); return true; }
    catch (e) { setError(safeError(e)); }
  }
  return { propose, approve, error, busy: action.isPending };
}
