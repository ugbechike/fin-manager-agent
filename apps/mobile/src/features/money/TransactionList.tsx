import React,{useState} from 'react';
import {useInfiniteQuery} from '@tanstack/react-query';
import {apiFetch} from '@fin/api-client';
import {TransactionPage} from '@fin/api-contracts';
import {Body,Button,Card,Choices,Field,Row,Title} from '@fin/design-system';
import {money} from '../../shared/format';
import {LoadState} from '../../shared/LoadState';
import {useMerchantBook} from './useMerchantBook';
export function TransactionList(){
  const names=useMerchantBook();
  const [term,search]=useState(''),[filter,choose]=useState('All');
  const query=useInfiniteQuery({queryKey:['transactions'],initialPageParam:0,
    queryFn:async({pageParam})=>TransactionPage.parse(await apiFetch({url:'/transactions',params:{offset:pageParam,limit:50}})),
    getNextPageParam:last=>last.offset+last.items.length<last.total?last.offset+last.items.length:undefined});
  const results=query.data?.pages.flatMap(page=>page.items).filter(t=>
    (filter==='All'||(filter==='Debit'?t.amount<0:t.amount>0))&&
    [t.evidence?.merchantName??names.display(t.merchant),t.date,t.kind,t.category,money(t.amount,t.currency)].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
  return <Card><Title>Transactions</Title>
    <Field label="Search loaded activity" placeholder="Business, date or category" value={term} onChangeText={search}/>
    <Choices label="Direction" values={['All','Debit','Credit']} value={filter} onChange={choose}/>
    <LoadState loading={query.isPending} error={query.isError} retry={()=>query.refetch()}/>
    {!results?.length&&<Body>No matching entries loaded.</Body>}
    {results?.map(t=><React.Fragment key={t.id}>
      <Row label={t.evidence?.merchantName??names.display(t.merchant)??t.category} value={money(t.amount,t.currency)}/>
      <Body>{t.date} · {t.kind} · {t.category}{t.reconciled?' · matched':''}</Body>
    </React.Fragment>)}
    {query.hasNextPage&&<Button secondary label="Load older entries" busy={query.isFetchingNextPage} onPress={()=>void query.fetchNextPage()}/>}
  </Card>;
}
