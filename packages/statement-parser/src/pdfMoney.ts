import { sum } from '@fin/financial-engine';
import Decimal from 'decimal.js';

const decimal = String.raw`(?:\d{1,3}(?:,\d{3})+|\d{1,10})\.\d{2}`;
const money = new RegExp('(?:^|\\s)(\\(?[+-]?\\$?\\s*[+-]?'+decimal+'(?:\\)|-|\\s*(?:CR|DR))?)$','i');

export function popAmount(text:string) {
  const match=text.match(money);
  if(!match)return;
  const value=match[1].toUpperCase().replace(/[$,\s]/g,'');
  const negative=/^-|-$|DR$|^\(/.test(value);
  const positive=/^\+|CR$/.test(value);
  if(!/^(?:\(\d+\.\d\d\)|[+-]?\d+\.\d\d|\d+\.\d\d(?:-|CR|DR))$/.test(value))
    throw new Error('PDF_AMOUNT');
  const minor=new Decimal(value.replace(/[^0-9.]/g,'')).times(100).toNumber();
  return {prefix:text.slice(0,match.index).trim(),minor:negative?-minor:minor,explicit:negative||positive,direction:/CR$|DR$/.test(value)};
}
export type Amount=NonNullable<ReturnType<typeof popAmount>>;
export const debtSign=(value:Amount)=>value.direction?value.minor:-value.minor;
export const format=(minor:number)=>new Decimal(minor).div(100).toFixed(2);

// A flattened withdrawals/deposits table loses blank columns. Require a unique
// direction matching the change in the running balance for each such row.
export function signedAmount(value:Amount, previous:number|undefined, after:number|undefined, split:boolean){
  if(after===undefined){
    if(split&&!value.explicit)throw new Error('PDF_COLUMNS');
    return value.minor;
  }
  if(previous===undefined)throw new Error('PDF_BALANCES');
  if(sum([previous,value.minor])===after)return value.minor;
  if(!value.explicit&&sum([previous,-value.minor])===after)return -value.minor;
  throw new Error('PDF_MISMATCH');
}
