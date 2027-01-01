import React,{useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {AccountInput,Currency,ImportResult,type Analysis} from '@fin/api-contracts';
import {saveVerifiedDocument} from '@fin/api-client';
import {overlapsPeriod} from '@fin/statement-parser';
import {Body,Button,Card,Choices,Field,Notice,Title} from '@fin/design-system';
import {useDashboard,useOverview} from '../../shared/api';
import {safeError} from '../../shared/format';
import type {Item} from './batch';
import {EntryCard} from './EntryCard';
import {initialReview,reviewed,figures} from './review';

type Props={item:Item;result:Analysis;others:Analysis[];suggested?:string;finish:(note:string,id?:string)=>void;back:()=>void};
export function CheckDocument({item,result,others,finish,back,suggested}:Props){
  const query=useOverview(),dashboard=useDashboard(),client=useQueryClient();
  const [initial]=useState(()=>initialReview(result,item,others));
  const [doc,set]=useState(result.extraction);
  const [entries,update]=useState(initial.entries);
  const [values,adjust]=useState(initial.amounts);
  const [selected,choose]=useState<string|undefined>(suggested);
  const [screen,go]=useState(0);
  const [saving,busy]=useState(false);
  const [error,warn]=useState('');
  const accountId=selected==='new'?null:selected;
  const last=(screen+1)*4>=entries.length;
  const overlap=dashboard.data?.imports.some(r=>r.accountId===accountId&&doc.from&&doc.to&&
    overlapsPeriod(r.statement,{from:doc.from,to:doc.to}));
  async function save(){
    if(saving||accountId===undefined)return;
    warn('');
    let data;
    try{data=reviewed(result.id,accountId,doc,entries,values);}
    catch(e){
      const text=e instanceof Error&&e.name==='Error'?e.message:'Check dates, amounts and descriptions.';
      const row=text.match(/row (\d+)/i);
      if(row)go(Math.floor((Number(row[1])-1)/4));
      warn(text);return;
    }
    busy(true);
    try{
      const saved=ImportResult.parse(await saveVerifiedDocument(data));
      await client.invalidateQueries();
      finish(saved.added+' added · '+saved.duplicates+' duplicates · '+saved.reconciled+' matched',saved.added||saved.reconciled?accountId??result.id:undefined);
    }catch(e){warn(safeError(e));}
    finally{busy(false);}
  }
  if(saving)return <Body>Saving verified records…</Body>;
  return <>
    <Title>Document {item.alias} · {entries.length} entries</Title>
    <Body>Check AI suggestions against the source. Only keep business details. Verified names and descriptions will be encrypted with your records.</Body>
    {!!doc.observations.length&&<Notice>Possible patterns to check · {doc.observations.join(', ')}</Notice>}
    {!screen&&<Card>
      <Choices label="Account type" values={AccountInput.shape.label.options} value={doc.accountType??''}
        onChange={v=>{set({...doc,accountType:AccountInput.shape.label.parse(v)});choose(undefined);}}/>
      <Choices label="Currency" values={Currency.options} value={doc.currency??''}
        onChange={v=>{set({...doc,currency:Currency.parse(v)});choose(undefined);}}/>
      {query.data?.accounts.map((a,i)=>a.label===doc.accountType&&a.currency===doc.currency&&
        <Button key={a.id} secondary={selected!==a.id} label={'Use '+a.label+' '+(i+1)+' · '+a.asOf} onPress={()=>choose(a.id)}/>)}
      <Button disabled={!query.data||!doc.accountType||!doc.currency} secondary={selected!=='new'}
        label="Create a new account when I save" onPress={()=>choose('new')}/>
      {overlap&&<Notice>This period overlaps existing records. Only matching repeats can be skipped safely.</Notice>}
      {(['from','to','paymentDue'] as const).map((key,i)=><Field key={key} label={['From','To','Payment due (optional)'][i]+' · YYYY-MM-DD'}
        value={doc[key]??''} onChangeText={v=>set({...doc,[key]:v||null})}/>)}
      <Body>Use negative balances for debt. Both balances are required. Leave other unprinted figures blank.</Body>
      {figures.map((key,i)=><Field key={key} label={['Opening balance','Closing balance','Total debits','Total credits','Debt owed','Minimum payment','Interest charges'][i]}
        value={values[key]} onChangeText={v=>adjust({...values,[key]:v})}/>)}
      {!values.openingBalance&&!values.closingBalance&&<Notice>Enter both printed balances.</Notice>}
    </Card>}
    {entries.slice(screen*4,screen*4+4).map((row,j)=>{
      const i=screen*4+j;
      return <EntryCard key={i} row={row} i={i} source={item.pages[row.page-1]?.[row.line-1]??'Check the original on your Mac'}
        change={r=>update(old=>old.map((entry,k)=>i===k?r:entry))}/>;
    })}
    {!!error&&<Notice error>{error}</Notice>}
    {!screen&&query.isError&&<Button secondary label="Retry accounts" onPress={()=>void query.refetch()}/>}
    {screen>0&&<Button secondary label="Previous" onPress={()=>go(screen-1)}/>}
    {last?<Button label={selected?'Approve and save verified records':'Choose an account first'}
      onPress={()=>selected?save():go(0)}/>:<Button label="Next entries" onPress={()=>go(screen+1)}/>}
    <Button secondary label="Back without saving edits" onPress={back}/>
  </>;
}
