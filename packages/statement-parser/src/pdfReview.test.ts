import {expect,it} from 'vitest';
import {readTable,confirmTable,resolveDate} from './index';
const bank=`Statement of Account
Branch No. Account No. PRIVATE 000000000
Description Withdrawals Deposits Date Balance
Balance forward JAN01 100.00
NETFLIX PRIVATE -5.00 JAN07
NETFLIX PRIVATE -5.00 JAN07
UNKNOWN 000000000 -10.00 24.01.2026 80.00
Closing balance 80.00`;

it('preserves repeated rows and permits local correction without emitting raw descriptions',()=>{
  const table=readTable(bank,'CAD');
  expect(table.rows.map(r=>r.amount)).toEqual(['-5.00','-5.00','-10.00']);
  expect(table.rows.every(r=>!r.date)).toBe(true);
  expect(JSON.stringify(table)).not.toMatch(/PRIVATE|UNKNOWN|000000000|Branch/);
  expect(()=>confirmTable(table)).toThrow('statement start');
  table.from='2026-01-01';table.to='2026-01-31';
  for(const r of table.rows)r.date=resolveDate(r.hint,table.from,table.to);
  expect(()=>confirmTable(table)).toThrow('row 3');
  table.rows[2].date='2026-01-24';
  const {draft}=confirmTable(table);
  expect(draft.transactions.map(t=>t.occurrence)).toEqual([1,2,1]);
  expect(JSON.stringify(draft)).not.toMatch(/hint|PRIVATE|JAN07|edits|UNKNOWN/);
});
it('shows conflicting balances and bad totals for review without allowing invalid records',()=>{
  const conflict=readTable(bank+'\nClosing balance 91.00','CAD');
  expect(conflict.rows).toHaveLength(3);
  expect(()=>confirmTable(conflict)).toThrow('Conflicting');
  const table=readTable('Statement period JAN 1/26 - JAN 31/26\n'+bank.replace('24.01.2026','JAN24')+'\nTOTALS 9.00 0.00','CAD');
  expect(table.rows).toHaveLength(3);
  expect(()=>confirmTable(table)).toThrow('printed totals');
});
it('keeps valid rows on both sides of a broken card date and retains only catalog merchants',()=>{
  const table=readTable(`Statement date: February 28, 2026
Previous Statement: January 31, 2026
Statement Period: FEB 01/26 - FEB 28/26
Previous Balance 20.00
New balance 35.00
Transaction Date Posting Date Activity Description Amount
FEB 1 FEB 2 Spotify $5.00
?? ?? SECRET 123456 $12.00
FEB 5 FEB 6 Payment $2.00 CR`,'CAD');
  expect(table.rows.map(r=>r.date)).toEqual(['2026-02-02','','2026-02-06']);
  expect(table.rows.map(r=>r.amount)).toEqual(['-5.00','-12.00','2.00']);
  expect(JSON.stringify(table)).not.toMatch(/SECRET|123456/);
  expect(()=>confirmTable(table)).toThrow('row 2');
  table.rows[1].date='2026-02-04';
  expect(confirmTable(table).draft.statement.closingBalance).toBe(-3500);
});
it('shows ambiguous direction without guessing it and checks the correction',()=>{
  const table=readTable(bank.replaceAll('-5.00','5.00'),'CAD');
  expect(table.rows[0]).toMatchObject({amount:'',unsigned:500});
  table.from='2026-01-01';table.to='2026-01-31';
  table.rows.forEach(r=>{r.date='2026-01-07';});
  expect(()=>confirmTable(table)).toThrow('signed amount');
  table.rows[0].amount='5';table.rows[1].amount='-5';
  expect(()=>confirmTable(table)).toThrow('balance differs');
});
it('does not present non-table text as transactions',()=>{
  expect(()=>readTable('Credit limit $250.00\nJAN 01 Account 123456 70.00','CAD')).toThrow('PDF_LAYOUT');
});
