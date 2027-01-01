import React, { useState } from 'react';
import { AccountType, Category, TransactionKind } from '@fin/api-contracts';
import { Body, Button, Card, Choices, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import type { StatementDraft } from '@fin/statement-parser';
import {useMerchantBook} from './useMerchantBook';
import { useImport } from './useImport';

import {displayMerchant,MerchantReview} from './MerchantReview';

type Props={hints:string[][];account:AccountType;initial:StatementDraft;done:(summary:string)=>void;discard:()=>void};
export function ImportCard(props:Props){
  const names=useMerchantBook();
  if(names.loading)return <Body>Reading private business names…</Body>;
  if(names.error)return <Button label="Retry reading private names" onPress={()=>void names.retry()}/>;
  return <Ready {...props} names={names}/>;
}
function Ready({account,initial,hints,done,discard,names}:Props&{names:ReturnType<typeof useMerchantBook>}){
  const [words,setWords]=useState(hints);
  const form = useImport(account,initial,done,names,hints);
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
      <Body>{names.enabled?'Edit any name to remove personal details. Approved names stay on this device. Only random business IDs are sent.':'Merchant names are preview only on web.'}</Body>
      {form.rows.slice(page * 3, page * 3 + 3).map((row, index) => <Card key={page * 3 + index}>
        <Row label={row.date} value={money(row.amount, row.currency)} />
        <Body>{displayMerchant(words[page*3+index])} · {row.amount<0?'Debit':'Credit'}{row.occurrence>1?' · Repeat '+row.occurrence:''}</Body>
        <Button secondary label={editing===page*3+index?'Done editing':row.kind+' · '+row.category+'  /  Edit'}
          onPress={()=>edit(editing===page*3+index?undefined:page*3+index)}/>
        {editing===page*3+index&&<>
        <MerchantReview words={words[page*3+index]} change={remaining=>{
          const i=page*3+index;
          if(form.change(i,'merchant',form.identify(remaining)))setWords(old=>old.map((w,n)=>n===i?remaining:w));
        }}/>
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
