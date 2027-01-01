import React,{useState} from 'react';
import {Body,Button,Heading,Notice,Page} from '@fin/design-system';
import {Brand,Landscape,Rise} from '../../shared/visual';
import {Privacy} from './Privacy';
import {ImportFlow} from '../money/ImportFlow';
export function Welcome({finish,error}:{finish:(ai:boolean)=>void;error:string}){
  const [enabled,setEnabled]=useState(false);
  const [upload,setUpload]=useState(false);
  if(upload)return <ImportFlow share={enabled} close={()=>setUpload(false)} done={()=>finish(enabled)}/>;
  return <Page><Brand/><Rise><Landscape/></Rise>
    <Heading eyebrow="Welcome" title="Hey, John. Meet your financial manager."
      subtitle="I'm here to help you spend smarter, save more and make room for what matters."/>
    <Privacy enabled={enabled} change={setEnabled}/>
    <Button label="Add financial statements" onPress={()=>setUpload(true)}/>
    <Button label="Start without statements" secondary onPress={()=>finish(enabled)}/>
    {error && <Notice error>{error}</Notice>}
    <Body>Guidance only. You approve every change.</Body>
  </Page>;
}
