import React,{useState} from 'react';
import {ActivityIndicator} from 'react-native';
import {Day,Account,AccountInput,AccountType,Currency} from '@fin/api-contracts';
import {Body,Button,Card,Choices,Field,Heading,Notice,Page,Title} from '@fin/design-system';
import {validateStatement} from '@fin/statement-parser';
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
  return <Card><Title>Which account is this?</Title>
    <Body>{from} – {to} · {draft.transactions.length} entries</Body>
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
export function ImportFlow({close,done}:{close:()=>void;done:()=>void}){
  const query=useOverview();
  const [queue,setQueue]=useState<Selection[]>([]);
  const [failures,setFailures]=useState<Selection[]>([]);
  const [retry,setRetry]=useState<number>();
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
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
  function closeRetry(){
    setRetry(undefined);setFrom('');setTo('');setError('');
  }
  async function retryWithDates(index:number){
    if(!Day.safeParse(from).success||!Day.safeParse(to).success||from>to){
      setError('Enter the printed start and end dates as YYYY-MM-DD.');return;
    }
    setError('');setProgress('Select the same PDF in Files…');
    try{
      const [file]=await pickStatements(query.data?.currency??'CAD',()=>setProgress('Checking dates and balances…'),{from,to});
      if(!file)return;
      if(!file.preview){setError(file.error??'Could not read this PDF.');return;}
      setQueue(old=>[...old,{...file,index}].sort((a,b)=>a.index-b.index));
      setFailures(old=>old.filter(item=>item.index!==index));
      closeRetry();
    }catch{setError('Select one PDF and try again.');}
    finally{setProgress('');}
  }
  if(retry!==undefined)return <Page>
    <Heading eyebrow={'File '+(retry+1)} title="Check the statement period"/>
    <Body>Enter the dates printed on the statement, then select that PDF again. Still deleted the temporary copy.</Body>
    <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom}/>
    <Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo}/>
    {!!error&&<Notice error>{error}</Notice>}
    {!!progress&&<Body>{progress}</Body>}
    <Button label="Select the same PDF" busy={!!progress} onPress={()=>retryWithDates(retry)}/>
    <Button secondary label="Back" disabled={!!progress} onPress={closeRetry}/>
  </Page>;
  if(summary)return <Page>
    <Heading eyebrow="Private import" title={queue.length+' of '+(queue.length+failures.length)+' ready to review'}/>
    <Body>No entries from this batch have been saved. File numbers follow the order returned by Files.</Body>
    {!!queue.length&&<Button label="Review ready statements" onPress={()=>setSummary(false)}/>}
    {!!failures.length&&<Title>Couldn’t read {failures.length} {failures.length===1?'statement':'statements'}</Title>}
    {failures.map(f=><React.Fragment key={f.index}>
      <Notice error>File {f.index+1} · {f.error}</Notice>
      {f.missingPeriod&&<Button secondary label={'Enter dates for file '+(f.index+1)} onPress={()=>setRetry(f.index)}/>}
    </React.Fragment>)}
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
      <Body>Choose up to ten CSV or text PDF statements. Files stay here. Only approved details are sent.</Body>
      {query.isError?<Button label="Retry loading accounts" onPress={()=>void query.refetch()}/>:
        <Button label="Choose files" onPress={pick} disabled={!query.data}/>}
      {error&&<Notice error>{error}</Notice>}
      <Button label="Back" secondary onPress={close}/>
    </>}
    {current?.preview&&(account?<ImportCard initial={current.preview.draft} account={account} done={advance} discard={()=>advance('Skipped')}/>:
      <ConfirmAccount preview={current.preview} accounts={query.data?.accounts??[]} next={setAccount}/>)}
    {current&&!account&&<Button label="Skip this file" secondary onPress={()=>advance('Skipped')}/>}
    {current&&<Button label="Discard remaining files" secondary onPress={()=>{setQueue([]);setAccount(undefined);}}/>}
  </Page>;
}
