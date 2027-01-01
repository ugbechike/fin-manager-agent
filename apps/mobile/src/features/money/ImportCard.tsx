import React, { useState } from 'react';
import { AccountType, Category, Merchant, TransactionKind } from '@fin/api-contracts';
import { Body, Button, Card, Choices, Field, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import type { StatementDraft } from '@fin/statement-parser';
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

export function ImportCard({account,initial,done,discard}:{account:AccountType;initial:StatementDraft;done:(summary:string)=>void;discard:()=>void}) {
  const form = useImport(account,initial,done);
  const [page, setPage] = useState(0);
  const [editing,edit]=useState<number>();
  const statement = form.statement;
  const last = (page + 1) * 3 >= form.rows.length;
  return <Card>
    {statement && !form.busy && <>
      <Title>Check your activity</Title>
      <Body>{account.label} · {account.currency} · {form.rows.length} transactions. Only approved details are sent.</Body>
      <Row label={statement.periodSource === 'statement' ? 'Statement period' : 'Activity dates'} value={statement.from + ' – ' + statement.to} />
      {(['openingBalance','closingBalance','interestCharges','minimumPayment'] as const).map((field,i) =>
        statement[field] !== undefined && <Row key={field} label={['Opening balance','Closing balance','Interest charges','Minimum payment'][i]}
          value={money(statement[field],account.currency)} />)}
      <Body>Check transfers, refunds and repayments.</Body>
      {form.rows.slice(page * 3, page * 3 + 3).map((row, index) => <Card key={page * 3 + index}>
        <Row label={row.date} value={money(row.amount, row.currency)} />
        <Body>{row.merchant??'Unknown merchant'} · {row.amount<0?'Debit':'Credit'}{row.occurrence>1?' · Repeat '+row.occurrence:''}</Body>
        <Button secondary label={editing===page*3+index?'Done editing':row.kind+' · '+row.category+'  /  Edit'}
          onPress={()=>edit(editing===page*3+index?undefined:page*3+index)}/>
        {editing===page*3+index&&<>
        <MerchantReview name={row.merchant} change={value=>form.change(page*3+index,'merchant',value)} />
        <Choices label="Economic purpose" value={row.kind} values={TransactionKind.options} onChange={value => form.change(page * 3 + index, 'kind', value)} />
        <Choices label="Category" value={row.category} values={Category.options} onChange={value => form.change(page * 3 + index, 'category', value)} />
        </>}
      </Card>)}
      <Body>Page {page + 1} of {Math.ceil(form.rows.length / 3)}</Body>
      {page > 0 && <Button secondary label="Previous rows" onPress={() => setPage(page - 1)} />}
      {!last && <Button secondary label="Next rows" onPress={() => setPage(page + 1)} />}
      {last && <>
        <Choices label="I reviewed all transactions, merchants and statement details" values={['not yet', 'reviewed']} value={form.reviewed ? 'reviewed' : 'not yet'} onChange={value => form.setReviewed(value === 'reviewed')} />
        <Button label="Approve and send reviewed data" disabled={!form.reviewed} onPress={form.submit} />
      </>}
      <Button label="Discard local import" secondary onPress={discard} />
    </>}
    {form.busy && <Body>Saving approved entries…</Body>}
    {form.error && <Notice error>{form.error}</Notice>}
  </Card>;
}
