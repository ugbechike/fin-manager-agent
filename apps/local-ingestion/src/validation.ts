import {randomUUID} from 'node:crypto';
import {ReviewedDocument} from '@fin/api-contracts';
import {normalizeReviewed,reviewReasons} from '@fin/financial-engine';
import {RecordItem,safeLabel,type Item} from './extract';

export function validate(item:Item){
  const {facts,accountId,id}=RecordItem.parse(item);
  if(facts.openingBalance===null||facts.closingBalance===null)throw Error('Confirm both printed balances.');
  for(const row of facts.rows){
    for(const name of [row.merchant,row.description])if(name!==null&&safeLabel(name)!==name)throw Error('Remove private details.');
  }
  const body=ReviewedDocument.parse({id,facts,accountId,reviewed:true});
  const identities=new Map<string,string>();
  normalizeReviewed(body,name=>{
    if(!identities.has(name))identities.set(name,'local:'+randomUUID());
    return identities.get(name)!;
  });
  return body;
}
export function warnings(items:Item[],i:number){
  const t=items[i];
  const other=items.filter(x=>x!==t&&x.facts.currency===t.facts.currency).flatMap(x=>x.facts.rows);
  return reviewReasons(t.facts.rows,other);
}
