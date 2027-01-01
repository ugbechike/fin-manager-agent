import {atStart,token} from './pdfDates';
import {popAmount} from './pdfMoney';

const depositHeader=/^(?:description|descritpion) withdrawals deposits date balance$/i;
const cardHeader=/^trans(?:action)?\.? date post(?:ing|ed)? date activity description amount$/i;
const stacked=/^transaction? posting(?: activity description amount)?$/i;
const labelledDate=new RegExp('^(statement date|previous statement):? ('+token+')$','i');
const endDates=new RegExp('^('+token+')\\s*[-–—]?\\s*$','i');
const totals=/^totals?(?: for (?:this )?(?:period|account))?\s*:?\s+/i;
const cleanHeader=(s:string)=>s.replace(/\(\$?\)|[$:]/g,'').replace(/\s+/g,' ').trim();

export function statementLines(lines:string[]){
  const deposit=lines.some(l=>/\bstatement of account\b/i.test(l));
  const card=lines.some(l=>/^statement date\b/i.test(l))&&lines.some(l=>/^previous statement\b/i.test(l));
  if(!deposit&&!card)return {lines};
  let totalsRow:{withdrawals:number;deposits:number}|undefined;
  const out:string[]=[];
  for(let i=0;i<lines.length;i++){
    let line=lines[i];
    const h=cleanHeader(line);
    if(card&&labelledDate.test(line))continue;
    if(card&&/^(?:foreign currency\b|@?\s*exchange rate\b)/i.test(line))continue;
    if(card&&stacked.test(h)&&/^(?:n )?date date\b/i.test(lines[i+1]??'')){
      const joined=h+' '+cleanHeader(lines[i+1]);
      if(/activity description amount/i.test(joined)){
        out.push('Transaction Date Posting Date Activity Description Amount');
        i++;
        continue;
      }
    }
    if(card&&cardHeader.test(h)){
      out.push('Transaction Date Posting Date Activity Description Amount');
      continue;
    }
    if(card&&/^previous statement balance\b/i.test(line))line=line.replace(/^previous statement balance/i,'Previous balance');
    if(deposit&&/\bunlimited\b/i.test(line)&&!popAmount(line)&&!atStart.test(line)&&
       (/^unlimited$/i.test(line)||/\bpage \d+ of \d+|\b[A-Z]{3} ?\d{1,2}\/\d{2}\b/i.test(line)))out.push('Account type Chequing');
    if(deposit&&depositHeader.test(h))line='Description Withdrawals Deposits Date Balance';
    if(deposit&&/^(?:account type\b|TD\b)/i.test(line)&&!atStart.test(line)&&!popAmount(line)){
      const kind=line.match(/\b(chequing|checking|savings)\b/i)?.[1];
      if(kind)out.push('Account type '+kind);
    }
    if(deposit&&totals.test(line)){
      const total=popAmount(line);
      const first=total&&popAmount(total.prefix);
      if(total&&first&&totals.test(first.prefix+' ')&&!atStart.test(first.prefix)){
        if(totalsRow||first.minor<0||total.minor<0)throw new Error('PDF_CONFLICT');
        totalsRow={withdrawals:first.minor,deposits:total.minor};
        continue;
      }
    }
    if((deposit||card)&&/^statement (?:period|from)\b/i.test(line)&&endDates.test(lines[i+1]??'')&&endDates.test(lines[i+2]??'')){
      out.push(lines[i+1].replace(/\s*[-–—]$/,'')+' to '+lines[i+2]);
      i+=2;
      continue;
    }
    out.push(line);
  }
  return {lines:out,totalsRow};
}
