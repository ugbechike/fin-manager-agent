import React, { useState } from 'react';
import { AccountType, ImportResult, TransactionInput } from '@fin/api-contracts';
import { Body, Button, Card, Field, Notice, Row, Title } from '@fin/design-system';
import { useAction } from '../../shared/api';
import { money, safeError } from '../../shared/format';
import { ExpenseDraft } from './expenseDraft';
export function ExpenseDraftCard({ draft, accounts, onDone, onCancel }: {
  draft: ExpenseDraft; accounts: AccountType[]; onDone: () => void; onCancel: () => void;
}) {
  const action = useAction();
  const [accountId, setAccountId] = useState<string | null>(null);
  const [occurrence, setOccurrence] = useState('1');
  const [error, setError] = useState('');
  const account = accounts.find(item => item.id === accountId);
  async function confirm() {
    if (!account) return;
    setError('');
    try {
      const input = TransactionInput.parse({ ...draft, accountId: account.id, currency: account.currency, kind: 'expense', occurrence: Number(occurrence) });
      await action.mutateAsync({ url: '/transactions', data: input, response: ImportResult }); onDone();
    } catch (e) { setError(safeError(e)); }
  }
  return <Card><Title>Review this expense</Title><Notice>This draft was prepared on your device. Nothing has been saved or sent to the model.</Notice>
    <Row label={`${draft.category} · ${draft.date}`} value={account ? money(draft.amount, account.currency) : `${(draft.amount / 100).toFixed(2)} · choose currency via account`} />
    <Body>Choose the account that paid this expense.</Body>
    {accounts.map((item, index) => <Button key={item.id} secondary={accountId !== item.id} label={`${item.label} ${index + 1} · ${item.currency}`} onPress={() => setAccountId(item.id)} />)}
    {accounts.length === 0 && <Notice>Add an account in Money before logging this expense.</Notice>}
    <Field label="Occurrence (if the same amount happened again today)" value={occurrence} onChangeText={setOccurrence} keyboardType="number-pad" />
    {error && <Notice error>{error}</Notice>}
    <Button label="Confirm & log this expense" onPress={confirm} disabled={!account} busy={action.isPending} />
    <Button label="Cancel draft" onPress={onCancel} secondary disabled={action.isPending} />
  </Card>;
}
