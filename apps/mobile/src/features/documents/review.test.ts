import {it,expect} from 'vitest';
import {initialReview,reviewed} from './review';
import type {Item} from './batch';
import type {Analysis} from '@fin/api-contracts';

it('allows explaining uncertainty, keeps observations out of verified data and rechecks totals',()=>{
  const result:Analysis={id:crypto.randomUUID(),alias:1,inputTokens:50,outputTokens:50,extraction:{
    accountType:'Credit card',currency:'CAD',from:'2026-01-01',to:'2026-01-31',
    openingBalance:-1000,closingBalance:-1500,interestCharges:null,minimumPayment:100,
    outstandingDebt:1500,paymentDue:'2026-02-12',totalCredits:0,totalDebits:500,
    observations:['possible duplicate'],rows:[{page:1,line:1,amount:-500,date:'2026-01-08',description:null,
      merchant:'Fable Market',category:'other',kind:'expense',reason:'purpose'}],
  }};
  const item:Item={alias:1,id:result.id,pages:[['JAN 8 Fable Market 5.00']],reviewed:true,analysis:result,
    counts:{},format:'pdf',status:'Ready',attempts:1};
  const {entries,amounts}=initialReview(result,item,[result]);
  const save=()=>reviewed(result.id,null,result.extraction,entries,amounts);
  expect(save).toThrow('Confirm row');
  entries[0].confirmed=true;
  expect(save().facts).not.toHaveProperty('observations');
  amounts.totalDebits='9.00';
  expect(save).toThrow('Debit total');
});
