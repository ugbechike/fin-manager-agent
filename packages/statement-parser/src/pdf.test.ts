import { it,expect } from 'vitest';
import {previewStatement} from './index';

const read=(text:string)=>previewStatement('pdf',text);
const deposit=`Example Bank
John Example 123456789
Chequing account
December 15, 2026 to January 14, 2027
Opening balance on Dec 15 $1,235.50
Date Description Withdrawals ($) Deposits ($) Balance ($)
Dec 20 Netflix REF PRIVATE 15.00 1,220.50
Page 1 of 2
Date Description Withdrawals Deposits Balance
02 Jan Pay 200.00 1,420.50
Closing balance $1,420.50`;
it('recovers deposits and withdrawals from each running balance without leaking descriptions',()=>{
  const result=read(deposit);
  expect(result.label).toBe('Chequing');
  expect(result.draft.statement).toMatchObject({from:'2026-12-15',to:'2027-01-14',openingBalance:123550,closingBalance:142050});
  expect(result.draft.transactions).toMatchObject([
    {date:'2026-12-20',amount:-1500,merchant:'Netflix',category:'other'},
    {date:'2027-01-02',amount:20000},
  ]);
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE|Example|123456789/);
});
it('handles dates after amounts and compact date tokens',()=>{
  const result=read(`Statement period: NOV 1 - NOV 30, 2026
Description Withdrawals Deposits Date Balance
Balance forward NOV01 100.00
NETFLIX.COM 6.00 NOV02 94.00
Closing balance 94.00`);
  expect(result.draft.transactions[0]).toMatchObject({date:'2026-11-02',amount:-600});
});
it('uses posting dates for credit card rows, reverses amounts owed and handles CR',()=>{
  const result=read(`Credit card statement
Statement period Dec 1, 2026 – Dec 31, 2026
Previous balance $100.00
Minimum payment due $10.00
New balance $85.50
Transaction date Posting date Description Amount ($)
Nov 30 Dec 01 Spotify $5.50
DEC 03 DEC 04 Payment $20.00 CR`);
  expect(result.draft.statement).toMatchObject({openingBalance:-10000,closingBalance:-8550,minimumPayment:1000});
  expect(result.draft.transactions.map(t=>[t.date,t.amount])).toEqual([['2026-12-01',-550],['2026-12-04',2000]]);
});
it('accepts CR/DR, parentheses, unicode minus, full dates and split headings',()=>{
  const result=read(`Beginning Balance: $100.00
Date
Description
Amount
March 5, 2026 A ($1.50)
2026/03/06 B $12.00 DR
2026-03-07 C −$5.00
March 9 2026 D $3.00 CR
Ending Balance: $84.50`);
  expect(result.draft.transactions.map(t=>t.amount)).toEqual([-150,-1200,-500,300]);
});
it.each([
  [deposit.replace('1,220.50','1,200.50'),'PDF_MISMATCH'],
  [deposit.replace('Closing balance $1,420.50',''),'PDF_BALANCES'],
  [deposit.replace('02 Jan','02/01'),'PDF_DATE'],
  [deposit.replace('Closing balance $1,420.50','Closing balance $1,420.51'),'PDF_MISMATCH'],
  [deposit+'\nClosing balance 1.00','PDF_CONFLICT'],
  [deposit.replace('15.00 1,220.50','15.00'),'PDF_COLUMNS'],
  [deposit.replace('Dec 20','Dec 36'),'PDF_DATE'],
  [deposit+'\n2027-01-03 Broken row','PDF_LAYOUT'],
  [deposit.replace('15.00 1,220.50','15.00 CR 1,220.50'),'PDF_MISMATCH'],
])('fails closed on malformed or ambiguous activity %#',(input,message)=>{
  expect(()=>read(input)).toThrow(message);
});
