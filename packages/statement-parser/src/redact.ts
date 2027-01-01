import {DocumentPages,financialLine,scrubLine} from '@fin/api-contracts';
import {readCsv} from './csv';
const fields=/^(?:transaction date|posting date|date|description|activity description|merchant(?: name)?|details|particulars|amount|withdrawals?|deposits?|debit|credit|direction|balance|currency|opening balance|closing balance|interest charges|minimum payment|payment due|period start|period end|account type)$/i;

function selectCsv(raw:string){
  const [header,...rows]=readCsv(raw.replace(/^\uFEFF/,''));
  const keys=header.map(v=>v.replace(/_/g,' ').trim());
  const indices=keys.flatMap((k,i)=>fields.test(k)?[i]:[]);
  if(!indices.some(i=>/date/i.test(keys[i]))||!indices.some(i=>/amount|withdrawal|deposit|debit|credit/i.test(keys[i])))
    throw Error('Unsupported CSV');
  if(!rows.length||rows.some(row=>row.length!==keys.length))throw Error('Incomplete CSV');
  return [keys,...rows].map(row=>indices.map(i=>row[i].trim()).join(' | '));
}

// Produce a fresh projection, never a binary document, object URL, path or filename.
export function redact(format:string,input:string[]){
  if(!['csv','pdf'].includes(format)||input.length>40||!input.length||
    input.some(s=>!s.trim()||s.length>1_000_000||s.includes('%PDF')))throw Error('Unsupported');
  const counts:Record<string,number>={};
  const pages=input.map(raw=>{
    const lines=format==='csv'?selectCsv(raw):raw.split(/\r?\n/);
    const selected:string[]=[];
    for(const line of lines){
      if(!line.trim())continue;
      if(line.length>500)throw Error('Long row');
      counts.private=(counts.private??0)+(line.match(/\[removed\]/g)?.length??0);
      const clean=scrubLine(line,counts);
      if(financialLine(clean))selected.push(clean);
      else counts.omitted=(counts.omitted??0)+1;
    }
    return selected.length?selected:['[removed]'];
  });
  if(!pages.flat().some(line=>/\d[.,]\d\d\b/.test(line)))throw Error('No financial activity');
  return {pages:DocumentPages.parse(pages),counts};
}
