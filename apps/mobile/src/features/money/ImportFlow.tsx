import React,{useState} from 'react';
import {DocumentFlow} from '../documents/DocumentFlow';
import {ActivityIndicator,Platform} from 'react-native';
import {TableReview} from './TableReview';
import {Account,AccountInput,AccountType,Currency} from '@fin/api-contracts';
import {Body,Button,Card,Choices,Field,Heading,Notice,Page,Row,Title} from '@fin/design-system';
import {displayMerchant} from './MerchantReview';
import {localWords,validateStatement} from '@fin/statement-parser';
import {useAction,useOverview} from '../../shared/api';
import {minorUnits,money} from '../../shared/format';
import {groupBatch,pickStatements,Preview,Selection} from './readCsv';
import {ImportCard} from './ImportCard';
import {Landscape} from '../../shared/visual';

function ConfirmAccount({preview,accounts,next}:{preview:Preview;accounts:AccountType[];next:(account:AccountType)=>void}){
  const {label,currency,draft,explicitCurrency}=preview;
  const {closingBalance,to,from}=draft.statement;
  const [kind,setKind]=useState<string>(label??'');
  const [code,setCode]=useState<string>(currency);
  const [balance,setBalance]=useState(closingBalance===undefined?'':(closingBalance/100).toFixed(2));
  const [error,setError]=useState('');
  const action=useAction();
  const [page,go]=useState(0);
  async function create(){
    try{
      validateStatement(draft.transactions,draft.statement);
    }catch{setError('Balances do not match these transactions. Check the export and choose the file again.');return;}
    try{
      const data=AccountInput.parse({label:kind,currency:code,balance:minorUnits(balance),asOf:to});
      const result=await action.mutateAsync({url:'/accounts',data,response:Account});
      next(Account.parse(result));
    }catch{setError('Check the account type, currency and cleared balance. Enter debts as negative amounts.');}
  }
  return <Card><Title>Extracted activity</Title>
    <Body>{from} – {to} · {draft.transactions.length} entries</Body>
    {draft.transactions.slice(page*5,page*5+5).map((r,n)=>
      <Row key={page*5+n} label={r.date+' · '+displayMerchant(preview[localWords][page*5+n])} value={money(r.amount,code)}/>)}
    {page>0&&<Button secondary label="Previous entries" onPress={()=>go(page-1)}/>}
    {(page+1)*5<draft.transactions.length&&<Button secondary label="More entries" onPress={()=>go(page+1)}/>}
    <Title>Which account is this?</Title>
    {accounts.map((a,i)=>a.currency===code&&<Button key={a.id} secondary disabled={action.isPending}
      label={`Use ${a.label} ${i+1} · ${money(a.balance,a.currency)}`} onPress={()=>next(a)}/>)}
    <Choices label={label?'Confirm the suggested type':'New account type'} values={AccountInput.shape.label.options} value={kind} onChange={setKind}/>
    {explicitCurrency?<Body>{currency}</Body>:<Choices label="Currency" values={Currency.options} value={code} onChange={setCode}/>}
    <Field label={'Balance on '+to+' (negative for debt)'} value={balance} onChangeText={setBalance}/>
    <Body>This saves the account only. Review transactions next.</Body>
    {error&&<Notice error>{error}</Notice>}
    <Button label="Confirm new account" busy={action.isPending} disabled={!balance||!kind} onPress={create}/>
  </Card>;
}
export function ImportFlow({close,done,share}:{close:()=>void;done:()=>void;share:boolean}){
  const [assisted,start]=useState(false);
  const query=useOverview();
  const [queue,setQueue]=useState<Selection[]>([]);
  const [failures,setFailures]=useState<Selection[]>([]);
  const [summary,setSummary]=useState(false);
  const [account,setAccount]=useState<AccountType>();
  const [progress,setProgress]=useState('');
  const [results,setResults]=useState<string[]>([]);
  const [error,setError]=useState('');
  const current=queue[0];
  async function pick(){
    setError('');setProgress('Choosing documents…');
    try{
      const batch=await pickStatements(query.data?.currency??'CAD',(i,total)=>setProgress(`Reading ${i} of ${total} locally…`));
      if(batch.length){
        const grouped=groupBatch(batch);
        setFailures(grouped.failures);
        setQueue(grouped.ready);
        setSummary(grouped.failures.length>0);
      }
    }catch{setError('Select up to ten local statements and try again.');}
    finally{setProgress('');}
  }
  function advance(note:string){
    setResults(old=>[...old,'File '+(current.index+1)+' · '+note]);
    setAccount(undefined);setQueue(old=>old.slice(1));
  }
  if(assisted)return <DocumentFlow close={()=>start(false)} done={done} share={share}/>;
  if(summary)return <Page>
    <Heading eyebrow="Private import" title={queue.length+' of '+(queue.length+failures.length)+' ready to review'}/>
    <Body>No entries from this batch have been saved. File numbers follow the order returned by Files.</Body>
    {!!queue.length&&<Button label="Review ready statements" onPress={()=>setSummary(false)}/>}
    {!!failures.length&&<Title>Couldn’t read {failures.length} {failures.length===1?'statement':'statements'}</Title>}
    {failures.map(f=><Notice key={f.index} error>File {f.index+1} · {f.error}</Notice>)}
    <Button label={queue.length?'Discard batch':'Back to file selection'} secondary onPress={()=>{
      setQueue([]);setFailures([]);setSummary(false);
    }}/>
  </Page>;
  return <Page key={String(current?.index)+account?.id}>
    <Heading eyebrow={current?`File ${current.index+1} · ${queue.length} left`:'Private import'} title={current?'Review statement':'Add statements'}/>
    {!!progress&&<><ActivityIndicator/><Body>{progress}</Body></>}
    {!current&&!progress&&<>
      {!results.length&&<Landscape/>}
      {failures.map(f=><Notice key={f.index} error>File {f.index+1} · {f.error}</Notice>)}
      {results.map((text,i)=><Notice key={i}>{text}</Notice>)}
      {!!results.length&&<Button label="Continue to manager" onPress={done}/>}
      {!results.length&&Platform.OS==='ios'&&<Button label="Review and analyse with AI" onPress={()=>start(true)}/>}
      <Body>Or use local import for up to ten CSV or text PDF statements without AI.</Body>
      {query.isError?<Button label="Retry loading accounts" onPress={()=>void query.refetch()}/>:
        <Button label="Import without AI" secondary onPress={pick} disabled={!query.data}/>}
      {error&&<Notice error>{error}</Notice>}
      <Button label="Back" secondary onPress={close}/>
    </>}
    {queue.length>1&&!account&&!current.table&&<Button label="Review another file" secondary
      onPress={()=>setQueue(old=>[...old.slice(1),old[0]])}/>}
    {current?.table&&<TableReview key={current.index} initial={current.table}
      browse={queue.length>1?table=>setQueue(old=>[...old.slice(1),{...current,table}]):undefined}
      next={preview=>setQueue(old=>[{index:current.index,preview},...old.slice(1)])}/>}
    {current?.preview&&(account?<ImportCard hints={current.preview[localWords]} initial={current.preview.draft} account={account} done={advance} discard={()=>advance('Skipped')}/>:
      <ConfirmAccount preview={current.preview} accounts={query.data?.accounts??[]} next={setAccount}/>)}
    {current&&!account&&<Button label="Skip this file" secondary onPress={()=>advance('Skipped')}/>}
    {current&&<Button label="Discard remaining files" secondary onPress={()=>{setQueue([]);setAccount(undefined);}}/>}
  </Page>;
}
