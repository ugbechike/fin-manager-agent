import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@fin/api-client';
import { TransactionPage } from '@fin/api-contracts';
import { Body, Button, Card, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import { LoadState } from '../../shared/LoadState';
export function TransactionList() {
  const [offset, setOffset] = useState(0);
  const query = useQuery({ queryKey: ['transactions', offset], queryFn: async () =>
    TransactionPage.parse(await apiFetch({ url: `/transactions?offset=${offset}&limit=20`, method: 'GET' })) });
  return <Card><Title>Your transaction history</Title><LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {query.data?.items.length === 0 && <Body>Your history will appear here after your first import or manual entry.</Body>}
    {query.data?.items.map(item => <React.Fragment key={item.id}><Row label={`${item.date} · ${item.category}`} value={money(item.amount, item.currency)} />
      <Body>{item.merchant && item.merchant + ' · '}{item.kind} · {item.source}{item.reconciled ? ' · reconciled' : ''}</Body></React.Fragment>)}
    {offset > 0 && <Button secondary label="Newer transactions" onPress={() => setOffset(offset - 20)} />}
    {query.data && offset + 20 < query.data.total && <Button secondary label="Older transactions" onPress={() => setOffset(offset + 20)} />}
  </Card>;
}
