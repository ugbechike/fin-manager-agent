import React, { useState } from 'react';
import { AccountType, Category, TransactionKind } from '@fin/api-contracts';
import { Body, Button, Card, Choices, Field, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import { useImport } from './useImport';
export function ImportCard({ account }: { account: AccountType }) {
  const form = useImport(account);
  const [page, setPage] = useState(0);
  return <Card><Title>Import with care</Title><Body>For {account.label} · {account.currency}. Your CSV is read on this device. Names, account numbers, references, and descriptions are discarded before sending.</Body>
    <Notice>Required CSV headers: date,amount,kind,category,currency. Dates use YYYY-MM-DD. Amounts are signed decimals. Review transfers, repayments, borrowing, and refunds carefully.</Notice>
    <Body>Use an account export with matching columns or prepare a CSV locally. PDFs are not supported.</Body>
    <Button label="Choose CSV on this device" onPress={() => { setPage(0); void form.pickFile(); }} secondary busy={form.loading} />
    <Field label="Or paste CSV here (stays on this device)" value={form.raw} onChangeText={form.setRaw} multiline autoCapitalize="none" autoCorrect={false} />
    <Button label="Prepare local review" onPress={() => { setPage(0); form.parse(form.raw); }} disabled={!form.raw} secondary />
    {form.error && <Notice error>{form.error}</Notice>}{form.result && <Notice>{form.result}</Notice>}
    {form.rows.length > 0 && <><Title>Review before sending</Title><Body>{form.rows.length} normalized transactions. Only the fields below and your selected account ID leave this device.</Body>
      {form.rows.slice(page * 10, page * 10 + 10).map((row, index) => <Card key={`${page}-${index}`}>
        <Row label={row.date} value={money(row.amount, row.currency)} /><Body>Occurrence {row.occurrence}</Body>
        <Choices label="Economic purpose" value={row.kind} values={TransactionKind.options} onChange={value => form.change(page * 10 + index, 'kind', value)} />
        <Choices label="Category" value={row.category} values={Category.options} onChange={value => form.change(page * 10 + index, 'category', value)} />
      </Card>)}
      <Body>Page {page + 1} of {Math.ceil(form.rows.length / 10)}</Body>
      {page > 0 && <Button secondary label="Previous rows" onPress={() => setPage(page - 1)} />}
      {(page + 1) * 10 < form.rows.length && <Button secondary label="Next rows" onPress={() => setPage(page + 1)} />}
      <Choices label="I reviewed the full import, amounts, categories and economic purposes" values={['not yet', 'reviewed']} value={form.reviewed ? 'reviewed' : 'not yet'} onChange={value => form.setReviewed(value === 'reviewed')} />
      <Button label="Approve & send normalized transactions" disabled={!form.reviewed} busy={form.busy} onPress={form.submit} />
      <Button label="Discard local import" secondary disabled={form.busy} onPress={form.clear} />
    </>}
  </Card>;
}
