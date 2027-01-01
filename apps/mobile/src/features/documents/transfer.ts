import {StillExport,type Transfer,type Analysis} from '@fin/api-contracts';
import {reconcileExport} from '@fin/statement-parser';

export type Reader={
  chooseExport():Promise<string[]>;
  unlockExport():Promise<string|null>;
  clearPrivate():Promise<void>;
};
export async function readExport(reader:Reader){
  try{
    const files=await reader.chooseExport();
    if(!files.length)return;
    if(files.length!==1||files[0]!=='json')throw Error();
    const text=await reader.unlockExport();
    if(text===null)return;
    if(text.length>2800000)throw Error();
    const data=StillExport.parse(JSON.parse(text));
    for(const {facts,reconciliation:r} of data.statements){
      const check=reconcileExport(facts);
      if(check.status!==r.status||check.debits!==r.debits||check.credits!==r.credits||
        check.difference!==r.difference)throw Error();
    }
    return data;
  }finally{await reader.clearPrivate();}
}
export function forReview(data:Transfer):Analysis[]{
  return data.statements.map(({id,facts},i)=>({id,alias:i+1,inputTokens:0,outputTokens:0,
    extraction:{...facts,observations:[]}}));
}
