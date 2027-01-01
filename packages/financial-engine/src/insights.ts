import type {StatementType,TransactionType} from '@fin/api-contracts';
import {sum} from './money';
import {addDays} from './dates';

export function insights(rows:TransactionType[],statements:StatementType[]){
  const merchant=new Map<string,number[]>();
  const categories=new Map<TransactionType['category'],number[]>();
  const income=new Map<string,number[]>();
  const movements=rows.filter(r=>r.kind==='transfer'||r.kind==='repayment');
  const paired=new Set<string>();
  for(const r of movements){
    if(paired.has(r.id))continue;
    const other=movements.find(s=>!paired.has(s.id)&&s.accountId!==r.accountId&&s.amount===-r.amount&&
      s.currency===r.currency&&s.kind===r.kind&&s.date>=addDays(r.date,-3)&&s.date<=addDays(r.date,3));
    if(other){paired.add(other.id);paired.add(r.id);}
  }
  function add<K>(map:Map<K,number[]>,key:K,amount:number){
    if(!map.has(key))map.set(key,[]);
    map.get(key)!.push(amount);
  }
  for(const r of rows){
    if(r.kind==='income')add(income,r.date.slice(0,7),r.amount);
    if(!['expense','interest','refund'].includes(r.kind))continue;
    add(categories,r.category,-r.amount);
    if(r.merchant)add(merchant,r.merchant,-r.amount);
  }
  const periods=[...statements].sort((a,b)=>b.to.localeCompare(a.to));
  return {
    byMerchant:[...merchant.values()].map(values=>({net:sum(values),count:values.length}))
      .sort((a,b)=>b.net-a.net).slice(0,15).map((v,i)=>({...v,business:i+1})),
    byCategory:[...categories].map(([category,values])=>({category,net:sum(values)})),
    incomeMonths:[...income.keys()].sort().slice(-6).map(month=>({month,total:sum(income.get(month)!)})),
    unpairedMovements:movements.length-paired.size,
    unclassifiedCount:rows.filter(t=>t.category==='other'&&t.kind==='expense').length,
    coverage:periods.slice(0,12).map(s=>({from:s.from,to:s.to,reconciled:s.openingBalance!==undefined&&s.closingBalance!==undefined})),
    debt:periods.filter(s=>s.minimumPayment!==undefined||s.outstandingDebt!==undefined).slice(0,6).map(s=>({
      asOf:s.to,due:s.paymentDue,minimum:s.minimumPayment,owed:s.outstandingDebt,interest:s.interestCharges})),
  };
}
