import {AnalysisInput,AnalysisResult,type Analysis,type AnalysisRequest} from '@fin/api-contracts';
import {redact} from '@fin/statement-parser';

export type Item={
  alias:number;id:string;format:string;pages:string[][];counts:Record<string,number>;
  reviewed:boolean;error?:string;analysis?:Analysis;attempts:number;status:string;
};
export type Reader={
  choosePrivate():Promise<string[]>;
  readPrivate(index:number):Promise<string[]>;
  clearPrivate():Promise<void>;
};
type Update=(items:Item[])=>void;
export async function prepare(reader:Reader,uuid:()=>string,signal:AbortSignal,update:Update){
  try{
    const formats=await reader.choosePrivate();
    if(formats.length>15)throw Error('Limit');
    const items:Item[]=formats.map((format,i)=>({alias:i+1,id:uuid(),format,pages:[],counts:{},
      reviewed:false,attempts:0,status:'Waiting'}));
    for(const [i,item] of items.entries()){
      if(signal.aborted)return [];
      items[i]={...item,status:'Redacting on device'};
      update([...items]);
      try{
        const projected=redact(item.format,await reader.readPrivate(i));
        items[i]={...item,...projected,status:'Review redactions'};
      }catch{
        items[i]={...item,status:'Blocked',error:'Could not verify redaction. Try a text PDF or a CSV with headers.'};
      }
    }
    return items;
  }finally{await reader.clearPrivate();}
}
export function removeText(item:Item,page:number,line:number,word?:number):Item{
  if(item.analysis)throw Error('Already analysed');
  const pages=item.pages.map((p,i)=>i!==page?p:p.map((s,j)=>{
    if(j!==line)return s;
    return word===undefined?'[removed]':s.split(' ').map((w,k)=>k===word?'[removed]':w).join(' ');
  }));
  return {...item,pages,reviewed:false,status:'Review redactions'};
}
type Send=(r:AnalysisRequest,signal:AbortSignal)=>Promise<unknown>;
export async function analyse(items:Item[],approved:boolean,send:Send,signal:AbortSignal,update:Update){
  if(!approved||items.some(t=>t.pages.length&&!t.analysis&&!t.reviewed))throw Error('Review first');
  const next=items.slice();
  for(const [i,item] of items.entries()){
    if(signal.aborted)break;
    if(item.analysis||!item.pages.length||item.attempts>=3)continue;
    const pending={...item,attempts:item.attempts+1,status:'Analysing',error:undefined};
    next[i]=pending;
    update([...next]);
    try{
      const {id,alias,pages}=item;
      const data=AnalysisInput.parse({approved:true,id,alias,pages});
      const analysis=AnalysisResult.parse(await send(data,signal));
      if(signal.aborted||analysis.id!==id||analysis.alias!==alias)throw Error('Mismatch');
      next[i]={...pending,analysis,status:'Ready to check'};
    }catch{
      next[i]={...pending,status:signal.aborted?'Stopped':'Failed',error:'No verified result. Review the file and retry or remove it.'};
    }
    update([...next]);
  }
  return next;
}
