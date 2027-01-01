import {statementLines} from './td';
import {sum} from '@fin/financial-engine';
import {atStart,anywhere,dateOf,periodOf,token} from './pdfDates';
import {debtSign,format,popAmount,signedAmount} from './pdfMoney';
import {merchantName} from './merchant';

const fields: [RegExp,string][]=[
  [/^(?:opening|beginning|previous|starting) balance\b|^balance (?:brought |carried )?forward\b/i,'opening_balance'],
  [/^(?:closing|ending|new|final) balance\b/i,'closing_balance'],
  [/^minimum payment(?: due)?\b/i,'minimum_payment'],
  [/^interest charges\b/i,'interest_charges'],
];
const dateLast=new RegExp('^(.+) ('+token+')$','i');
const summary=/^(?:total(?:s|\b)|credit limit|available credit|payments and credits|purchases and debits|cash advances|fees|payment due date|amount due|account summary|page \d+|continued\b)/i;

function table(line:string){
  const cleaned=line.toLowerCase().replace(/\(\$?\)|[$:]/g,'').replace(/\s+/g,' ').trim();
  if(!/\bdate\b/.test(cleaned)||!/(description|transactions?|details|activity|merchant|particulars)/.test(cleaned))return;
  const split=/(withdrawal|debit|money out)/.test(cleaned)&&/(deposit|credit|money in)/.test(cleaned);
  if(!split&&!/\bamount\b/.test(cleaned))return;
  return {split,running:/\bbalance\b/.test(cleaned),last:!cleaned.startsWith('date')&&/date balance$/.test(cleaned),
    posted:/post(?:ing|ed)? date/.test(cleaned)&&/trans(?:action)?\.? date/.test(cleaned)};
}

export function pdfRows(text:string) {
  if(text.length>1_000_000)throw new Error('PDF_LIMIT');
  const raw=text.replace(/[−]/g,'-').split(/\r\n?|\n/).map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean);
  if(raw.length>20000||raw.some(l=>l.length>1000))throw new Error('PDF_LIMIT');
  const {lines,totalsRow}=statementLines(raw);
  const period=periodOf(lines);
  const metadata=new Map<string,string>();
  function set(key:string,value:string){
    if(metadata.has(key)&&metadata.get(key)!==value)throw new Error('PDF_CONFLICT');
    metadata.set(key,value);
  }
  if(period){set('period_start',period.from);set('period_end',period.to);}
  const card=lines.some(l=>/^(?:account type:? credit card|credit card statement|(?:visa|mastercard) statement)\b/i.test(l))
    || (lines.some(l=>/^previous balance\b/i.test(l))&&lines.some(l=>/^new balance\b/i.test(l))&&
      lines.some(l=>/^minimum payment\b|^transaction date posting date activity description amount/i.test(l)));
  if(card)set('account_type','Credit card');
  // Only reverse the conventional card statement "amount owed" presentation.
  // Normalized tables with signed opening/closing balances already use ledger signs.
  const owed=card&&lines.some(l=>/^previous balance\b/i.test(l))&&lines.some(l=>/^new balance\b/i.test(l));
  let opening:number|undefined,closing:number|undefined;
  const body:string[]=[];
  const checkpoints=new Map<number,number>();
  for(const line of lines){
    const type=line.match(/^(?:account type:? )?(chequing|checking|savings|credit card|line of credit)(?: account)?$/i);
    if(type){set('account_type',type[1].toLowerCase()==='credit card'?'Credit card':type[1].toLowerCase());continue;}
    const currency=line.match(/^currency:? ([a-z]{3})$/i);
    if(currency){set('currency',currency[1].toUpperCase());continue;}
    const label=line.replace(atStart,'');
    const key=fields.find(([pattern])=>pattern.test(label))?.[1];
    const value=key&&popAmount(label);
    if(key&&value&&!(/^(?:interest_charges|minimum_payment)$/.test(key)&&atStart.test(line))){
      const amount=owed&&key.endsWith('_balance')?debtSign(value):value.minor;
      if(opening!==undefined&&/^balance (?:brought |carried )?forward\b/i.test(label)){
        checkpoints.set(body.length,amount);
        body.push('');
        continue;
      }
      set(key,format(amount));
      if(key==='opening_balance')opening=amount;
      if(key==='closing_balance')closing=amount;
      continue;
    }
    body.push(line);
  }
  let header:ReturnType<typeof table>,previous=opening,lastDate='';
  let sparse=false;
  let printedLast=false;
  const rows:string[][]=[];
  const amounts:number[]=[];
  for(let i=0;i<body.length;i++){
    const line=body[i];
    if(checkpoints.has(i)){
      if(previous!==checkpoints.get(i))throw new Error('PDF_MISMATCH');
      continue;
    }
    let next=table(line);
    if(!next&&/^(?:date|description|transaction|trans\.? date)\b/i.test(line)&&!/\d/.test(line)){
      for(let n=2;n<=5&&i+n<=body.length;n++){
        const joined=body.slice(i,i+n).join(' ');
        if(/\d/.test(joined))break;
        next=table(joined);
        if(next){i+=n-1;break;}
      }
    }
    if(next){
      if(/^balance(?: \(\$\))?$/i.test(body[i+1]??'')){
        next.running=true;
        next.last=/date$/i.test(body[i]);
        i++;
      }
      header=next;continue;
    }
    if(!header||(/^page \d+\b/i.test(line))||(!header.last&&summary.test(line))||/^period (start|end)\b/i.test(line))continue;
    const noBalance=header.last&&header.split&&dateLast.test(line);
    let tail=noBalance?undefined:popAmount(line);
    if(!tail&&!noBalance){
      if(atStart.test(line)||/\d[.,]\d\d\b/.test(line))throw new Error('PDF_LAYOUT');
      continue;
    }
    const balance=header.running?tail?.minor:undefined;
    let detail=tail?.prefix??line;
    if(header.last){
      const match=detail.match(dateLast);
      if(!match)throw new Error('PDF_DATE');
      lastDate=dateOf(match[2],period);
      detail=match[1];
    }
    if(header.running){
      tail=popAmount(detail);
      if(!tail)throw new Error('PDF_COLUMNS');
      detail=tail.prefix;
    }
    if(!tail)throw new Error('PDF_COLUMNS');
    if(noBalance){
      if(!tail.explicit||previous===undefined)throw new Error('PDF_COLUMNS');
      sparse=true;
    }
    if(!header.last){
      const first=detail.match(atStart);
      if(first){
        detail=detail.slice(first[0].length);
        const posted=header.posted&&detail.match(atStart);
        if(header.posted&&!posted)throw new Error('PDF_DATE');
        lastDate=dateOf(posted?posted[1]:first[1],period);
        if(posted)detail=detail.slice(posted[0].length);
      } else if(!header.running||!lastDate||anywhere.test(detail)||/^\d+[./-]\d+/.test(detail))throw new Error('PDF_DATE');
    }
    if(!detail||/\d[.,]\d\d\b/.test(detail))throw new Error('PDF_LAYOUT');
    if(owed&&(header.running||header.split))throw new Error('PDF_COLUMNS');
    const amount=owed?debtSign(tail):signedAmount(tail,previous,balance,header.split);
    if(!amount)throw new Error('PDF_AMOUNT');
    if(rows.length>=2000)throw new Error('PDF_LIMIT');
    amounts.push(amount);
    rows.push([lastDate,merchantName(detail)??'',format(amount)]);
    printedLast=balance!==undefined;
    previous=noBalance&&previous!==undefined?sum([previous,amount]):balance;
  }
  if(!rows.length)throw new Error('PDF_LAYOUT');
  if(totalsRow&&header?.last&&header.split){
    if(sum(amounts.filter(v=>v>0))!==totalsRow.deposits||
       sum(amounts.filter(v=>v<0))!==-totalsRow.withdrawals)throw new Error('PDF_MISMATCH');
    // A statement can end with verified debit/credit totals rather than a separate closing row.
    if(closing===undefined&&previous!==undefined&&period&&printedLast){
      closing=previous;
      set('closing_balance',format(closing));
    }
  }
  if(sparse&&closing===undefined&&printedLast&&previous!==undefined&&lastDate===period?.to){
    closing=previous;
    set('closing_balance',format(closing));
  }
  if(opening===undefined||closing===undefined)throw new Error('PDF_BALANCES');
  if(sum([opening,...amounts])!==closing)throw new Error('PDF_MISMATCH');
  const quote=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
  return [['date','merchant','amount',...metadata.keys()],...rows.map(row=>[...row,...metadata.values()])]
    .map(row=>row.map(quote).join(',')).join('\n');
}
