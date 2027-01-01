import React,{useState} from 'react';
import {Category,TransactionKind} from '@fin/api-contracts';
import {Body,Button,Card,Choices,Field,Notice,Title} from '@fin/design-system';
import type {Entry} from './review';

export function EntryCard({row,i,source,change}:{row:Entry;i:number;source:string;change:(row:Entry)=>void}){
  const [open,edit]=useState(!row.confirmed);
  function set(values:Partial<Entry>){change({...row,...values,confirmed:false});}
  if(row.excluded)return <Card><Body>Excluded line · {source}</Body>
    <Button secondary label="Restore entry" onPress={()=>set({excluded:false})}/></Card>;
  return <Card>
    <Title>{i+1}. {row.merchant||'No merchant'} · {row.amount||'Check amount'}</Title>
    <Body>{row.date||'Check date'} · {row.kind||'Check purpose'} · {row.category||'Check category'}</Body>
    {!!row.description&&<Body>{row.description}</Body>}
    {!!row.flags.length&&<Notice>Check {row.flags.join(', ')} · Page {row.page}</Notice>}
    {open&&<>
      <Body>Page {row.page}, line {row.line} · {source}</Body>
      {(row.flags.includes('missing')||row.flags.includes('possible duplicate')||row.flags.includes('duplicate'))&&
        <Button secondary label="Exclude duplicate or non-transaction line" onPress={()=>set({excluded:true})}/>}
      <Field label="Date (YYYY-MM-DD)" value={row.date} onChangeText={date=>set({date})}/>
      <Field label="Amount (negative for debit)" value={row.amount} onChangeText={amount=>set({amount})}/>
      <Field label="Business only" value={row.merchant??''} maxLength={96} autoCorrect={false} onChangeText={s=>set({merchant:s||null})}/>
      <Field label="Short description without private details" maxLength={120} autoCorrect={false}
        value={row.description??''} onChangeText={s=>set({description:s||null})}/>
      <Choices label="Purpose" values={TransactionKind.options} value={row.kind??''}
        onChange={v=>set({kind:TransactionKind.parse(v)})}/>
      <Choices label="Category" values={Category.options} value={row.category??''} onChange={v=>set({category:Category.parse(v)})}/>
    </>}
    <Button secondary label={open?'Confirm row':'Check source or edit'} onPress={()=>{
      if(open)change({...row,confirmed:true});edit(!open);
    }}/>
  </Card>;
}
