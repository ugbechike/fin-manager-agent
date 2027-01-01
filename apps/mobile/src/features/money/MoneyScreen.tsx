import React, { useState } from 'react';
import { Body, Button, Card, Heading, Page, Row, Title } from '@fin/design-system';
import { useOverview } from '../../shared/api';
import { FormSpec, accountForm, baselineForm, transactionForm } from '../../shared/forms';
import { editForm } from '../../shared/editForm';
import { EntryForm } from '../../shared/EntryForm';
import { LoadState } from '../../shared/LoadState';
import { money } from '../../shared/format';
import { ImportCard } from './ImportCard';
import { TransactionList } from './TransactionList';
import { DeleteData } from './DeleteData';
export default function MoneyScreen() {
  const query = useOverview();
  const [form, setForm] = useState<FormSpec | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const account = query.data?.accounts.find(item => item.id === selected);
  return <Page><Heading eyebrow="MONEY / YOUR VERIFIED PICTURE" title={"Know where\nyou stand."}
    subtitle="Bring your accounts together, one reviewed detail at a time." />
    <LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {query.data && <>
      <Card><Title>Your accounts</Title>{query.data.accounts.length === 0 && <Body>Add a generic account label and verified balance to begin. Never enter account numbers.</Body>}
        {query.data.accounts.map(item => <React.Fragment key={item.id}><Row label={item.label} value={money(item.balance, item.currency)} />
          <Body>Verified {item.asOf}</Body>
          <Button secondary label={`Update ${item.label} balance`} onPress={() => setForm(editForm(accountForm, item, `/accounts/${item.id}`, 'Update a verified balance'))} />
          <Button secondary label={`Import / log for ${item.label}`} onPress={() => { setSelected(item.id); setForm(null); }} /></React.Fragment>)}
        <Button label="Add an account" secondary onPress={() => setForm(accountForm)} />
      </Card>
      {account && <><Card><Title>{account.label}</Title><Body>Selected account for imports and manual entries.</Body>
        <Button label="Log a transaction" secondary onPress={() => setForm(transactionForm(account.id, account.currency))} />
      </Card><ImportCard key={account.id} account={account} /></>}
      {form && <EntryForm key={form.path} spec={form} onClose={() => setForm(null)} />}
      {!query.data.baseline && <Card><Title>Establish your baseline</Title><Body>Review your accounts and history from manual entries or optional imports. Confirm the period to start tracking progress.</Body>
        <Button label="Review my starting point" secondary onPress={() => setForm(baselineForm)} /></Card>}
      <TransactionList /><DeleteData />
    </>}
  </Page>;
}
