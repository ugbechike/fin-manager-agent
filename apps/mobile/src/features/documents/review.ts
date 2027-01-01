import {TransferFacts,ReviewedDocument,type Analysis,type ParsedDocument} from '@fin/api-contracts';
import {normalizeReviewed,reviewReasons,uncitedRows} from '@fin/statement-parser';
import {minorUnits} from '../../shared/format';
import type {Item} from './batch';

export const figures=['openingBalance','closingBalance','totalDebits','totalCredits','outstandingDebt','minimumPayment','interestCharges'] as const;
export type Figure=typeof figures[number];
const decimal=(n:number|null)=>n===null?'':(n/100).toFixed(2);
export function initialReview(result:Analysis,item:Item,others:Analysis[]){
  const doc=result.extraction;
  const rows=[...doc.rows,...uncitedRows(doc,item.pages)];
  const flags=reviewReasons(rows,others.filter(o=>o.id!==result.id&&o.extraction.currency===doc.currency).flatMap(o=>o.extraction.rows));
  const amounts=Object.fromEntries(figures.map(k=>[k,decimal(doc[k])])) as Record<Figure,string>;
  const entries=rows.map((r,i)=>({...r,excluded:false,amount:decimal(r.amount),date:r.date??'',flags:flags[i],confirmed:item.format!=='json'&&!flags[i].length,
    description:r.description?.replaceAll('[removed]','').trim()||null,merchant:r.merchant?.replaceAll('[removed]','').trim()||null}));
  return {amounts,entries};
}
export type Entry=ReturnType<typeof initialReview>['entries'][number];
export function reviewed(id:string,accountId:string|null,doc:ParsedDocument,entries:Entry[],values:Record<Figure,string>){
  const {observations,...facts}=doc;
  for(const key of figures)facts[key]=values[key]?minorUnits(values[key]):null;
  facts.rows=entries.flatMap(({flags,confirmed,amount,excluded,...row},i)=>{
    if(excluded)return [];
    if(!confirmed)throw Error('Confirm row '+(i+1)+'.');
    if(!row.date||!amount||!row.kind||!row.category)throw Error('Complete row '+(i+1)+'.');
    return [{...row,amount:minorUnits(amount)}];
  });
  if(facts.openingBalance===null||facts.closingBalance===null)throw Error('Enter both printed balances.');
  if(!TransferFacts.safeParse(facts).success)throw Error('Check dates and remove private details from labels.');
  const input=ReviewedDocument.parse({reviewed:true,id,accountId,facts});
  const ids=new Map<string,string>();
  normalizeReviewed(input,name=>{
    const uuid='local:00000000-0000-4000-8000-'+String(ids.size+1).padStart(12,'0');
    if(!ids.has(name))ids.set(name,uuid);
    return ids.get(name)!;
  });
  return input;
}
