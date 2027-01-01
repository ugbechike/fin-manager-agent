import type {AccountType,TransactionType} from '@fin/api-contracts';
import {sum} from '@fin/financial-engine';
import {atStart,dateOf,normalizeDates,periodOf,token} from './pdfDates';
import {debtSign,format,popAmount,signedAmount} from './pdfMoney';
import {statementLines} from './td';
import {merchantName} from './merchant';

export type Candidate={
  hint:string; date:string; amount:string; unsigned?:number;
  merchant?:TransactionType['merchant']; balance?:number;
};
export type LocalTable={
  rows:Candidate[]; from:string; to:string;
  edits?:{opening:string;closing:string;manual:number[]};
  currency:AccountType['currency']; explicitCurrency:boolean; label?:AccountType['label'];
  opening?:number; closing?:number; minimum?:number; interest?:number;
  blocked:boolean; totals:{start:number;end:number;debit:number;credit:number}[];
};
const trailing=new RegExp('(?:^|\\s)('+token+')$','i');
const number=/(?:^|\s)(\(?[+-]?\$?[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,10})\.\d{2}(?:\)|-| *(?:CR|DR)\b)?)(?=\s|$)/gi;
const skip=/^(?:total[s]?\b|page \d|foreign currency|@?exchange rate|payment due|credit limit|available credit|subtotal|annual interest|continued|rewards|interest rate|statement period)/i;
const summary=/^(opening balance|starting balance|beginning balance|previous (?:statement )?balance|balance (?:brought |carried )?forward|closing balance|ending balance|new balance|final balance|minimum payment|interest charges)\b/i;

function safeAmount(value:string){
  try{return popAmount(value);}catch{return undefined;}
}

export function resolveDate(hint:string,from:string,to:string){
  if(!hint)return '';
  try{return dateOf(hint,from&&to?{from,to}:undefined);}catch{return '';}
}

// Only sanitized candidate fields survive the picker. No original line, name or reference.
export function readTable(text:string,currency:LocalTable['currency']):LocalTable{
  if(text.length>1_000_000)throw new Error('PDF_LIMIT');
  const raw=text.split(/\r\n?|\n/).map(s=>normalizeDates(s.trim().replace(/\s+/g,' '))).filter(Boolean);
  if(raw.length>20000||raw.some(s=>s.length>1000))throw new Error('PDF_LIMIT');
  const lines=statementLines(raw);
  const table:LocalTable={rows:[],from:'',to:'',currency,explicitCurrency:false,blocked:false,totals:[]};
  try{Object.assign(table,periodOf(lines));}catch(error){
    if(error instanceof Error&&error.message==='PDF_DATE_CONFLICT')table.blocked=true;
  }
  const owed=lines.some(s=>/^previous (?:statement )?balance\b/i.test(s))&&lines.some(s=>/^new balance\b/i.test(s));
  let active=false,last=false,split=false,posted=false,running=false,start=0;
  let previous:number|undefined;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const type=line.match(/^account type:? (chequing|checking|savings|credit card|line of credit)$/i);
    if(type){
      const label=(['Chequing','Savings','Credit card','Line of credit'] as const)
        .find(k=>k.toLowerCase()===type[1].toLowerCase().replace('checking','chequing'));
      if(table.label&&table.label!==label)table.blocked=true;
      table.label=label;
      continue;
    }
    const code=line.match(/^currency:? (\w+)$/i)?.[1]?.toUpperCase();
    if(code){
      if((code!=='CAD'&&code!=='USD')||(table.explicitCurrency&&table.currency!==code))table.blocked=true;
      else {table.currency=code;table.explicitCurrency=true;}
      continue;
    }
    const field=line.match(summary)?.[1].toLowerCase();
    if(field){
      const value=safeAmount(line);
      if(!value)continue;
      const key=/minimum/.test(field)?'minimum':/interest/.test(field)?'interest':
        /closing|ending|new|final/.test(field)?'closing':'opening';
      const minor=owed&&(key==='opening'||key==='closing')?debtSign(value):value.minor;
      if(field.includes('forward')&&table.rows.length){
        const row=table.rows[table.rows.length-1];
        if(row.balance!==undefined&&row.balance!==minor)table.blocked=true;
        row.balance=minor;
      }else{
        if(table[key]!==undefined&&table[key]!==minor)table.blocked=true;
        table[key]=minor;
      }
      if(key==='opening'&&(!table.rows.length||field.includes('forward')))previous=minor;
      continue;
    }
    if(!/\d/.test(line)&&/description|merchant|date|activity|withdrawals|transaction|details|particulars/i.test(line)){
      let h=line;
      for(let j=1;j<6&&!/amount|deposits|credits?\b|money in/i.test(h)&&lines[i+j]&&!/\d/.test(lines[i+j]);j++)h+=' '+lines[i+j];
      if(/amount|deposits|credits?\b|money in/i.test(h)&&/description|merchant|transaction|activity|withdrawals|particulars|details/i.test(h)){
        active=true;start=table.rows.length;
        split=/withdrawal|debit|money out/i.test(h);
        posted=/posting|posted/i.test(h);
        last=split&&/(?:withdrawals?|debits?|deposits?|credits?).*date/i.test(h)&&!/^date/i.test(h);
        running=/balance/i.test(h)||last||/^balance\b/i.test(lines[i+1]??'');
        continue;
      }
    }
    if(!active)continue;
    const hits=[...line.matchAll(number)];
    if(/^totals?\b/i.test(line)&&hits.length===2){
      const debit=safeAmount(hits[0][1]),credit=safeAmount(hits[1][1]);
      if(!debit||!credit)table.blocked=true;
      else table.totals.push({start,end:table.rows.length,debit:debit.minor,credit:credit.minor});
      continue;
    }
    if(skip.test(line))continue;
    const first=line.match(atStart);
    if(!hits.length&&!first&&!line.match(trailing)&&!/(?:^|\s)[+-]?\$?[\d,]+[.,]\d{1,2}(?:\s|$)/.test(line))continue;
    const second=first&&posted?line.slice(first[0].length).match(atStart):undefined;
    const suffix=hits.length>1?line.slice(hits[hits.length-2].index!+hits[hits.length-2][0].length,hits[hits.length-1].index).trim():'';
    const hasBalance=running&&hits.length>1&&(!last||!!suffix);
    const index=hits.length-(hasBalance?2:1);
    const hit=hits[index];
    const value=hit&&safeAmount(hit[1]);
    const balance=hasBalance?safeAmount(hits[hits.length-1][1])?.minor:undefined;
    const prefix=hit?line.slice(0,hit.index).trim():line;
    const end=hasBalance?suffix:hit?line.slice(hit.index!+hit[0].length).trim():'';
    const parsed=(last?(hit?end:line).match(trailing)?.[1]:posted?second?.[1]:first?.[1])??'';
    const hint=parsed||((last?end:prefix).match(/^\d{1,2}[.-]\d{1,2}[.-]\d{4}(?=\s|$)/)?.[0]??'');
    const description=last?prefix:prefix.slice((first?.[0].length??0)+(second?.[0].length??0))
      .replace(/^(?:\d{1,4}[./-]){1,2}\d{1,4}\s+/,'');
    let amount='';
    if(value&&value.minor!==0){
      try{
        const signed=owed&&posted?debtSign(value):value.explicit?value.minor:signedAmount(value,previous,balance,split);
        amount=format(signed);
        if(previous!==undefined)previous=sum([previous,signed]);
      }catch{previous=undefined;}
    }else previous=undefined;
    if(balance!==undefined)previous=balance;
    if(table.rows.length>=2000)throw new Error('PDF_LIMIT');
    table.rows.push({hint,date:resolveDate(hint,table.from,table.to),merchant:merchantName(description),
      amount,unsigned:amount?undefined:value?Math.abs(value.minor):undefined,balance});
  }
  if(!table.rows.length)throw new Error('PDF_LAYOUT');
  if(owed&&posted)table.label='Credit card';
  return table;
}
