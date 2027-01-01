import {it,expect} from 'vitest';
import {localWords,previewStatement} from './index';
const read=(text:string)=>previewStatement('pdf',text);

const bank=`TD Statement of Account
Branch No. Account No.
00000 000000000
Account Type Statement From To
TD EVERY DAY CHEQUING ACCOUNT AUG 31/26 - SEP 29/26
Description Withdrawals Deposits Date Balance
BALANCE FORWARD AUG31 1,500.00
NETFLIX REF PRIVATE 20.00 SEP 1 1,480.00
Page 2 of 2
Description Withdrawals Deposits Date Balance
BALANCE FORWARD SEP01 1,480.00
Payroll 305.00 SEP15 1,785.00
TOTALS 20.00 305.00
CLOSING BALANCE SEP29 1,785.00`;

it.each(['AUG 31/26 - SEP 29/26','AUG31/26 SEP29/26','AUG 31/2026 – SEP 29/2026'])(
  'reads TD deposit columns and verifies page boundaries for %s',range=>{
  const data=read(bank.replace('AUG 31/26 - SEP 29/26',range));
  expect(data[localWords][0]).toEqual(['NETFLIX']);
  expect(data.label).toBe('Chequing');
  expect(data.draft.statement).toMatchObject({from:'2026-08-31',to:'2026-09-29',openingBalance:150000,closingBalance:178500});
  expect(data.draft.transactions).toMatchObject([
    {date:'2026-09-01',amount:-2000},
    {date:'2026-09-15',amount:30500},
  ]);
  expect(JSON.stringify(data)).not.toMatch(/Branch|Account No|PRIVATE|Payroll|TD EVERY/);
});
it('uses the final verified running balance when TD prints totals instead of a closing row',()=>{
  const noClosing=bank.split('CLOSING BALANCE')[0];
  expect(read(noClosing).draft.statement.closingBalance).toBe(178500);
  expect(()=>read(noClosing.replace('TOTALS 20.00','TOTALS 10.00'))).toThrow('PDF_MISMATCH');
  expect(()=>read(noClosing.split('TOTALS')[0])).toThrow('PDF_BALANCES');
});
const card=`Statement Date: December 29, 2026
Previous Statement: November 27, 2026
Statement Period: November 28, 2026 - December 29, 2026
Previous Statement Balance $200.00
New Balance $127.75
Transaction Date Posting Date Activity Description Amount
NOV 27 DEC 1 Spotify $27.75
DEC 2 DEC 3 Payment received -$100.00`;

it.each(['Transaction Date Posting Date Activity Description Amount',
  'TRANSACTION POSTING ACTIVITY DESCRIPTION AMOUNT ($)\nDATE DATE',
  'Transaction Posting\nDate Date Activity Description Amount'])(
  'recognizes TD card posting columns for %s',header=>{
    const data=read(card.replace('Transaction Date Posting Date Activity Description Amount',header));
    expect(data[localWords][0]).toEqual(['SPOTIFY']);
    expect(data.label).toBe('Credit card');
    expect(data.draft.statement).toMatchObject({from:'2026-11-28',to:'2026-12-29',openingBalance:-20000,closingBalance:-12775});
    expect(data.draft.transactions.map(t=>[t.date,t.amount])).toEqual([['2026-12-01',-2775],['2026-12-03',10000]]);
  });
it('resolves December and January using the short-year range',()=>{
  const data=read(card.replace('November 28, 2026 - December 29, 2026','DEC 1/26 - JAN 3/27')
    .replace('DEC 2 DEC 3','DEC 31 JAN 3').replace('December 29, 2026','January 3, 2027'));
  expect(data.draft.transactions[1].date).toBe('2027-01-03');
});
it.each([
  [bank.replace('SEP01 1,480.00','SEP01 1,481.00'),'PDF_MISMATCH'],
  [bank.replace('SEP15','OCT15'),'PDF_DATE'],
  [bank.replace('SEP 29/26','SEP 31/26'),'PDF_DATE'],
  [card.replace('NOV 27 DEC 1','NOV 27'),'PDF_DATE'],
  [card.replace('DEC 2 DEC 3','DEC 2 DEC 30'),'PDF_DATE'],
])('rejects TD date or balance conflicts %#',(body,error)=>expect(()=>read(body)).toThrow(error));

const sparse=`Statement of Account Account Type Statement From To
Branch No. Account No. JAN 31/24 - FEB 29/24
00000 000000000 UNLIMITED Page 1 of 1
Description Withdrawals Deposits Date Balance
BALANCE FORWARD JAN31 100.00
Netflix -10.00 FEB01
Pay +20.00 FEB01
Purchase -5.00 FEB14 105.00
Shop -3.00 FEB28
Pay +10.00 FEB29 112.00`;
it('checks intermittent balances and the period-end amount for TD Unlimited',()=>{
  const result=read(sparse);
  expect(result.label).toBe('Chequing');
  expect(result.draft.statement).toMatchObject({openingBalance:10000,closingBalance:11200,to:'2024-02-29'});
  expect(result.draft.transactions.map(t=>t.amount)).toEqual([-1000,2000,-500,-300,1000]);
});
it.each([
  [sparse.replace('105.00','106.00'),'PDF_MISMATCH'],
  [sparse.replace('+20.00','20.00'),'PDF_COLUMNS'],
  [sparse.replace('112.00','113.00'),'PDF_MISMATCH'],
  [sparse.replace('FEB29 112.00','FEB28 112.00'),'PDF_BALANCES'],
  [sparse.replace('-3.00 FEB28','FEB28'),'PDF_COLUMNS'],
])('rejects ambiguous columns, inconsistent checkpoints and missing end balances %#',(body,error)=>{
  expect(()=>read(body)).toThrow(error);
});
it('reads wrapped card headings and excludes FX annotations from posted amounts',()=>{
  const result=read(card.replace('Transaction Date Posting Date Activity Description Amount',
    'TRANSACTIO POSTING\nN DATE DATE ACTIVITY DESCRIPTION AMOUNT($)')
    .replace('DEC 2 DEC 3','FOREIGN CURRENCY 20.00 USD\n@EXCHANGE RATE 1.3875\nDEC 2 DEC 3'));
  expect(result.draft.transactions.map(t=>t.amount)).toEqual([-2775,10000]);
});

it.each([
  'AUG 31 / 26 – SEP 29 / 26',
  'AUG31⁄26 ‑ SEP29⁄26',
  'AUG 31/26\n-\nSEP 29/26',
  'AUG 31/26 SEP 29/26 Page 1 of 1',
])('resolves PDFKit header fragments %s',dates=>{
  expect(read(bank.replace('AUG 31/26 - SEP 29/26',dates)).draft.statement)
    .toMatchObject({from:'2026-08-31',to:'2026-09-29'});
});
it('distinguishes the labelled period from unrelated promotional dates',()=>{
  expect(read('Rewards: JAN 1/25 to MAR 1/25\n'+card.replace('28, 2026 - December','28,2026\nto December'))
    .draft.statement.from).toBe('2026-11-28');
});
it('rejects conflicting page periods',()=>{
  expect(()=>read(bank+'\nStatement From To\nOCT 1/26 - OCT 31/26')).toThrow('PDF_DATE_CONFLICT');
});

const paged=bank.replace('Page 2 of 2','TOTALS 20.00 0.00\nPage 2 of 2');
it('checks separate TD page totals and cumulative totals without counting them as activity',()=>{
  for(const body of [paged,paged.replace('TOTALS 20.00 305.00','TOTALS 0.00 305.00')]){
    expect(read(body).draft.transactions).toHaveLength(2);
  }
  expect(()=>read(paged.replace('TOTALS 20.00 0.00','TOTALS 20.00 1.00'))).toThrow('PDF_MISMATCH_TOTALS');
});
it('rejects changes to the printed period, balance or row dates during a single-file retry',()=>{
  const range={from:'2026-08-31',to:'2026-09-29'};
  const retry=(text:string)=>previewStatement('pdf',text,'CAD',range);
  expect(()=>retry(bank.replace('29/26','30/26'))).toThrow('PDF_DATE_CONFLICT');
  expect(()=>retry(bank.replace('1,785.00','1,784.00'))).toThrow('PDF_MISMATCH');
  expect(()=>retry(bank.replace('SEP15','OCT15'))).toThrow('PDF_DATE_RANGE');
  expect(()=>retry(bank+'\nClosing balance 1.00')).toThrow('PDF_CONFLICT_CLOSING_BALANCE');
});
