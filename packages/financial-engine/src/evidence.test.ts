import {expect,it} from 'vitest';
import type {ParsedDocument} from '@fin/api-contracts';
import {checkSources,uncitedRows,reviewReasons} from './evidence';
import {transaction} from './fixtures';
import {summarize} from './transactions';
import {insights} from './insights';

it('flags unsupported money and dates, absent currency, omitted rows and potential movements',()=>{
  const row={page:1,line:1,date:'2026-02-01',kind:'expense',category:'other',merchant:'Example Store',
    description:null,amount:-900,reason:null} as const;
  const result:ParsedDocument={accountType:'Savings',currency:'USD',from:null,to:null,
    openingBalance:1000,closingBalance:null,minimumPayment:null,interestCharges:null,totalCredits:null,totalDebits:null,
    outstandingDebt:null,paymentDue:null,rows:[row],observations:[]};
  const pages=[['2026-02-02 Example Store -5.00','2026-02-03 Other business 5.00']];
  expect(checkSources(result,pages)).toMatchObject({openingBalance:null,currency:null,rows:[{amount:null,date:null}]});
  expect(uncitedRows(result,pages)).toMatchObject([{line:2,reason:'missing'}]);
  expect(reviewReasons([row,row],[{...row,amount:900}])[0]).toEqual(['possible duplicate','possible transfer or repayment']);
});
it('pairs transfers and repayments one-to-one, offsets refunds and excludes movements from spending',()=>{
  const rows=[transaction,{...transaction,id:crypto.randomUUID(),amount:500,kind:'refund' as const}];
  const moves=(['transfer','repayment'] as const).flatMap(kind=>[-1,1].map(sign=>({...transaction,kind,
    id:crypto.randomUUID(),accountId:crypto.randomUUID(),amount:sign*5000})));
  const all=[...rows,...moves];
  expect(summarize(all).spending).toBe(9500);
  expect(insights(all,[]).unpairedMovements).toBe(0);
  expect(insights(all.slice(1,-1),[]).unpairedMovements).toBe(1);
});
