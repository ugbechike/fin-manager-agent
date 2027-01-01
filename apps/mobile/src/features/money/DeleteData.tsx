import React, { useState } from 'react';
import { Body, Button, Card, Field, Notice, Title } from '@fin/design-system';
import { DeleteInput, Success } from '@fin/api-contracts';
import { useAction } from '../../shared/api';
import {useMerchantBook} from './useMerchantBook';
export function DeleteData() {
  const names=useMerchantBook();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  async function remove() {
    try { await action.mutateAsync({ url: '/data', method: 'DELETE', data: DeleteInput.parse({ confirm }), response: Success }); await names.clear(); setOpen(false); setConfirm(''); }
    catch { setError('Deletion failed. Please try again.'); }
  }
  return <Card><Title>Your data, your choice</Title><Body>You can delete the financial records stored by this application. Your sign-in account is managed separately.</Body>
    {!open ? <Button label="Delete my financial data…" secondary onPress={() => setOpen(true)} /> : <>
      <Notice error>This permanently deletes your accounts, transactions, goals, plans and conversations from the active database. It also clears merchant names on this device. Backups follow the documented retention policy.</Notice>
      <Field label="Type DELETE ALL MY DATA to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
      {error && <Notice error>{error}</Notice>}<Button label="Permanently delete financial data" onPress={remove} disabled={confirm !== 'DELETE ALL MY DATA'} busy={action.isPending} />
      <Button label="Keep my data" secondary onPress={() => setOpen(false)} disabled={action.isPending} /></>}
  </Card>;
}
