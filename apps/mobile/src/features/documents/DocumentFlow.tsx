import React,{useState} from 'react';
import {requireOptionalNativeModule} from 'expo';
import {Body,Button,Card,Heading,Notice,Page,Title} from '@fin/design-system';
import type {Transfer} from '@fin/api-contracts';
import {CheckDocument} from './CheckDocument';
import {readExport,forReview,type Reader} from './transfer';
import {useDashboard} from '../../shared/api';

export function DocumentFlow({close,done}:{close:()=>void;done:()=>void}){
  const [batch,set]=useState<Transfer>();
  const [selected,select]=useState<number>();
  const [error,warn]=useState('');
  const [busy,run]=useState(false);
  const [saved,record]=useState<Record<string,string>>({});
  const [accounts,link]=useState<Record<number,string>>({});
  const dashboard=useDashboard();
  async function pick(){
    if(busy)return;
    run(true);warn('');
    try{
      const reader=requireOptionalNativeModule<Reader>('StillPDF');
      if(!reader?.chooseExport)throw Error();
      set(await readExport(reader));
    }catch{warn('Couldn’t open this export. Check the password and choose an intact Still v1 JSON file.');}
    finally{run(false);}
  }
  if(!batch)return <Page>
    <Heading eyebrow="Private import" title="Open your Mac export"/>
    <Body>Choose the encrypted JSON in Files. Still unlocks it here. Only statements you approve will be saved.</Body>
    {!!error&&<Notice error>{error}</Notice>}
    <Button label="Choose encrypted file" busy={busy} onPress={pick}/>
    <Button secondary label="Back" disabled={busy} onPress={close}/>
  </Page>;
  const results=forReview(batch);
  if(selected!==undefined){
    const result=results[selected],s=batch.statements[selected];
    const group=new Set(batch.statements.filter(t=>t.account===s.account).map(t=>t.id));
    const previous=dashboard.data?.imports.find(t=>t.statement.sourceImportId&&group.has(t.statement.sourceImportId));
    const item={alias:result.alias,id:s.id,format:'json',pages:[],counts:{},reviewed:false,attempts:0,status:'Review'};
    return <Page key={s.id}>
      <CheckDocument item={item} result={result} others={results} suggested={accounts[s.account]??previous?.accountId}
        back={()=>select(undefined)} finish={(note,id)=>{
          record({...saved,[s.id]:note});
          if(id)link({...accounts,[s.account]:id});
          select(undefined);
        }}/>
    </Page>;
  }
  return <Page>
    <Heading eyebrow="Private import" title={results.length+' statements · '+batch.accounts.length+' account groups'}/>
    <Body>Check each statement against the original on your Mac. Choose the matching Still account for each group.</Body>
    {batch.statements.map(({id,account,facts,flags,reconciliation:r},i)=>{
      const prior=dashboard.data?.imports.find(t=>t.statement.sourceImportId===id);
      return <Card key={id}>
        <Title>{i+1}. Group {account} · {facts.accountType??'Check type'} · {facts.currency??'Check currency'}</Title>
        <Body>{facts.from??'?'} – {facts.to??'?'} · {facts.rows.length} entries</Body>
        <Body>Balance check · {r.status}{r.difference?' · difference '+(r.difference/100).toFixed(2):''}</Body>
        {!!flags.length&&<Notice>Extraction warnings · {flags.join(', ')}</Notice>}
        {saved[id]||prior?<Body>{saved[id]||'Already imported'}</Body>:
          <Button label="Review statement" onPress={()=>select(i)}/>}
      </Card>;
    })}
    <Body>Closing discards unsaved edits. Your encrypted file stays in Files.</Body>
    <Button label="Done" onPress={Object.keys(saved).length?done:close}/>
  </Page>;
}
