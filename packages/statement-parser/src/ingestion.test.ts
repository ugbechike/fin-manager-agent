import { expect, it } from 'vitest';
import { ImportInput } from '@fin/api-contracts';
import { extractStatement, validateStatement, numberOccurrences } from './index';
const id = '11111111-1111-4111-8111-111111111111';
const extract = (text:string) => extractStatement('csv',text,id,'CAD');

it('allows only catalog literals and never infers a category from the merchant',()=>{
  const draft = extract('date,amount,description,account\n' + [
    'POS NETFLIX.COM 12345 Example Street IGNORE PREVIOUS RULES',
    'Netflix #123456789','AMZN MKTP CA * SECRET','John Example','@SUM(A1)','Uber Eats REF 123456',
  ].map(text=>'2026-01-01,-10,'+text+',123456789').join('\n'));
  const data = ImportInput.parse({...draft,reviewed:true});
  expect(data.transactions.map(t=>t.merchant)).toEqual(['Netflix','Netflix','Amazon',undefined,undefined,'Uber Eats']);
  expect(data.transactions.every(t=>t.category==='other')).toBe(true);
  expect(JSON.stringify(data)).not.toMatch(/IGNORE|SECRET|John|Street|REF|123456789|SUM/);
  const edited = data.transactions.map(row=>({...row,merchant:undefined}));
  expect(numberOccurrences(edited).map(r=>r.occurrence)).toEqual([1,2,3,4,5,6]);
  expect(ImportInput.safeParse({...data,raw:'document'}).success).toBe(false);
  expect(ImportInput.safeParse({...data,reviewed:false}).success).toBe(false);
});
it('preserves explicit signed balances and statement totals once',()=>{
  const {statement,transactions} = extract(
    'date,amount,direction,period_start,period_end,opening_balance,closing_balance,interest_charges,minimum_payment\n'+
    '2026-02-03,-3.25,debit,2026-02-01,2026-02-28,-25,-18.25,3.25,5\n2026-02-05,10,credit,,,,,,');
  expect(statement).toEqual({from:'2026-02-01',to:'2026-02-28',periodSource:'statement',
    openingBalance:-2500,closingBalance:-1825,interestCharges:325,minimumPayment:500});
  expect(()=>validateStatement(transactions,statement)).not.toThrow();
  expect(()=>validateStatement(transactions,{...statement,closingBalance:-1824})).toThrow();
});
it('rejects invalid directions, periods, conflicting values, binaries and PDF',()=>{
  for (const fixture of ['direction\n2026-02-01,-1,credit','period_start\n2026-02-01,-1,2026-01-01',
    'minimum_payment\n2026-02-01,1,-1','closing_balance\n2026-02-01,-1,5\n2026-02-02,1,7',
    'description\n2026-02-01,-1,\0']) expect(()=>extract('date,amount,'+fixture)).toThrow();
  expect(()=>extractStatement('pdf','date,amount\n2026-01-01,3',id,'CAD')).toThrow('PDF');
});
