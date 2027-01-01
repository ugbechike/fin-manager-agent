import React, { useState } from 'react';
import { AccountType, Category, Merchant, TransactionKind } from '@fin/api-contracts';
import { Body, Button, Card, Choices, Field, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import { useImport } from './useImport';

function MerchantReview({name, change}: {name?: string; change:(value?:string)=>void}) {
  const [open,setOpen] = useState(false);
  const [search,setSearch] = useState('');
  const options = Merchant.options.filter(m => m.toLowerCase().includes(search.trim().toLowerCase())).slice(0,6);
  return <>
    <Button secondary label={name ? 'Merchant · ' + name : 'Merchant unknown · choose if known'} onPress={()=>setOpen(!open)} />
    {open && <>
      <Field label="Find a listed business" value={search} onChangeText={setSearch} maxLength={32} autoCorrect={false} />
      <Choices label="Leave out personal or uncertain names" values={['Omit',...options]} value={name ?? 'Omit'}
        onChange={choice=>{change(choice === 'Omit' ? undefined : choice); setOpen(false); setSearch('');}} />
    </>}
  </>;
}

export function ImportCard({ account }: { account: AccountType }) {
  const form = useImport(account);
  const [page, setPage] = useState(0);
  const statement = form.statement;
  const last = (page + 1) * 10 >= form.rows.length;
  return <Card><Title>Optional statement import</Title>
    {!statement && !form.loading && <>
      <Body>For {account.label} · {account.currency}. Review on this device or log entries manually. PDF extraction is pending.</Body>
      <Notice>Use date and amount columns. Enter YYYY-MM-DD dates and signed decimals. Debits are negative. Include merchant or description for business matching.</Notice>
      <Button label="Choose CSV up to 1 MB" onPress={() => { setPage(0); void form.pickFile(); }} secondary />
      <Field label="Or paste CSV on this device" value={form.raw} onChangeText={form.setRaw} multiline autoCapitalize="none" autoCorrect={false} />
      <Button label="Prepare local review" onPress={() => { setPage(0); form.parse(); }} disabled={!form.raw} secondary />
      {!!form.raw && <Button label="Clear pasted text" secondary onPress={form.clear} />}
    </>}
    {form.loading && <Body>Reading locally…</Body>}
    {form.result && <Notice>{form.result}</Notice>}
    {statement && !form.busy && <>
      <Title>Review before sending</Title>
      <Body>{account.label} · {account.currency} · {form.rows.length} transactions. Only reviewed details and the internal account ID are sent.</Body>
      <Row label={statement.periodSource === 'statement' ? 'Statement period' : 'Activity dates'} value={statement.from + ' – ' + statement.to} />
      {(['openingBalance','closingBalance','interestCharges','minimumPayment'] as const).map((field,i) =>
        statement[field] !== undefined && <Row key={field} label={['Opening balance','Closing balance','Interest charges','Minimum payment'][i]}
          value={money(statement[field],account.currency)} />)}
      <Body>Confirm each purpose, especially transfers, repayments, borrowing and refunds. Omit uncertain merchants.</Body>
      {form.rows.slice(page * 10, page * 10 + 10).map((row, index) => <Card key={page * 10 + index}>
        <Row label={row.date} value={money(row.amount, row.currency)} />
        <Body>{row.amount < 0 ? 'Debit' : 'Credit'} · Occurrence {row.occurrence}</Body>
        <MerchantReview name={row.merchant} change={value=>form.change(page*10+index,'merchant',value)} />
        <Choices label="Economic purpose" value={row.kind} values={TransactionKind.options} onChange={value => form.change(page * 10 + index, 'kind', value)} />
        <Choices label="Category" value={row.category} values={Category.options} onChange={value => form.change(page * 10 + index, 'category', value)} />
      </Card>)}
      <Body>Page {page + 1} of {Math.ceil(form.rows.length / 10)}</Body>
      {page > 0 && <Button secondary label="Previous rows" onPress={() => setPage(page - 1)} />}
      {!last && <Button secondary label="Next rows" onPress={() => setPage(page + 1)} />}
      {last && <>
        <Choices label="I reviewed all transactions, merchants and statement details" values={['not yet', 'reviewed']} value={form.reviewed ? 'reviewed' : 'not yet'} onChange={value => form.setReviewed(value === 'reviewed')} />
        <Button label="Approve and send reviewed data" disabled={!form.reviewed} onPress={form.submit} />
      </>}
      <Button label="Discard local import" secondary onPress={form.clear} />
    </>}
    {form.busy && <Body>Saving approved entries…</Body>}
    {form.error && <Notice error>{form.error}</Notice>}
  </Card>;
}
