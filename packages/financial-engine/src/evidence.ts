import {type ParsedDocument,type StatementType} from '@fin/api-contracts';
import Decimal from 'decimal.js';
type Row=ParsedDocument['rows'][number];

function printed(line:string,amount:number){
  const values=line.match(/\d[\d,]*\.\d{2}\b/g)??[];
  return values.some(value=>new Decimal(value.replace(/,/g,'')).times(100).eq(Math.abs(amount)));
}

export function checkSources(input:ParsedDocument,pages:string[][],pageOnly=false){
  const extraction={...input,rows:input.rows.map(row=>({...row}))};
  const seen=new Set<string>();
  const all=pages.flat().join('\n');
  const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  function supportsDate(iso:string,line:string){
    const [year,month,day]=iso.split('-');
    const yearSeen=all.includes(year)||all.includes('/'+year.slice(2));
    const named=months[Number(month)-1];
    const namedDate=new RegExp('\\b'+named+'[a-z]*[. -]*0?'+Number(day)+'\\b|\\b0?'+Number(day)+'[ -]*'+named,'i');
    const numeric=new RegExp('(?:^|\\D)0?'+Number(month)+'[./-]0?'+Number(day)+'\\b|\\b0?'+Number(day)+'[./-]0?'+Number(month)+'\\b');
    return yearSeen&&(namedDate.test(line)||numeric.test(line));
  }
  for(const key of ['from','to','paymentDue'] as const){
    const value=extraction[key];
    if(value&&!supportsDate(value,all))extraction[key]=null;
  }
  if(extraction.currency&&!new RegExp('\\b'+extraction.currency+'\\b','i').test(all))extraction.currency=null;
  for(const row of extraction.rows){
    const line=pages[row.page-1]?.[pageOnly?0:row.line-1];
    const key=row.page+'-'+row.line;
    if(!line||line==='[removed]'||seen.has(key))throw Error('Invalid source');
    seen.add(key);
    for(const label of [row.description,row.merchant]){
      if(label&&!line.toLowerCase().includes(label.toLowerCase()))throw Error('Unsupported text');
    }
    if(row.date&&!supportsDate(row.date,line)){row.date=null;row.reason='date';}
    if(row.amount!==null&&!printed(line,row.amount)){
      row.amount=null;
      row.reason='amount';
    }
  }
  for(const field of ['openingBalance','closingBalance','totalDebits','totalCredits','interestCharges','minimumPayment','outstandingDebt'] as const){
    const value=extraction[field];
    if(value!==null&&!printed(all,value)){
      extraction[field]=null;
      if(!extraction.observations.includes('ambiguous'))extraction.observations=[...extraction.observations.slice(0,9),'ambiguous'];
    }
  }
  return extraction;
}

// Surface uncited dated activity even when missing entries would net to zero.
export function uncitedRows(extraction:ParsedDocument,pages:string[][]){
  const seen=new Set(extraction.rows.map(r=>r.page+'-'+r.line));
  const missing:Row[]=[];
  pages.forEach((lines,p)=>lines.forEach((text,i)=>{
    if(seen.has((p+1)+'-'+(i+1))||/\b(?:balance|total|summary|minimum payment|interest rate|payment due)\b/i.test(text))return;
    if(/\d+\.\d{2}\b/.test(text)&&/(?:\d{1,4}[-/]\d{1,2}[-/]\d{1,4}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s*\d{1,2})/i.test(text))
      missing.push({page:p+1,line:i+1,amount:null,date:null,kind:null,merchant:null,description:null,category:null,reason:'missing'});
  }));
  return missing;
}

export function overlapsPeriod(a:Pick<StatementType,'from'|'to'>,b:Pick<StatementType,'from'|'to'>){
  return a.from<=b.to&&b.from<=a.to;
}
export function reviewReasons(rows:Row[],other:Row[]){
  return rows.map((r,i)=>{
    const reasons=new Set<string>();
    if(r.reason)reasons.add(r.reason);
    if(!r.date)reasons.add('date');
    if(!r.amount)reasons.add('amount');
    if(!r.merchant&&r.kind==='expense')reasons.add('merchant');
    if(!r.kind||!r.category)reasons.add('purpose');
    if(rows.some((s,j)=>j!==i&&s.date===r.date&&s.amount===r.amount))reasons.add('possible duplicate');
    if(other.some(s=>s.date===r.date&&s.amount&&r.amount===-s.amount))reasons.add('possible transfer or repayment');
    if(r.kind==='refund'||r.kind==='transfer'||r.kind==='repayment')reasons.add(r.kind);
    return [...reasons];
  });
}
