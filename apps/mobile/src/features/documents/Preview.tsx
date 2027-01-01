import React,{useState} from 'react';
import {Body,Button,Card,Choices,Title} from '@fin/design-system';
import {DocumentPages} from '@fin/api-contracts';
import {type Item,removeText} from './batch';

export function Preview({item,change,close}:{item:Item;change:(next:Item)=>void;close:()=>void}){
  const [screen,show]=useState(0);
  const [line,select]=useState<number>();
  const slices=item.pages.flatMap((lines,p)=>Array.from({length:Math.ceil(lines.length/8)},(_,i)=>({p,start:i*8})));
  const {p,start}=slices[screen];
  const last=screen+1===slices.length;
  const valid=DocumentPages.safeParse(item.pages).success;
  return <Card>
    <Title>Document {item.alias} · Page {p+1}</Title>
    <Body>Only this text will be shared. Tap a line to hide words or the whole line.</Body>
    <Body>{Object.entries(item.counts).filter(([,n])=>n).map(([key,n])=>key+' '+n).join(' · ')||'No automatic removals'}</Body>
    {item.pages[p].slice(start,start+8).map((text,i)=>{
      const n=start+i;
      const tokens=text.split(' ').map((word,j)=>(j+1)+' '+word);
      return <React.Fragment key={n}>
        <Body>{n+1}. {text}</Body>
        {text!=='[removed]'&&<Button label={line===n?'Done hiding':'Redact line '+(n+1)} secondary onPress={()=>select(line===n?undefined:n)}/>}
        {line===n&&text!=='[removed]'&&<>
          <Choices label="Hide word" values={tokens} value="" onChange={v=>change(removeText(item,p,n,tokens.indexOf(v)))}/>
          <Button secondary label="Hide entire line" onPress={()=>change(removeText(item,p,n))}/>
        </>}
      </React.Fragment>;
    })}
    <Body>Preview {screen+1} of {slices.length}</Body>
    {screen>0&&<Button secondary label="Previous" onPress={()=>{select(undefined);show(screen-1);}}/>}
    {last?<Button disabled={!valid} label="I checked this document" onPress={()=>{
      change({...item,reviewed:true,status:'Reviewed'});close();
    }}/>:<Button label="Next" onPress={()=>{select(undefined);show(screen+1);}}/>}
    {!valid&&<Body>Hide the rest of any incomplete line or remove this document.</Body>}
    <Button label="Back to batch" secondary onPress={close}/>
  </Card>;
}
