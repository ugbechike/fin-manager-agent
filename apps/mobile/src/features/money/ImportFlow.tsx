import React,{useState} from 'react';
import {ActivityIndicator} from 'react-native';
import {Account,AccountInput,AccountType,Currency} from '@fin/api-contracts';
import {Body,Button,Card,Choices,Field,Heading,Notice,Page,Title} from '@fin/design-system';
import {validateStatement} from '@fin/statement-parser';
import {useAction,useOverview} from '../../shared/api';
import {minorUnits,money} from '../../shared/format';
import {pickStatements,Preview,Selection} from './readCsv';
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
  const [account,setAccount]=useState<AccountType>();
  const [progress,setProgress]=useState('');
  const [results,setResults]=useState<string[]>([]);
  const [error,setError]=useState('');
  const current=queue[0];
  async function pick(){
    setError('');setProgress('Choosing documents…');
    try{
      const batch=await pickStatements(query.data?.currency??'CAD',(i,total)=>setProgress(`Reading ${i} of ${total} locally…`));
      setQueue(batch);
    }catch{setError('Select up to ten local statements and try again.');}
    finally{setProgress('');}
  }
  function advance(note:string){
    setResults(old=>[...old,'File '+(current.index+1)+' · '+note]);
    setAccount(undefined);setQueue(old=>old.slice(1));
  }
  return <Page key={String(current?.index)+account?.id}>
    <Heading eyebrow={current?`File ${current.index+1} · ${queue.length} left`:'Private import'} title={current?'Review statement':'Add statements'}/>
    {!!progress&&<><ActivityIndicator/><Body>{progress}</Body></>}
    {!current&&!progress&&<>
      {!results.length&&<Landscape/>}
      {results.map((text,i)=><Notice key={i}>{text}</Notice>)}
      {!!results.length&&<Button label="Continue to manager" onPress={done}/>}
      <Body>Choose up to ten CSV or text PDF statements. Files stay here. Only approved details are sent.</Body>
      {query.isError?<Button label="Retry loading accounts" onPress={()=>void query.refetch()}/>:
        <Button label="Choose files" onPress={pick} disabled={!query.data}/>}
      {error&&<Notice error>{error}</Notice>}
      <Button label="Back" secondary onPress={close}/>
    </>}
    {current?.error&&<Notice error>{current.error}</Notice>}
    {current?.preview&&(account?<ImportCard initial={current.preview.draft} account={account} done={advance} discard={()=>advance('Skipped')}/>:
      <ConfirmAccount preview={current.preview} accounts={query.data?.accounts??[]} next={setAccount}/>)}
    {current&&!account&&<Button label="Skip this file" secondary onPress={()=>advance('Skipped')}/>}
    {current&&<Button label="Discard remaining files" secondary onPress={()=>{setQueue([]);setAccount(undefined);}}/>}
  </Page>;
}
