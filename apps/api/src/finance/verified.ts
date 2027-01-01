import {BadRequestException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {State} from '@fin/database';
import type {Reviewed} from '@fin/api-contracts';
import {normalizeReviewed,overlapsPeriod,reconcile} from '@fin/financial-engine';
import {sameCurrency} from './queries';

export function saveReviewed(s:State,input:Reviewed){
  const {id,accountId,facts}=input;
  const prior=s.imports.find(r=>r.statement.sourceImportId===id);
  if(prior)return {added:0,reconciled:0,duplicates:facts.rows.length};
  const identities=new Map<string,string>();
  for(const t of s.transactions)if(t.merchant&&t.evidence?.merchantName)
    identities.set(t.evidence.merchantName.toUpperCase(),t.merchant);
  const {transactions,statement,newAccount}=normalizeReviewed(input,name=>{
    if(!identities.has(name))identities.set(name,'local:'+randomUUID());
    return identities.get(name)!;
  });
  const account=accountId??id;
  if(newAccount){
    sameCurrency(s,newAccount.currency);
    if(s.accounts.some(a=>a.id===id))throw new BadRequestException('Choose an existing account.');
    s.accounts.push({...newAccount,id});
  }
  if(!s.accounts.some(a=>a.id===account&&a.currency===facts.currency&&a.label===facts.accountType))
    throw new BadRequestException('Verify the selected account.');
  const overlaps=s.imports.filter(r=>r.accountId===account&&overlapsPeriod(r.statement,statement));
  const result=reconcile(s.transactions,transactions,'csv');
  if(overlaps.length){
    const repeated=overlaps.some(r=>r.statement.from===statement.from&&r.statement.to===statement.to&&
      r.statement.openingBalance===statement.openingBalance&&r.statement.closingBalance===statement.closingBalance);
    if(repeated&&result.duplicates===transactions.length)return {added:0,reconciled:0,duplicates:result.duplicates};
    if(overlaps.some(r=>r.statement.to!==statement.from&&r.statement.from!==statement.to||
      transactions.some(t=>t.date>=r.statement.from&&t.date<=r.statement.to)))
      throw new BadRequestException('Overlapping records. Review the selected account and dates.');
  }
  s.transactions=result.transactions;
  s.imports.push({id:randomUUID(),accountId:account,currency:transactions[0].currency,statement});
  return {added:result.added,duplicates:result.duplicates,reconciled:result.reconciled};
}
