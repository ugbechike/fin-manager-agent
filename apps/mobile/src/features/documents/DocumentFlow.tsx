import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator} from 'react-native';
import {requireOptionalNativeModule,uuid} from 'expo';
import {analyseDocument,askManager} from '@fin/api-client';
import {useQueryClient} from '@tanstack/react-query';
import {Body,Button,Card,Heading,Notice,Page,Title} from '@fin/design-system';
import {ShieldCheck} from 'lucide-react-native';
import {Rise} from '../../shared/visual';
import {analyse,prepare,type Reader,type Item} from './batch';
import {Preview} from './Preview';
import {CheckDocument} from './CheckDocument';

export function DocumentFlow({close,done,share}:{close:()=>void;done:()=>void;share:boolean}){
  const client=useQueryClient();
  const [items,set]=useState<Item[]>([]);
  const [selected,select]=useState<string>();
  const [error,warn]=useState('');
  const [privacy,explain]=useState(false);
  const [busy,run]=useState('');
  const [saved,record]=useState<string[]>([]);
  const [partial,skipped]=useState(false);
  const current=items.find(i=>i.id===selected);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  function remove(id:string){set(old=>old.filter(i=>i.id!==id));select(undefined);}
  async function replace(item:Item){
    const control=new AbortController();
    active.current=control;warn('');run('choose');
    try{
      const reader=requireOptionalNativeModule<Reader>('StillPDF');
      if(!reader)throw Error();
      const batch=await prepare(reader,()=>uuid.v4(),control.signal,()=>{});
      if(batch.length!==1)throw Error();
      set(old=>old.map(i=>i.id===item.id?{...batch[0],alias:item.alias}:i));
    }catch{warn('Select one replacement statement.');}
    finally{active.current=null;run('');}
  }
  async function work(mode:'choose'|'analyse'){
    if(active.current)return;
    const control=new AbortController();
    active.current=control;
    warn('');run(mode);
    try{
      if(mode==='choose'){
        const reader=requireOptionalNativeModule<Reader>('StillPDF');
        if(!reader?.choosePrivate)throw Error('Unsupported');
        const batch=await prepare(reader,()=>uuid.v4(),control.signal,set);
        set(control.signal.aborted?[]:batch);
      }else set(await analyse(items,true,analyseDocument,control.signal,set));
    }catch{
      if(mode==='choose')set([]);
      warn('Unable to complete this step. Select up to 15 supported files and check redactions.');
    }finally{active.current=null;run('');}
  }
  async function continueChat(){
    run('chat');
    try{
      await askManager({message:partial||items.length?'Review my partially imported statement history. What needs clarification?':
        'Review my imported statements. What should we clarify before planning?',shareWithModel:share});
      await client.invalidateQueries();
      done();
    }catch{warn('History saved. Open the manager to continue or try again.');run('');}
  }
  const pending=items.filter(i=>!i.analysis&&i.pages.length&&i.attempts<3);
  const analyses=items.flatMap(i=>i.analysis?[i.analysis]:[]);
  if(current)return <Page key={current.id}>
    {current.analysis?<CheckDocument item={current} result={current.analysis} others={analyses} back={()=>select(undefined)}
      finish={text=>{record(old=>[...old,'Document '+current.alias+' · '+text]);remove(current.id);}}/>:
      <Preview item={current} change={next=>set(old=>old.map(i=>i.id===next.id?next:i))} close={()=>select(undefined)}/>}
  </Page>;
  return <Page>
    <Heading eyebrow="Private import" title={saved.length?'Your financial history':'Review before sharing'}/>
    {!saved.length&&<Rise><ShieldCheck size={26}/>
      <Body>Your personal and account details are removed before your statements are shared for AI analysis. You can review everything before continuing.</Body>
      <Body>Automatic checks can miss details. Hide anything private before approving.</Body></Rise>}
    {!busy&&<Button secondary label={privacy?'Hide privacy details':'What gets shared?'} onPress={()=>explain(!privacy)}/>}
    {privacy&&<Body>Only the text shown goes through Still to OpenAI. No original files are uploaded. OpenAI normally retains abuse-monitoring data for up to 30 days, with exceptions. Analysis is separate from saving and manager chat.</Body>}
    {saved.map(text=><Notice key={text}>{text}</Notice>)}
    {!!busy&&<ActivityIndicator/>}
    {items.map(item=><Card key={item.id}>
      <Title>Document {item.alias} · {item.format.toUpperCase()}</Title>
      <Body>{item.status}</Body>
      {!!item.error&&<Notice error>{item.error}</Notice>}
      {!busy&&<>
        {!!item.pages.length&&<Button secondary={!item.analysis} label={item.analysis?'Check financial details':'Review redactions'} onPress={()=>select(item.id)}/>}
        {!!item.error&&<Button secondary label="Select replacement file" onPress={()=>replace(item)}/>}
        <Button secondary label="Remove document" onPress={()=>{skipped(true);remove(item.id);}}/>
      </>}
    </Card>)}
    {!!error&&<Notice error>{error}</Notice>}
    {!busy&&<>
      {!items.length&&!saved.length&&<Button label="Choose up to 15 PDFs or CSVs" onPress={()=>work('choose')}/>}
      {!!pending.length&&<Button label={pending.some(t=>t.attempts)?'Approve & analyse remaining files':'Approve & analyse'}
        disabled={pending.some(t=>!t.reviewed)} onPress={()=>work('analyse')}/>}
      {(partial||items.some(t=>t.error)||!!saved.length&&!!items.length)&&<Notice>Partial coverage. Only saved documents inform the manager.</Notice>}
      {!!saved.length&&<Button label="Continue with the manager" onPress={continueChat}/>}
      <Button secondary label={saved.length?'Finish without a new message':items.length?'Discard batch':'Back'} onPress={saved.length?done:close}/>
    </>}
    {!!busy&&busy!=='chat'&&<Button secondary label="Stop processing" onPress={()=>active.current?.abort()}/>}
  </Page>;
}
